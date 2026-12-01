import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => {
  const record = vi.fn(async (): Promise<Record<string, unknown> | null> => ({ id: "r1", logoUrl: null }));
  const update = vi.fn(async () => ({}));
  return {
    record,
    update,
    prisma: {
      company: { findFirst: record, update },
      person: { findFirst: record, update },
      lead: { findFirst: record, update },
      membership: { findFirst: vi.fn(async (): Promise<object | null> => ({ id: "m2" })) },
      user: { findUnique: vi.fn(async () => ({ name: "Eva", email: "eva@acme.test" })) },
      activity: { create: vi.fn(async () => ({})) },
    },
    requireActionContext: vi.fn(async () => ({
      userId: "u1",
      tenant: { id: "t1" },
      membership: { role: "MEMBER", visibilityScope: "GLOBAL" },
    })),
  };
});

vi.mock("@/lib/prisma", () => ({ prisma: m.prisma }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth", () => ({ auth: vi.fn() }));
vi.mock("@/lib/tenant", async () => {
  const real = await vi.importActual<typeof import("@/lib/tenant")>("@/lib/tenant");
  return { ...real, requireActionContext: m.requireActionContext };
});

import { updateRecordField } from "@/features/records/actions";

const set = (entity: string, field: string, value: unknown) => updateRecordField("acme", entity, "r1", field, value);
const saved = () => (m.update.mock.calls.at(-1) as unknown as [{ data: Record<string, unknown> }] | undefined)?.[0].data;

beforeEach(() => {
  vi.clearAllMocks();
  m.record.mockResolvedValue({ id: "r1", logoUrl: null });
  m.prisma.membership.findFirst.mockResolvedValue({ id: "m2" });
});

describe("updateRecordField guards", () => {
  it("rejects unknown entity types and non-editable fields", async () => {
    expect(await set("INVOICE", "name", "x")).toEqual({ error: "Tipo de registro no válido" });
    expect(await set("COMPANY", "tenantId", "t2")).toEqual({ error: "Campo no editable" });
    expect(await set("COMPANY", "logoUrl", "x")).toEqual({ error: "Campo no editable" });
    expect(m.update).not.toHaveBeenCalled();
  });

  it("checks edit permission on the entity's section", async () => {
    await set("LEAD", "name", "Deal");
    expect(m.requireActionContext).toHaveBeenCalledWith("acme", { section: "leads", operation: "edit" });
  });

  it("scopes the record lookup to the tenant (and owner when restricted)", async () => {
    m.requireActionContext.mockResolvedValueOnce({ userId: "u1", tenant: { id: "t1" }, membership: { role: "MEMBER", visibilityScope: "OWNED" } });
    await set("COMPANY", "name", "Acme");
    expect(m.record).toHaveBeenCalledWith({ where: { id: "r1", tenantId: "t1", ownerId: "u1" } });
  });

  it("returns not found for records outside the scope", async () => {
    m.record.mockResolvedValueOnce(null);
    expect(await set("COMPANY", "name", "Acme")).toEqual({ error: "Registro no encontrado" });
    expect(m.update).not.toHaveBeenCalled();
  });
});

describe("field coercion", () => {
  it("required text cannot be emptied; optional text becomes null", async () => {
    expect(await set("COMPANY", "name", "   ")).toEqual({ error: "Nombre es obligatorio" });
    expect(await set("COMPANY", "sector", "  ")).toEqual({ success: true, value: null });
    expect(await set("COMPANY", "sector", null)).toEqual({ success: true, value: null });
  });

  it("trims and truncates text (500) and textarea (20 000)", async () => {
    expect(await set("COMPANY", "sector", "  Retail  ")).toEqual({ success: true, value: "Retail" });
    expect(((await set("COMPANY", "sector", "x".repeat(600))) as { value: string }).value).toHaveLength(500);
    expect(((await set("COMPANY", "notes", "y".repeat(25000))) as { value: string }).value).toHaveLength(20000);
  });

  it("validates and lowercases emails", async () => {
    expect(await set("PERSON", "email", "Ana@Acme.ES")).toEqual({ success: true, value: "ana@acme.es" });
    expect(await set("PERSON", "email", "ana@acme")).toEqual({ error: "Email no válido" });
    expect(await set("PERSON", "email", "a b@acme.es")).toEqual({ error: "Email no válido" });
  });

  it("adds https:// to URLs and rejects invalid ones", async () => {
    expect(await set("PERSON", "linkedinUrl", "linkedin.com/in/ana")).toEqual({ success: true, value: "https://linkedin.com/in/ana" });
    expect(await set("PERSON", "linkedinUrl", "HTTP://x.io")).toEqual({ success: true, value: "HTTP://x.io" });
    expect(await set("PERSON", "linkedinUrl", "javascript:alert(1)")).toEqual({ error: "URL no válida" });
    expect(await set("PERSON", "linkedinUrl", "a b c")).toEqual({ error: "URL no válida" });
  });

  it("sets a favicon logo when a company gets its first website", async () => {
    await set("COMPANY", "website", "www.acme.es");
    expect(saved()).toEqual({ website: "https://www.acme.es", logoUrl: "https://www.google.com/s2/favicons?domain=acme.es&sz=128" });

    m.record.mockResolvedValueOnce({ id: "r1", logoUrl: "https://cdn/logo.png" });
    await set("COMPANY", "website", "beta.io");
    expect(saved()).toEqual({ website: "https://beta.io" });
  });

  it("rounds numbers and accepts a decimal comma", async () => {
    expect(await set("COMPANY", "foundationYear", "1999")).toEqual({ success: true, value: 1999 });
    expect(await set("COMPANY", "foundationYear", "1999,6")).toEqual({ success: true, value: 2000 });
    expect(await set("COMPANY", "foundationYear", "mil")).toEqual({ error: "Año fundación debe ser un número" });
  });

  it.each<[string, number]>([
    ["1.234,56 €", 1234.56],
    ["2.000", 2000],
    ["2500", 2500],
    ["99,9", 99.9],
  ])("parses currency %j → %d", async (raw, expected) => {
    expect(await set("LEAD", "value", raw)).toEqual({ success: true, value: expected });
  });

  it("rejects negative currency", async () => {
    expect(await set("LEAD", "value", "-5")).toEqual({ error: "Valor no válido" });
  });

  // Non-numeric text must not strip down to "" and save as Number("") === 0.
  it("rejects non-numeric currency text instead of saving 0", async () => {
    expect(await set("LEAD", "value", "a consultar")).toEqual({ error: "Valor no válido" });
  });

  it("validates percentages 0–100 and rounds them", async () => {
    expect(await set("LEAD", "probability", "45%")).toEqual({ success: true, value: 45 });
    expect(await set("LEAD", "probability", "33.6")).toEqual({ success: true, value: 34 });
    expect(await set("LEAD", "probability", "0")).toEqual({ success: true, value: 0 });
    expect(await set("LEAD", "probability", "101")).toEqual({ error: "La probabilidad debe estar entre 0 y 100" });
    expect(await set("LEAD", "probability", "-1")).toEqual({ error: "La probabilidad debe estar entre 0 y 100" });
    expect(await set("LEAD", "probability", "mucho")).toEqual({ error: "La probabilidad debe estar entre 0 y 100" });
  });

  it("parses dates and returns them as ISO strings", async () => {
    expect(await set("LEAD", "dueDate", "2026-03-01")).toEqual({ success: true, value: "2026-03-01T00:00:00.000Z" });
    expect(saved()).toEqual({ dueDate: new Date("2026-03-01T00:00:00.000Z") });
    expect(await set("LEAD", "dueDate", "mañana")).toEqual({ error: "Fecha no válida" });
  });

  it("only accepts listed select options", async () => {
    expect(await set("COMPANY", "status", "CUSTOMER")).toEqual({ success: true, value: "CUSTOMER" });
    expect(await set("COMPANY", "status", "VIP")).toEqual({ error: "Opción no válida para Estado" });
    expect(await set("LEAD", "source", "Web")).toEqual({ success: true, value: "Web" });
  });

  it("relations must belong to the tenant", async () => {
    m.record.mockResolvedValueOnce({ id: "r1" }).mockResolvedValueOnce(null);
    expect(await set("PERSON", "companyId", "co_other_tenant")).toEqual({ error: "Registro relacionado no encontrado" });
    expect(m.record).toHaveBeenLastCalledWith({ where: { id: "co_other_tenant", tenantId: "t1" }, select: { id: true } });
  });

  it("owners must be members of the workspace", async () => {
    m.prisma.membership.findFirst.mockResolvedValueOnce(null);
    expect(await set("COMPANY", "ownerId", "u_outsider")).toEqual({ error: "Usuario no válido" });
    expect(m.prisma.membership.findFirst).toHaveBeenCalledWith({ where: { tenantId: "t1", userId: "u_outsider" } });
    expect(await set("COMPANY", "ownerId", "u2")).toEqual({ success: true, value: "u2" });
  });
});

describe("lead stage changes", () => {
  it("sets probability and closedAt, and logs a STAGE_CHANGED activity", async () => {
    expect(await set("LEAD", "status", "WON")).toEqual({ success: true, value: "WON" });
    expect(saved()).toMatchObject({ status: "WON", probability: 100, closedAt: expect.any(Date) });
    expect(m.prisma.activity.create).toHaveBeenLastCalledWith({
      data: expect.objectContaining({ type: "STAGE_CHANGED", summary: "movió la oportunidad a Ganada" }),
    });

    await set("LEAD", "status", "NEGOTIATION");
    expect(saved()).toEqual({ status: "NEGOTIATION", probability: 75, closedAt: null });
  });

  it("rejects unknown stages", async () => {
    expect(await set("LEAD", "status", "ARCHIVED")).toEqual({ error: "Opción no válida para Fase" });
  });
});
