import "server-only";

import { createHash } from "node:crypto";
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import type { StoredFile } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { deleteObjects, downloadObject, isSupabaseStorageConfigured, PRIVATE_BUCKET, PUBLIC_BUCKET, publicObjectUrl, safeObjectKey, uploadObject } from "@/lib/supabase-storage";

// Private file storage for workspace files (documents, signed PDFs, evidence reports).
//
// Backend selection (STORAGE_BACKEND):
//   - "auto" (default): Supabase Storage when SUPABASE_SERVICE_ROLE_KEY is set, else S3 when its
//     credentials are set; on any failure the file goes to Postgres (StoredFile.data) and the
//     remote backend is skipped for 10 minutes.
//   - "supabase" / "s3": that backend only (errors are thrown).
//   - "db": Postgres instead of S3 (Supabase Storage is still used when its key is set).
// Rows remember their backend, so files written earlier (s3, db) keep working after a switch.
// Files are never public: they are served by /api/files/[id] after checking workspace membership.

type Backend = "supabase" | "s3" | "db";
export type StoredFileMeta = Omit<StoredFile, "data">;

const RETRY_AFTER_MS = 10 * 60_000;
let remoteFailedAt = 0;

function s3Settings() {
  const endpoint = process.env.S3_INTERNAL_ENDPOINT?.trim() || process.env.S3_PUBLIC_ENDPOINT?.trim();
  const bucket = process.env.S3_BUCKET_NAME?.trim();
  const accessKeyId = process.env.S3_ACCESS_KEY?.trim();
  const secretAccessKey = process.env.S3_SECRET_KEY?.trim();
  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) return null;
  return { endpoint, bucket, accessKeyId, secretAccessKey, region: process.env.S3_REGION?.trim() || "us-east-1" };
}

function s3Client(s: NonNullable<ReturnType<typeof s3Settings>>) {
  return new S3Client({
    region: s.region,
    endpoint: s.endpoint,
    credentials: { accessKeyId: s.accessKeyId, secretAccessKey: s.secretAccessKey },
    forcePathStyle: true,
    // Fail fast when the endpoint is unreachable (e.g. a private IP seen from Vercel).
    requestHandler: { connectionTimeout: 3_000, requestTimeout: 20_000 },
    maxAttempts: 1,
  });
}

const storageMode = () => process.env.STORAGE_BACKEND?.trim().toLowerCase() || "auto";

function preferredBackend(): Backend {
  const mode = storageMode();
  // "db" was set on Vercel to skip an unreachable S3: it never keeps files out of Supabase Storage.
  if (mode === "db" && !isSupabaseStorageConfigured()) return "db";
  if (mode === "supabase") {
    if (!isSupabaseStorageConfigured()) throw new Error("STORAGE_BACKEND=supabase but SUPABASE_SERVICE_ROLE_KEY is missing");
    return "supabase";
  }
  if (mode === "s3") {
    if (!s3Settings()) throw new Error("STORAGE_BACKEND=s3 but the S3_* variables are incomplete");
    return "s3";
  }
  const remote: Backend | null = isSupabaseStorageConfigured() ? "supabase" : s3Settings() ? "s3" : null;
  if (!remote) return "db";
  return Date.now() - remoteFailedAt < RETRY_AFTER_MS ? "db" : remote;
}

const safeName = (name: string) => name.replace(/[^\w.\-]+/g, "_").slice(0, 120) || "file";

/** Stores a file for a tenant and returns its metadata row (without the bytes). */
export async function storeFile(input: { tenantId: string; key: string; filename: string; contentType: string; body: Buffer }): Promise<StoredFileMeta> {
  const sha256 = createHash("sha256").update(input.body).digest("hex");
  const key = safeObjectKey(`tenants/${input.tenantId}/${input.key}`);
  const base = { tenantId: input.tenantId, key, filename: safeName(input.filename), contentType: input.contentType, size: input.body.length, sha256 };
  const select = { id: true, tenantId: true, backend: true, key: true, filename: true, contentType: true, size: true, sha256: true, createdAt: true } as const;

  const backend = preferredBackend();
  if (backend !== "db") {
    try {
      if (backend === "supabase") {
        await uploadObject({ bucket: PRIVATE_BUCKET(), key, body: input.body, contentType: input.contentType });
      } else {
        const s = s3Settings()!;
        await s3Client(s).send(new PutObjectCommand({ Bucket: s.bucket, Key: key, Body: input.body, ContentType: input.contentType }));
      }
      return prisma.storedFile.create({ data: { ...base, backend }, select });
    } catch (err) {
      if (storageMode() === "supabase" || storageMode() === "s3") throw err;
      remoteFailedAt = Date.now();
      console.warn(`[storage] ${backend} upload failed (${(err as Error)?.message ?? "error"}); falling back to Postgres for 10 min`);
    }
  }
  return prisma.storedFile.create({ data: { ...base, backend: "db", data: input.body }, select });
}

/**
 * Files kept in Postgres (written while no storage was available) move to Supabase Storage the
 * next time they're read, and their bytes leave the database. Best-effort: on failure they stay.
 */
async function moveToSupabase(file: Pick<StoredFile, "id" | "key">, bytes: Buffer, contentType: string) {
  if (!isSupabaseStorageConfigured()) return;
  try {
    const key = safeObjectKey(file.key);
    await uploadObject({ bucket: PRIVATE_BUCKET(), key, body: bytes, contentType });
    await prisma.storedFile.update({ where: { id: file.id }, data: { backend: "supabase", key, data: null } });
  } catch (err) {
    console.warn(`[storage] could not move ${file.id} to Supabase: ${(err as Error)?.message ?? "error"}`);
  }
}

/** Reads a stored file's bytes from its backend (a Postgres-kept file moves to Supabase on the way). */
export async function readFile(file: Pick<StoredFile, "id" | "backend" | "key">): Promise<Buffer> {
  if (file.backend === "db") {
    const row = await prisma.storedFile.findUnique({ where: { id: file.id }, select: { data: true, contentType: true } });
    if (!row?.data) throw new Error("Stored file has no data");
    const bytes = Buffer.from(row.data);
    await moveToSupabase(file, bytes, row.contentType);
    return bytes;
  }
  if (file.backend === "supabase") return downloadObject(PRIVATE_BUCKET(), file.key);
  const s = s3Settings();
  if (!s) throw new Error("S3 is not configured");
  const res = await s3Client(s).send(new GetObjectCommand({ Bucket: s.bucket, Key: file.key }));
  if (!res.Body) throw new Error("Empty S3 object");
  return Buffer.from(await res.Body.transformToByteArray());
}

/**
 * Deletes stored files (rows, and their S3 objects best-effort: an object left behind is only
 * wasted space, never reachable without its row). Rows referencing them cascade (e.g. LeadDocument).
 */
export async function deleteStoredFiles(tenantId: string, ids: string[]) {
  if (!ids.length) return;
  const files = await prisma.storedFile.findMany({ where: { tenantId, id: { in: ids } }, select: { id: true, backend: true, key: true } });
  const inSupabase = files.filter((x) => x.backend === "supabase").map((f) => f.key);
  if (inSupabase.length) {
    try {
      await deleteObjects(PRIVATE_BUCKET(), inSupabase);
    } catch (err) {
      console.warn(`[storage] could not delete Supabase objects: ${(err as Error)?.message ?? "error"}`);
    }
  }
  const s = s3Settings();
  for (const f of files.filter((x) => x.backend === "s3")) {
    if (!s) break;
    try {
      await s3Client(s).send(new DeleteObjectCommand({ Bucket: s.bucket, Key: f.key }));
    } catch (err) {
      console.warn(`[storage] could not delete S3 object for ${f.id}: ${(err as Error)?.name ?? "error"}`);
    }
  }
  await prisma.storedFile.deleteMany({ where: { tenantId, id: { in: files.map((f) => f.id) } } });
}

/** Which backend new files would go to right now (for diagnostics/UI). */
export const currentStorageBackend = (): Backend => {
  try {
    return preferredBackend();
  } catch {
    return "db";
  }
};

/**
 * Stores a public image (avatars, workspace logos) and returns its URL: Supabase's public bucket
 * when configured, else the legacy public S3 bucket. Throws when no backend can take it.
 */
export async function storePublicImage(input: { key: string; body: Buffer; contentType: string; timeoutMs?: number }): Promise<string> {
  if (isSupabaseStorageConfigured()) {
    const key = safeObjectKey(input.key);
    await uploadObject({ bucket: PUBLIC_BUCKET(), key, body: input.body, contentType: input.contentType, public: true, timeoutMs: input.timeoutMs });
    return publicObjectUrl(PUBLIC_BUCKET(), key);
  }
  const s = s3Settings();
  if (!s) throw new Error("No storage configured for images");
  await s3Client(s).send(new PutObjectCommand({ Bucket: s.bucket, Key: input.key, Body: input.body, ContentType: input.contentType }), {
    abortSignal: AbortSignal.timeout(input.timeoutMs ?? 20_000),
  });
  const base = (process.env.S3_PUBLIC_ENDPOINT?.trim() || s.endpoint).replace(/\/$/, "");
  return `${base}/${s.bucket}/${input.key}`;
}

/** True when some backend other than Postgres can take public images. */
export const canStorePublicImages = () => isSupabaseStorageConfigured() || Boolean(s3Settings());

/**
 * Admin diagnostics: which backend new files go to, and a real write/read/delete round trip
 * against Supabase Storage (reports the error instead of falling back).
 */
export async function storageDiagnostics(): Promise<{ backend: Backend; supabaseKey: boolean; ok: boolean; detail: string }> {
  const backend = currentStorageBackend();
  const supabaseKey = isSupabaseStorageConfigured();
  if (!supabaseKey) return { backend, supabaseKey, ok: false, detail: "Falta SUPABASE_SERVICE_ROLE_KEY en este entorno: los archivos se guardan en la base de datos." };
  const key = `_diagnostics/check-${Date.now()}.txt`;
  try {
    await uploadObject({ bucket: PRIVATE_BUCKET(), key, body: Buffer.from("ok"), contentType: "text/plain", timeoutMs: 15_000 });
    const back = await downloadObject(PRIVATE_BUCKET(), key);
    await deleteObjects(PRIVATE_BUCKET(), [key]);
    if (back.toString() !== "ok") return { backend, supabaseKey, ok: false, detail: "Supabase devolvió un contenido distinto al subido." };
    remoteFailedAt = 0;
    return { backend: currentStorageBackend(), supabaseKey, ok: true, detail: `Supabase Storage funciona (bucket «${PRIVATE_BUCKET()}»).` };
  } catch (err) {
    return { backend, supabaseKey, ok: false, detail: (err as Error)?.message ?? "Error desconocido" };
  }
}
