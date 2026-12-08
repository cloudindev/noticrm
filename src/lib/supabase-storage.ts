import "server-only";

// Supabase Storage over its REST API (no SDK): a private bucket for workspace files and a public
// one for avatars and logos. Needs SUPABASE_SERVICE_ROLE_KEY (the legacy service_role JWT or a new
// sb_secret_… key). SUPABASE_URL is optional: it's derived from DATABASE_URL (postgres.<ref>@…).

export const PRIVATE_BUCKET = () => process.env.SUPABASE_STORAGE_BUCKET?.trim() || "noticrm-files";
export const PUBLIC_BUCKET = () => process.env.SUPABASE_PUBLIC_BUCKET?.trim() || "noticrm-public";

/** Largest file a bucket accepts (documents are capped lower by the app). */
const BUCKET_FILE_LIMIT = "50MB";

function projectUrl(): string | null {
  const explicit = process.env.SUPABASE_URL?.trim() || process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  if (explicit) return explicit.replace(/\/+$/, "");
  const db = process.env.DATABASE_URL ?? process.env.DIRECT_URL ?? "";
  const ref = /\/\/postgres\.([a-z0-9]{20})[:@]/.exec(db)?.[1] ?? /@db\.([a-z0-9]{20})\.supabase\.co/.exec(db)?.[1];
  return ref ? `https://${ref}.supabase.co` : null;
}

function serviceKey() {
  return process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || process.env.SUPABASE_SECRET_KEY?.trim() || null;
}

export const isSupabaseStorageConfigured = () => Boolean(projectUrl() && serviceKey());

export class StorageRequestError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
    this.name = "StorageRequestError";
  }
}

function settings() {
  const url = projectUrl();
  const key = serviceKey();
  if (!url || !key) throw new Error("Supabase Storage is not configured (SUPABASE_SERVICE_ROLE_KEY)");
  // New secret keys go in `apikey` only (the gateway mints the JWT); legacy keys are JWTs used as Bearer too.
  const headers: Record<string, string> = { apikey: key, ...(key.startsWith("eyJ") ? { authorization: `Bearer ${key}` } : {}) };
  return { url, headers };
}

/** Object path with each segment URL-encoded. */
const encodePath = (path: string) => path.split("/").filter(Boolean).map(encodeURIComponent).join("/");

/** Supabase rejects some characters in object keys: keep a conservative set. */
export const safeObjectKey = (key: string) =>
  key
    .split("/")
    .filter(Boolean)
    .map((seg) => seg.normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^\w.\-]+/g, "_").slice(0, 160) || "_")
    .join("/");

async function call(path: string, init: RequestInit & { timeoutMs?: number }) {
  const { url, headers } = settings();
  const res = await fetch(`${url}/storage/v1/${path}`, {
    ...init,
    headers: { ...headers, ...(init.headers as Record<string, string> | undefined) },
    signal: AbortSignal.timeout(init.timeoutMs ?? 30_000),
    cache: "no-store",
  });
  return res;
}

async function failure(res: Response, what: string) {
  const body = await res.text().catch(() => "");
  let message = body.slice(0, 200);
  try {
    const j = JSON.parse(body) as { message?: string; error?: string };
    message = j.message || j.error || message;
  } catch {}
  return new StorageRequestError(`Supabase Storage ${what} failed (${res.status}): ${message}`, res.status);
}

const ensured = new Set<string>();

/** Creates the bucket once per process (an existing bucket is fine). */
async function ensureBucket(bucket: string, isPublic: boolean) {
  if (ensured.has(bucket)) return;
  const res = await call("bucket", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ id: bucket, name: bucket, public: isPublic, file_size_limit: BUCKET_FILE_LIMIT }),
  });
  if (!res.ok) {
    const err = await failure(res, "create bucket");
    // "The resource already exists" comes back as 400/409 depending on the version.
    if (!/already exists|Duplicate/i.test(err.message)) throw err;
  }
  ensured.add(bucket);
}

export async function uploadObject(opts: { bucket: string; key: string; body: Buffer; contentType: string; public?: boolean; timeoutMs?: number }) {
  await ensureBucket(opts.bucket, !!opts.public);
  const res = await call(`object/${encodeURIComponent(opts.bucket)}/${encodePath(opts.key)}`, {
    method: "POST",
    headers: { "content-type": opts.contentType || "application/octet-stream", "x-upsert": "true", "cache-control": "max-age=3600" },
    body: new Uint8Array(opts.body),
    timeoutMs: opts.timeoutMs ?? 60_000,
  });
  if (!res.ok) throw await failure(res, "upload");
}

export async function downloadObject(bucket: string, key: string): Promise<Buffer> {
  const res = await call(`object/authenticated/${encodeURIComponent(bucket)}/${encodePath(key)}`, { method: "GET", timeoutMs: 60_000 });
  if (!res.ok) throw await failure(res, "download");
  return Buffer.from(await res.arrayBuffer());
}

export async function deleteObjects(bucket: string, keys: string[]) {
  if (!keys.length) return;
  const res = await call(`object/${encodeURIComponent(bucket)}`, {
    method: "DELETE",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ prefixes: keys }),
  });
  if (!res.ok) throw await failure(res, "delete");
}

export function publicObjectUrl(bucket: string, key: string) {
  const { url } = settings();
  return `${url}/storage/v1/object/public/${encodeURIComponent(bucket)}/${encodePath(key)}`;
}
