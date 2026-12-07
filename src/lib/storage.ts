import "server-only";

import { createHash } from "node:crypto";
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import type { StoredFile } from "@prisma/client";
import { prisma } from "@/lib/prisma";

// Private file storage for documents NotiCRM must keep (signed PDFs, evidence reports).
//
// Backend selection (STORAGE_BACKEND):
//   - "auto" (default): S3 when credentials are set and the endpoint answers; on any S3 failure
//     the file goes to Postgres (StoredFile.data) and S3 is skipped for 10 minutes.
//   - "s3": S3 only (errors are thrown).
//   - "db": Postgres only. Recommended on Vercel while S3_INTERNAL_ENDPOINT is a private IP.
// Files are never public: they are served by /api/files/[id] after checking workspace membership.

type Backend = "s3" | "db";
export type StoredFileMeta = Omit<StoredFile, "data">;

const S3_RETRY_AFTER_MS = 10 * 60_000;
let s3FailedAt = 0;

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

function preferredBackend(): Backend {
  const mode = (process.env.STORAGE_BACKEND ?? "auto").trim().toLowerCase();
  if (mode === "db") return "db";
  if (!s3Settings()) {
    if (mode === "s3") throw new Error("STORAGE_BACKEND=s3 but the S3_* variables are incomplete");
    return "db";
  }
  if (mode === "s3") return "s3";
  return Date.now() - s3FailedAt < S3_RETRY_AFTER_MS ? "db" : "s3";
}

const safeName = (name: string) => name.replace(/[^\w.\-]+/g, "_").slice(0, 120) || "file";

/** Stores a file for a tenant and returns its metadata row (without the bytes). */
export async function storeFile(input: { tenantId: string; key: string; filename: string; contentType: string; body: Buffer }): Promise<StoredFileMeta> {
  const sha256 = createHash("sha256").update(input.body).digest("hex");
  const key = `tenants/${input.tenantId}/${input.key.replace(/^\/+/, "")}`;
  const base = { tenantId: input.tenantId, key, filename: safeName(input.filename), contentType: input.contentType, size: input.body.length, sha256 };
  const select = { id: true, tenantId: true, backend: true, key: true, filename: true, contentType: true, size: true, sha256: true, createdAt: true } as const;

  if (preferredBackend() === "s3") {
    const s = s3Settings()!;
    try {
      await s3Client(s).send(new PutObjectCommand({ Bucket: s.bucket, Key: key, Body: input.body, ContentType: input.contentType }));
      return prisma.storedFile.create({ data: { ...base, backend: "s3" }, select });
    } catch (err) {
      if ((process.env.STORAGE_BACKEND ?? "auto").trim().toLowerCase() === "s3") throw err;
      s3FailedAt = Date.now();
      console.warn(`[storage] S3 upload failed (${(err as Error)?.name ?? "error"}); falling back to Postgres for 10 min`);
    }
  }
  return prisma.storedFile.create({ data: { ...base, backend: "db", data: input.body }, select });
}

/** Reads a stored file's bytes from its backend. */
export async function readFile(file: Pick<StoredFile, "id" | "backend" | "key">): Promise<Buffer> {
  if (file.backend === "db") {
    const row = await prisma.storedFile.findUnique({ where: { id: file.id }, select: { data: true } });
    if (!row?.data) throw new Error("Stored file has no data");
    return Buffer.from(row.data);
  }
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
