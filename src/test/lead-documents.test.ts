import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  prisma: {
    leadDocument: { count: vi.fn(async () => 0), create: vi.fn(async () => ({})), findFirst: vi.fn() },
  },
  storeFile: vi.fn(async () => ({ id: "f1" })),
  deleteStoredFiles: vi.fn(async () => {}),
  logActivity: vi.fn(async () => {}),
  ctx: { userId: "u1", tenant: { id: "t1" }, membership: { role: "MEMBER", visibilityScope: "GLOBAL", canDelete: false } },
}));

vi.mock("@/lib/prisma", () => ({ prisma: m.prisma }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth", () => ({ auth: vi.fn() }));
vi.mock("@/lib/storage", () => ({ storeFile: m.storeFile, deleteStoredFiles: m.deleteStoredFiles }));
vi.mock("@/features/storage/server", () => ({ storageLimitError: vi.fn(async () => null), checkStorageWarning: vi.fn(async () => {}) }));
vi.mock("@/lib/crm", () => ({ assertEntityInTenant: vi.fn(async () => {}), logActivity: m.logActivity, revalidateTenant: vi.fn() }));
vi.mock("@/lib/tenant", async () => {
  const real = await vi.importActual<typeof import("@/lib/tenant")>("@/lib/tenant");
  return { ...real, requireActionContext: vi.fn(async () => m.ctx) };
});

import { deleteLeadDocument, uploadDocuments, uploadLeadDocuments } from "@/features/leads/document-actions";
import { MAX_DOCUMENT_BYTES } from "@/features/leads/documents";

const fd = (...files: File[]) => {
  const f = new FormData();
  files.forEach((x) => f.append("file", x));
  return f;
};
const file = (name: string, size = 10, type = "application/pdf") => new File([new Uint8Array(size)], name, { type });

beforeEach(() => vi.clearAllMocks());

describe("opportunity documents", () => {
  it("stores each file and records it on the opportunity", async () => {
    expect(await uploadLeadDocuments("acme", "l1", fd(file("Plano planta.pdf"), file("foto.jpg", 5, "image/jpeg")))).toEqual({ success: true, count: 2 });
    expect(m.storeFile).toHaveBeenCalledTimes(2);
    expect(m.storeFile).toHaveBeenCalledWith(expect.objectContaining({ tenantId: "t1", filename: "Plano planta.pdf", contentType: "application/pdf" }));
    expect(m.prisma.leadDocument.create).toHaveBeenCalledWith({ data: { tenantId: "t1", leadId: "l1", fileId: "f1", name: "Plano planta.pdf", uploadedById: "u1" } });
    expect(m.logActivity).toHaveBeenCalledWith(expect.objectContaining({ type: "DOCUMENT_ADDED", summary: "subió el documento «Plano planta.pdf»" }));
  });

  it("attaches documents directly to a company", async () => {
    expect(await uploadDocuments("acme", { type: "COMPANY", id: "c1" }, fd(file("Tarifa 2027.pdf")))).toEqual({ success: true, count: 1 });
    expect(m.prisma.leadDocument.create).toHaveBeenCalledWith({ data: { tenantId: "t1", companyId: "c1", fileId: "f1", name: "Tarifa 2027.pdf", uploadedById: "u1" } });
    expect(m.storeFile).toHaveBeenCalledWith(expect.objectContaining({ key: expect.stringMatching(/^companies\/c1\//) }));
    expect(await uploadDocuments("acme", { type: "INVOICE" as "LEAD", id: "x" }, fd(file("a.pdf")))).toEqual({ error: "Registro no válido" });
  });

  it("rejects empty uploads, empty and oversized files", async () => {
    expect(await uploadLeadDocuments("acme", "l1", fd())).toEqual({ error: "No has elegido ningún archivo" });
    expect(await uploadLeadDocuments("acme", "l1", fd(file("vacio.pdf", 0)))).toEqual({ error: "Hay un archivo vacío" });
    expect("error" in (await uploadLeadDocuments("acme", "l1", fd(file("enorme.pdf", MAX_DOCUMENT_BYTES + 1))))).toBe(true);
    expect(m.storeFile).not.toHaveBeenCalled();
  });

  it("removes the stored bytes if the document row can't be created", async () => {
    m.prisma.leadDocument.create.mockRejectedValueOnce(new Error("db down"));
    expect("error" in (await uploadLeadDocuments("acme", "l1", fd(file("a.pdf"))))).toBe(true);
    expect(m.deleteStoredFiles).toHaveBeenCalledWith("t1", ["f1"]);
  });

  it("only the uploader or a member who can delete may remove a document", async () => {
    m.prisma.leadDocument.findFirst.mockResolvedValue({ id: "d1", name: "a.pdf", fileId: "f9", leadId: "l1", uploadedById: "u2" });
    expect("error" in (await deleteLeadDocument("acme", "d1"))).toBe(true);
    expect(m.deleteStoredFiles).not.toHaveBeenCalled();

    m.prisma.leadDocument.findFirst.mockResolvedValue({ id: "d1", name: "a.pdf", fileId: "f9", leadId: "l1", uploadedById: "u1" });
    expect(await deleteLeadDocument("acme", "d1")).toEqual({ success: true });
    expect(m.deleteStoredFiles).toHaveBeenCalledWith("t1", ["f9"]);
  });
});
