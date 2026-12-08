import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  prisma: {
    storedFile: {
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({ id: "sf1", ...data })),
      findUnique: vi.fn(),
      update: vi.fn(async () => ({})),
      findMany: vi.fn(),
      deleteMany: vi.fn(async () => ({ count: 1 })),
    },
  },
}));
vi.mock("@/lib/prisma", () => ({ prisma: m.prisma }));

import { deleteStoredFiles, readFile, storeFile, storePublicImage } from "@/lib/storage";
import { safeObjectKey } from "@/lib/supabase-storage";

const REF = "abcdefghijklmnopqrst";
const ok = (body: unknown = {}) => new Response(typeof body === "string" ? body : JSON.stringify(body), { status: 200 });
type Call = [string, RequestInit & { headers: Record<string, string> }];

let fetchMock: ReturnType<typeof vi.fn>;
const calls = () => fetchMock.mock.calls as unknown as Call[];

beforeEach(() => {
  vi.clearAllMocks();
  for (const k of ["S3_INTERNAL_ENDPOINT", "S3_PUBLIC_ENDPOINT", "S3_BUCKET_NAME", "S3_ACCESS_KEY", "S3_SECRET_KEY", "SUPABASE_URL", "STORAGE_BACKEND"]) vi.stubEnv(k, "");
  vi.stubEnv("DATABASE_URL", `postgresql://postgres.${REF}:pw@aws-0-eu-west-1.pooler.supabase.com:6543/postgres`);
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "sb_secret_test");
  fetchMock = vi.fn(async () => ok());
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Supabase Storage backend", () => {
  it("uploads to the private bucket of the project in DATABASE_URL, with a safe key", async () => {
    const row = await storeFile({ tenantId: "t1", key: "leads/l1/ab12-Presupuesto año 2026 (v2).pdf", filename: "Presupuesto año 2026 (v2).pdf", contentType: "application/pdf", body: Buffer.from("pdf") });
    expect(row.backend).toBe("supabase");
    expect(row.key).toBe("tenants/t1/leads/l1/ab12-Presupuesto_ano_2026_v2_.pdf");
    const upload = calls().find(([u]) => u.includes("/object/"))!;
    expect(upload[0]).toBe(`https://${REF}.supabase.co/storage/v1/object/noticrm-files/tenants/t1/leads/l1/ab12-Presupuesto_ano_2026_v2_.pdf`);
    expect(upload[1].method).toBe("POST");
    expect(upload[1].headers.apikey).toBe("sb_secret_test");
    // sb_secret keys aren't JWTs: no Bearer header.
    expect(upload[1].headers.authorization).toBeUndefined();
    expect(m.prisma.storedFile.create.mock.calls[0][0].data).not.toHaveProperty("data");
  });

  it("creates the bucket private (an existing bucket is fine)", async () => {
    vi.resetModules();
    const fresh = await import("@/lib/storage");
    fetchMock.mockImplementationOnce(async () => new Response(JSON.stringify({ message: "The resource already exists" }), { status: 400 }));
    await fresh.storeFile({ tenantId: "t1", key: "x.pdf", filename: "x.pdf", contentType: "application/pdf", body: Buffer.from("1") });
    const bucket = calls().find(([u]) => u.endsWith("/storage/v1/bucket"))!;
    expect(JSON.parse(bucket[1].body as string)).toMatchObject({ id: "noticrm-files", public: false });
    expect(calls().some(([u]) => u.includes("/object/noticrm-files/"))).toBe(true);
  });

  it("legacy service_role JWTs also go as Bearer", async () => {
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "eyJhbGciOiJIUzI1NiJ9.x.y");
    await storeFile({ tenantId: "t1", key: "a.pdf", filename: "a.pdf", contentType: "application/pdf", body: Buffer.from("1") });
    expect(calls().at(-1)![1].headers.authorization).toBe("Bearer eyJhbGciOiJIUzI1NiJ9.x.y");
  });

  it("falls back to Postgres when Supabase fails (auto mode)", async () => {
    vi.resetModules();
    const fresh = await import("@/lib/storage");
    fetchMock.mockImplementation(async () => new Response("down", { status: 503 }));
    const row = await fresh.storeFile({ tenantId: "t1", key: "b.pdf", filename: "b.pdf", contentType: "application/pdf", body: Buffer.from("bytes") });
    expect(row.backend).toBe("db");
    expect(m.prisma.storedFile.create.mock.calls[0][0].data).toMatchObject({ backend: "db", data: Buffer.from("bytes") });
  });

  it("reads and deletes objects through the API", async () => {
    fetchMock.mockImplementationOnce(async () => ok("hello"));
    expect((await readFile({ id: "sf1", backend: "supabase", key: "tenants/t1/a.pdf" })).toString()).toBe("hello");
    expect(calls()[0][0]).toBe(`https://${REF}.supabase.co/storage/v1/object/authenticated/noticrm-files/tenants/t1/a.pdf`);

    m.prisma.storedFile.findMany.mockResolvedValue([{ id: "sf1", backend: "supabase", key: "tenants/t1/a.pdf" }]);
    await deleteStoredFiles("t1", ["sf1"]);
    const del = calls().find(([, i]) => i.method === "DELETE")!;
    expect(del[0]).toBe(`https://${REF}.supabase.co/storage/v1/object/noticrm-files`);
    expect(JSON.parse(del[1].body as string)).toEqual({ prefixes: ["tenants/t1/a.pdf"] });
    expect(m.prisma.storedFile.deleteMany).toHaveBeenCalledWith({ where: { tenantId: "t1", id: { in: ["sf1"] } } });
  });

  it("a file kept in Postgres moves to Supabase when it's read, and its bytes leave the database", async () => {
    m.prisma.storedFile.findUnique.mockResolvedValue({ data: Buffer.from("jpeg"), contentType: "image/jpeg" });
    expect((await readFile({ id: "sf9", backend: "db", key: "tenants/t1/leads/l1/foto.jpeg" })).toString()).toBe("jpeg");
    expect(calls().some(([u, i]) => i.method === "POST" && u.endsWith("/object/noticrm-files/tenants/t1/leads/l1/foto.jpeg"))).toBe(true);
    expect(m.prisma.storedFile.update).toHaveBeenCalledWith({ where: { id: "sf9" }, data: { backend: "supabase", key: "tenants/t1/leads/l1/foto.jpeg", data: null } });

    // If the upload fails the file stays in Postgres and is still served.
    vi.clearAllMocks();
    m.prisma.storedFile.findUnique.mockResolvedValue({ data: Buffer.from("jpeg"), contentType: "image/jpeg" });
    fetchMock.mockImplementation(async () => new Response("down", { status: 503 }));
    expect((await readFile({ id: "sf9", backend: "db", key: "k.jpeg" })).toString()).toBe("jpeg");
    expect(m.prisma.storedFile.update).not.toHaveBeenCalled();
  });

  it("public images go to the public bucket and return its public URL", async () => {
    const url = await storePublicImage({ key: "avatars/u1-1.png", body: Buffer.from("png"), contentType: "image/png" });
    expect(url).toBe(`https://${REF}.supabase.co/storage/v1/object/public/noticrm-public/avatars/u1-1.png`);
  });

  it("a leftover STORAGE_BACKEND=db doesn't keep files out of Supabase", async () => {
    vi.stubEnv("STORAGE_BACKEND", "db");
    const row = await storeFile({ tenantId: "t1", key: "d.pdf", filename: "d.pdf", contentType: "application/pdf", body: Buffer.from("1") });
    expect(row.backend).toBe("supabase");
  });

  it("without a key it stays on Postgres", async () => {
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    const row = await storeFile({ tenantId: "t1", key: "c.pdf", filename: "c.pdf", contentType: "application/pdf", body: Buffer.from("1") });
    expect(row.backend).toBe("db");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sanitizes object keys", () => {
    expect(safeObjectKey("/tenants//t1/Planos #3 – obra.dwg")).toBe("tenants/t1/Planos_3_obra.dwg");
  });
});
