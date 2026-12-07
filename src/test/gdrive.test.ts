import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  prisma: {
    googleDriveConnection: { findUnique: vi.fn(), update: vi.fn(async () => ({})), findMany: vi.fn(async () => []), delete: vi.fn() },
    driveFile: { findMany: vi.fn(async () => []), create: vi.fn(async () => ({})), findFirst: vi.fn(), delete: vi.fn(async () => ({})) },
    driveFolder: { findFirst: vi.fn(), create: vi.fn() },
    lead: { findUnique: vi.fn(async () => ({ name: "Licencias CRM" })) },
    company: { findUnique: vi.fn(async () => ({ name: "Mercadona" })) },
    tenant: { update: vi.fn() },
  },
  logActivity: vi.fn(async () => {}),
  ctx: { userId: "u1", tenant: { id: "t1", slug: "acme", modules: ["gdrive"] }, membership: { role: "ADMIN", visibilityScope: "GLOBAL" } },
}));
vi.mock("@/lib/prisma", () => ({ prisma: m.prisma }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth", () => ({ auth: vi.fn() }));
vi.mock("@/lib/crm", () => ({ assertEntityInTenant: vi.fn(async () => {}), logActivity: m.logActivity, revalidateTenant: vi.fn() }));
vi.mock("@/lib/tenant", async () => {
  const real = await vi.importActual<typeof import("@/lib/tenant")>("@/lib/tenant");
  return { ...real, requireActionContext: vi.fn(async () => m.ctx) };
});

import { decryptSecret, encryptSecret, signValue, verifyValue } from "@/lib/secret-box";
import { attachDriveFiles, unlinkDriveFile, uploadToDrive } from "@/features/gdrive/actions";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("AUTH_SECRET", "test-secret-test-secret-test-secret");
  for (const k of ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "GOOGLE_API_KEY", "GOOGLE_APP_ID"]) vi.stubEnv(k, "x");
  // A connected member with a still-valid (encrypted) access token.
  m.prisma.googleDriveConnection.findUnique.mockResolvedValue({ id: "c1", refreshTokenEnc: encryptSecret("rt", "gdrive"), accessToken: encryptSecret("at", "gdrive"), accessExpiresAt: new Date(Date.now() + 60_000) });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("secret box", () => {
  it("encrypts and decrypts per purpose, and detects tampering", () => {
    const box = encryptSecret("refresh-token", "gdrive");
    expect(box).not.toContain("refresh-token");
    expect(decryptSecret(box, "gdrive")).toBe("refresh-token");
    expect(() => decryptSecret(box, "other")).toThrow();
    expect(() => decryptSecret(box.slice(0, -2) + "AA", "gdrive")).toThrow();
  });

  it("signs values (OAuth state) and rejects forgeries", () => {
    const v = signValue({ u: "u1", t: "acme" }, "gdrive-state");
    expect(verifyValue<{ u: string }>(v, "gdrive-state")).toEqual({ u: "u1", t: "acme" });
    expect(verifyValue(v, "other")).toBeNull();
    expect(verifyValue(v.replace(/^./, "x"), "gdrive-state")).toBeNull();
  });
});

describe("Google Drive actions", () => {
  it("links picked files after reading them from Drive with the member's token", async () => {
    const fetchMock = vi.fn(async (..._args: unknown[]) => json({ id: "fileAAAAAAAAAA", name: "Plano.pdf", mimeType: "application/pdf", webViewLink: "https://drive.google.com/file/d/x", iconLink: "https://i/pdf.png", size: "1200" }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await attachDriveFiles("acme", { type: "LEAD", id: "l1" }, ["fileAAAAAAAAAA", "bad id!"])).toEqual({ success: true, count: 1 });
    expect((fetchMock.mock.calls[0] as unknown as [string, { headers: Record<string, string> }])[1].headers.authorization).toBe("Bearer at");
    expect(m.prisma.driveFile.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ tenantId: "t1", leadId: "l1", driveFileId: "fileAAAAAAAAAA", name: "Plano.pdf", url: "https://drive.google.com/file/d/x", size: 1200, addedById: "u1" }),
    });
  });

  it("refuses files the member can't access in Drive", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json({ error: {} }, 404)));
    expect(await attachDriveFiles("acme", { type: "LEAD", id: "l1" }, ["fileAAAAAAAAAA"])).toEqual({ error: "No tienes acceso a ese archivo de Google Drive." });
    expect(m.prisma.driveFile.create).not.toHaveBeenCalled();
  });

  it("asks to connect when the member has no Google account", async () => {
    m.prisma.googleDriveConnection.findUnique.mockResolvedValue(null);
    expect(await attachDriveFiles("acme", { type: "LEAD", id: "l1" }, ["fileAAAAAAAAAA"])).toEqual({ error: "Conecta tu cuenta de Google Drive primero." });
  });

  it("uploads into the record's folder, creating it once", async () => {
    m.prisma.driveFolder.findFirst.mockResolvedValue(null);
    m.prisma.driveFolder.create.mockResolvedValue({ driveId: "folder1", url: "https://drive.google.com/drive/folders/folder1" });
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(json({ id: "folder1", name: "Mercadona · NotiCRM", mimeType: "application/vnd.google-apps.folder", webViewLink: "https://drive.google.com/drive/folders/folder1" }))
      .mockResolvedValueOnce(json({ id: "f9", name: "oferta.pdf", mimeType: "application/pdf", webViewLink: "https://drive.google.com/file/d/f9" }));
    vi.stubGlobal("fetch", fetchMock);
    const fd = new FormData();
    fd.append("file", new File([new Uint8Array(10)], "oferta.pdf", { type: "application/pdf" }));
    expect(await uploadToDrive("acme", { type: "COMPANY", id: "c1" }, fd)).toEqual({ success: true, count: 1 });
    const folderReq = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(folderReq).toEqual({ name: "Mercadona · NotiCRM", mimeType: "application/vnd.google-apps.folder" });
    expect(fetchMock.mock.calls[1][0]).toContain("/upload/drive/v3/files?uploadType=multipart");
    expect(Buffer.from(fetchMock.mock.calls[1][1].body).toString()).toContain('"parents":["folder1"]');
    expect(m.prisma.driveFile.create).toHaveBeenCalledWith({ data: expect.objectContaining({ companyId: "c1", driveFileId: "f9" }) });
  });

  it("unlinking removes only the link (the file stays in Drive)", async () => {
    m.prisma.driveFile.findFirst.mockResolvedValue({ id: "d1", name: "Plano.pdf", leadId: "l1", companyId: null, addedById: "u1" });
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    expect(await unlinkDriveFile("acme", "d1")).toEqual({ success: true });
    expect(m.prisma.driveFile.delete).toHaveBeenCalledWith({ where: { id: "d1" } });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
