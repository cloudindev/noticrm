import { beforeEach, describe, expect, it, vi } from "vitest";

type Row = Record<string, unknown>;

const db = vi.hoisted(() => {
  let seq = 0;
  const id = (p: string) => `${p}_${++seq}`;
  const created = { company: [] as Row[], person: [] as Row[], lead: [] as Row[], activity: [] as Row[] };
  const prisma = {
    company: {
      findFirst: vi.fn(async (): Promise<Row | null> => null),
      create: vi.fn(async ({ data }: { data: Row }) => {
        created.company.push(data);
        return { id: id("co") };
      }),
    },
    companyCategory: {
      findMany: vi.fn(async () => [
        { id: "cli", name: "Cliente", color: "green", parentId: null, position: 0 },
        { id: "tie", name: "Tiendas", color: "gray", parentId: "cli", position: 0 },
        { id: "prov", name: "Proveedor", color: "blue", parentId: null, position: 1 },
      ]),
    },
    person: { create: vi.fn(async ({ data }: { data: Row }) => (created.person.push(data), { id: id("pe") })) },
    lead: { create: vi.fn(async ({ data }: { data: Row }) => (created.lead.push(data), { id: id("le") })) },
    activity: { create: vi.fn(async ({ data }: { data: Row }) => (created.activity.push(data), { id: id("ac") })) },
  };
  const reset = () => {
    seq = 0;
    for (const k of Object.keys(created) as (keyof typeof created)[]) created[k].length = 0;
    prisma.company.findFirst.mockClear();
    prisma.company.create.mockClear();
  };
  return { prisma, created, reset };
});

const tenantMocks = vi.hoisted(() => ({
  requireActionContext: vi.fn(async () => ({ userId: "u1", tenant: { id: "t1" }, membership: { role: "OWNER" } })),
}));

vi.mock("@/lib/prisma", () => ({ prisma: db.prisma }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/tenant", async () => {
  // Keep the real AccessError/actionError; only the session lookup is faked.
  const real = await vi.importActual<typeof import("@/lib/tenant")>("@/lib/tenant");
  return { ...real, requireActionContext: tenantMocks.requireActionContext };
});
vi.mock("@/lib/auth", () => ({ auth: vi.fn() }));

import { importRecords, previewImportMapping } from "@/features/records/import-actions";

beforeEach(() => {
  db.reset();
  tenantMocks.requireActionContext.mockClear();
});

describe("previewImportMapping", () => {
  it("maps Spanish/English headers ignoring case, accents and punctuation", async () => {
    expect(
      await previewImportMapping("COMPANY", ["Nombre", "Razón social", "CIF/NIF", "Teléfono", "Código Postal", "País", "Sitio web", "Año fundación", "Columna rara"])
    ).toEqual({
      Nombre: "name",
      "Razón social": "legalName",
      "CIF/NIF": "taxId",
      Teléfono: "phone",
      "Código Postal": "addressZip",
      País: "addressCountry",
      "Sitio web": "website",
      "Año fundación": "foundationYear",
      "Columna rara": null,
    });
  });

  it("uses per-entity aliases", async () => {
    expect(await previewImportMapping("PERSON", ["First Name", "Last Name", "E-mail", "Cargo", "Empresa", "LinkedIn URL"])).toEqual({
      "First Name": "name",
      "Last Name": "lastName",
      "E-mail": "email",
      Cargo: "jobTitle",
      Empresa: "company",
      "LinkedIn URL": "linkedinUrl",
    });
    expect(await previewImportMapping("LEAD", ["Oportunidad", "Importe", "Etapa", "Cierre previsto", "Origen"])).toEqual({
      Oportunidad: "name",
      Importe: "value",
      Etapa: "status",
      "Cierre previsto": "dueDate",
      Origen: "source",
    });
  });

  it("returns an empty mapping for unknown entity types", async () => {
    expect(await previewImportMapping("INVOICE", ["Nombre"])).toEqual({});
  });
});

describe("importRecords", () => {
  it("assigns company types from a Tipo column and warns about unknown ones", async () => {
    const res = await importRecords("acme", "COMPANY", [
      { Nombre: "Tienda Sol", Tipo: "Cliente / Tiendas; Hoteles" },
      { Nombre: "Fabricante X", Tipos: "proveedor" },
      { Nombre: "Sin tipo" },
    ]);
    expect(res).toMatchObject({ success: true, created: 3 });
    expect(db.created.company[0].categories).toEqual({ connect: [{ id: "tie" }, { id: "cli" }] });
    expect(db.created.company[1].categories).toEqual({ connect: [{ id: "prov" }] });
    expect(db.created.company[2].categories).toBeUndefined();
    expect((res as { warnings: string[] }).warnings[0]).toContain("Hoteles");
  });

  it("rejects invalid entity types before checking permissions", async () => {
    expect(await importRecords("acme", "INVOICE", [{ name: "x" }])).toEqual({ error: "Tipo de registro no válido" });
    expect(tenantMocks.requireActionContext).not.toHaveBeenCalled();
  });

  it("requires create permission on the matching section", async () => {
    await importRecords("acme", "PERSON", [{ Nombre: "Ana" }]);
    expect(tenantMocks.requireActionContext).toHaveBeenCalledWith("acme", { section: "people", operation: "create" });
  });

  it("returns AccessError messages from the permission check", async () => {
    const { AccessError } = await import("@/lib/tenant");
    tenantMocks.requireActionContext.mockRejectedValueOnce(new AccessError("No tienes permiso para esta acción"));
    expect(await importRecords("acme", "COMPANY", [{ Nombre: "Acme" }])).toEqual({ error: "No tienes permiso para esta acción" });
  });

  it("validates the row count", async () => {
    expect(await importRecords("acme", "COMPANY", [])).toEqual({ error: "El archivo no tiene filas" });
    const many = Array.from({ length: 5001 }, () => ({ Nombre: "x" }));
    expect(await importRecords("acme", "COMPANY", many)).toEqual({ error: "Máximo 5.000 filas por importación" });
  });

  it("imports companies with normalised website, logo, email, year and default country", async () => {
    const res = await importRecords("acme", "COMPANY", [
      { Empresa: "Acme", Web: "www.acme.es", Email: "Hola@ACME.es", "Año fundación": "1999-05-01", CIF: "B12345678" },
      { Empresa: "Beta", Web: "http://beta.io", Pais: "Portugal", Fundacion: "n/a" },
    ]);
    expect(res).toEqual({ success: true, created: 2, skipped: [], skippedCount: 0, warnings: [] });
    expect(db.created.company[0]).toMatchObject({
      tenantId: "t1",
      ownerId: "u1",
      name: "Acme",
      website: "https://www.acme.es",
      logoUrl: "https://www.google.com/s2/favicons?domain=acme.es&sz=128",
      email: "hola@acme.es",
      foundationYear: 1999,
      taxId: "B12345678",
      addressCountry: "España",
    });
    expect(db.created.company[1]).toMatchObject({ website: "http://beta.io", addressCountry: "Portugal", foundationYear: null });
    expect(db.created.activity).toHaveLength(2);
  });

  it("skips rows without a name and reports human line numbers", async () => {
    const res = await importRecords("acme", "COMPANY", [{ Nombre: "Acme" }, { Nombre: "  ", Email: "x@y.z" }, { Web: "beta.io" }]);
    expect(res).toMatchObject({ success: true, created: 1, skipped: ["Fila 3: falta el nombre", "Fila 4: falta el nombre"], skippedCount: 2 });
  });

  it("drops an invalid email but still imports the row (reported as a warning, not a skip)", async () => {
    const res = await importRecords("acme", "COMPANY", [{ Nombre: "Acme", Email: "not-an-email" }]);
    expect(res).toMatchObject({ created: 1, skipped: [], skippedCount: 0, warnings: ["Fila 2: email no válido (se importa sin email)"] });
    expect(db.created.company[0].email).toBeNull();
  });

  it("first matching column wins when two headers map to the same field", async () => {
    await importRecords("acme", "COMPANY", [{ Nombre: "Acme", Empresa: "Otra" }]);
    expect(db.created.company[0].name).toBe("Acme");
  });

  it("splits a full name into first/last for people and links companies (deduplicated)", async () => {
    db.prisma.company.findFirst.mockResolvedValueOnce({ id: "co_existing" });
    const res = await importRecords("acme", "PERSON", [
      { Nombre: "Ana García López", Empresa: "Acme" },
      { Nombre: "Luis", Apellidos: "Pérez", Empresa: "ACME" },
      { Nombre: "Eva", Empresa: "Nueva SL" },
    ]);
    expect(res).toMatchObject({ success: true, created: 3 });
    expect(db.created.person.map((p) => [p.name, p.lastName, p.companyId])).toEqual([
      ["Ana", "García López", "co_existing"],
      ["Luis", "Pérez", "co_existing"],
      ["Eva", null, expect.stringMatching(/^co_\d+$/)],
    ]);
    // "Acme" and "ACME" resolve once (case-insensitive cache); "Nueva SL" is created.
    expect(db.prisma.company.findFirst).toHaveBeenCalledTimes(2);
    expect(db.created.company).toEqual([{ tenantId: "t1", name: "Nueva SL", ownerId: "u1" }]);
  });

  it("maps lead stages by id or Spanish label (accent-insensitive) and defaults to the first stage", async () => {
    await importRecords("acme", "LEAD", [
      { Nombre: "A", Fase: "won" },
      { Nombre: "B", Fase: "Negociacion" },
      { Nombre: "C", Fase: "Propuesta enviada" },
      { Nombre: "D", Fase: "¿?" },
      { Nombre: "E" },
    ]);
    expect(db.created.lead.map((l) => [l.status, l.probability])).toEqual([
      ["WON", 100],
      ["NEGOTIATION", 75],
      ["PROPOSAL", 50],
      ["PROSPECTING", 10],
      ["PROSPECTING", 10],
    ]);
  });

  it.each<[string, number | null]>([
    ["1.234,56 €", 1234.56],
    ["1.234.567", 1234567],
    ["1500", 1500],
    ["1500,5", 1500.5],
    ["12.5", 12.5],
    ["€ 2.000", 2000],
  ])("parses Spanish-formatted lead value %j → %j", async (raw, expected) => {
    await importRecords("acme", "LEAD", [{ Nombre: "Deal", Valor: raw }]);
    expect(db.created.lead[0].value).toBe(expected);
  });

  // US-formatted amounts and non-numeric text (stored as null, not 0).
  it.each<[string, number]>([
    ["1,234.56", 1234.56],
    ["1,234", 1234],
    ["0.125", 0.125],
    ["$1,234,567.8", 1234567.8],
  ])("parses US-formatted amount %j → %j", async (raw, expected) => {
    await importRecords("acme", "LEAD", [{ Nombre: "Deal", Valor: raw }]);
    expect(db.created.lead[0].value).toBe(expected);
  });

  it("leaves the value empty for non-numeric text", async () => {
    await importRecords("acme", "LEAD", [{ Nombre: "Deal", Valor: "a consultar" }]);
    expect(db.created.lead[0].value).toBeNull();
  });

  it("parses lead close dates and ignores invalid ones", async () => {
    await importRecords("acme", "LEAD", [
      { Nombre: "A", "Fecha cierre": "2026-03-01", Cierre: "2026-03-01" },
      { Nombre: "B", Cierre: "pronto" },
    ]);
    expect((db.created.lead[0].dueDate as Date).toISOString()).toBe("2026-03-01T00:00:00.000Z");
    expect(db.created.lead[1].dueDate).toBeNull();
  });
});
