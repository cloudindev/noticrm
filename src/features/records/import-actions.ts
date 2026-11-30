"use server";

import { prisma } from "@/lib/prisma";
import { PLAN_LIMITS } from "@/lib/limits";
import { actionError, requireActionContext } from "@/lib/tenant";
import { EMAIL_RE, isEntityType, logActivity, logoFromWebsite, revalidateTenant } from "@/lib/crm";
import { LEAD_STAGES } from "@/features/leads/constants";

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]/g, "");

// Header aliases (normalized) -> field
const ALIASES: Record<string, Record<string, string[]>> = {
  COMPANY: {
    name: ["name", "nombre", "empresa", "company", "nombrecomercial"],
    legalName: ["legalname", "razonsocial"],
    taxId: ["taxid", "cif", "nif", "vat", "cifnif"],
    website: ["website", "web", "dominio", "domain", "url", "sitioweb"],
    email: ["email", "correo", "mail"],
    phone: ["phone", "telefono", "tel", "movil"],
    sector: ["sector", "industry", "industria"],
    addressCity: ["city", "ciudad", "localidad"],
    addressProvince: ["province", "provincia", "state", "region"],
    addressCountry: ["country", "pais"],
    addressZip: ["zip", "cp", "codigopostal", "postalcode"],
    address: ["address", "direccion"],
    employeeCount: ["employees", "empleados", "employeecount"],
    foundationYear: ["foundationyear", "founded", "fundacion", "anofundacion", "foundationdate"],
    notes: ["description", "descripcion", "notes", "notas"],
  },
  PERSON: {
    name: ["name", "nombre", "firstname", "first"],
    lastName: ["lastname", "apellidos", "apellido", "last", "surname"],
    email: ["email", "correo", "mail"],
    phone: ["phone", "telefono", "tel", "movil", "mobile"],
    jobTitle: ["jobtitle", "cargo", "puesto", "title", "position"],
    company: ["company", "empresa", "organization", "organizacion"],
    city: ["city", "ciudad"],
    linkedinUrl: ["linkedin", "linkedinurl"],
    notes: ["description", "descripcion", "notes", "notas"],
  },
  LEAD: {
    name: ["name", "nombre", "oportunidad", "deal", "title", "titulo"],
    value: ["value", "valor", "amount", "importe"],
    status: ["stage", "fase", "status", "estado", "etapa"],
    company: ["company", "empresa"],
    source: ["source", "origen"],
    dueDate: ["closedate", "cierre", "cierreprevisto", "duedate", "fecha"],
    notes: ["description", "descripcion", "notes", "notas"],
  },
};

function mapRow(entity: string, row: Record<string, string>) {
  const out: Record<string, string> = {};
  const aliases = ALIASES[entity];
  for (const [header, raw] of Object.entries(row)) {
    const h = norm(header);
    const value = (raw ?? "").toString().trim();
    if (!value) continue;
    for (const [field, keys] of Object.entries(aliases)) {
      if (keys.includes(h) && out[field] === undefined) out[field] = value;
    }
  }
  return out;
}

export async function previewImportMapping(entityType: string, headers: string[]) {
  if (!isEntityType(entityType)) return {};
  const res: Record<string, string | null> = {};
  for (const h of headers) {
    const n = norm(h);
    res[h] = Object.entries(ALIASES[entityType]).find(([, keys]) => keys.includes(n))?.[0] ?? null;
  }
  return res;
}

export async function importRecords(tenantSlug: string, entityType: string, rows: Record<string, string>[]) {
  try {
    if (!isEntityType(entityType)) return { error: "Tipo de registro no válido" };
    const section = entityType === "COMPANY" ? "companies" : entityType === "PERSON" ? "people" : "leads";
    const ctx = await requireActionContext(tenantSlug, { section, operation: "create" });
    if (rows.length === 0) return { error: "El archivo no tiene filas" };
    if (rows.length > 5000) return { error: "Máximo 5.000 filas por importación" };

    const [c, p, l] = await Promise.all([
      prisma.company.count({ where: { tenantId: ctx.tenant.id } }),
      prisma.person.count({ where: { tenantId: ctx.tenant.id } }),
      prisma.lead.count({ where: { tenantId: ctx.tenant.id } }),
    ]);
    const max = PLAN_LIMITS[ctx.tenant.planTier].records;
    if (c + p + l + rows.length > max) return { error: `Tu plan permite ${max} registros. Esta importación lo superaría.` };

    const companyCache = new Map<string, string>();
    const companyIdFor = async (name: string) => {
      const key = name.toLowerCase();
      if (companyCache.has(key)) return companyCache.get(key)!;
      const existing = await prisma.company.findFirst({
        where: { tenantId: ctx.tenant.id, name: { equals: name, mode: "insensitive" } },
        select: { id: true },
      });
      const id =
        existing?.id ??
        (await prisma.company.create({ data: { tenantId: ctx.tenant.id, name, ownerId: ctx.userId }, select: { id: true } })).id;
      companyCache.set(key, id);
      return id;
    };

    let created = 0;
    const skipped: string[] = [];
    for (const [i, raw] of rows.entries()) {
      const r = mapRow(entityType, raw);
      const line = i + 2; // +1 header, +1 human numbering
      if (!r.name) {
        skipped.push(`Fila ${line}: falta el nombre`);
        continue;
      }
      if (r.email && !EMAIL_RE.test(r.email)) {
        skipped.push(`Fila ${line}: email no válido`);
        delete r.email;
      }
      if (entityType === "COMPANY") {
        const website = r.website ? (/^https?:\/\//i.test(r.website) ? r.website : `https://${r.website}`) : null;
        const year = r.foundationYear ? parseInt(r.foundationYear.slice(0, 4), 10) : null;
        const rec = await prisma.company.create({
          data: {
            tenantId: ctx.tenant.id,
            ownerId: ctx.userId,
            name: r.name,
            legalName: r.legalName ?? null,
            taxId: r.taxId ?? null,
            website,
            logoUrl: logoFromWebsite(website),
            email: r.email?.toLowerCase() ?? null,
            phone: r.phone ?? null,
            sector: r.sector ?? null,
            address: r.address ?? null,
            addressCity: r.addressCity ?? null,
            addressProvince: r.addressProvince ?? null,
            addressZip: r.addressZip ?? null,
            addressCountry: r.addressCountry ?? "España",
            employeeCount: r.employeeCount ?? null,
            foundationYear: year && Number.isFinite(year) ? year : null,
            notes: r.notes ?? null,
          },
        });
        await logActivity({ tenantId: ctx.tenant.id, entityType: "COMPANY", entityId: rec.id, type: "CREATED", actorId: ctx.userId, summary: "importó la empresa desde CSV" });
      } else if (entityType === "PERSON") {
        let first = r.name;
        let last = r.lastName ?? null;
        if (!last && first.includes(" ")) {
          const parts = first.split(/\s+/);
          first = parts.shift()!;
          last = parts.join(" ");
        }
        const rec = await prisma.person.create({
          data: {
            tenantId: ctx.tenant.id,
            ownerId: ctx.userId,
            name: first,
            lastName: last,
            email: r.email?.toLowerCase() ?? null,
            phone: r.phone ?? null,
            jobTitle: r.jobTitle ?? null,
            city: r.city ?? null,
            linkedinUrl: r.linkedinUrl ?? null,
            notes: r.notes ?? null,
            companyId: r.company ? await companyIdFor(r.company) : null,
          },
        });
        await logActivity({ tenantId: ctx.tenant.id, entityType: "PERSON", entityId: rec.id, type: "CREATED", actorId: ctx.userId, summary: "importó el contacto desde CSV" });
      } else {
        const stage =
          LEAD_STAGES.find((s) => norm(s.id) === norm(r.status ?? "") || norm(s.label) === norm(r.status ?? "")) ?? LEAD_STAGES[0];
        const value = r.value ? Number(r.value.replace(/[^\d,.-]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".")) : null;
        const due = r.dueDate ? new Date(r.dueDate) : null;
        const rec = await prisma.lead.create({
          data: {
            tenantId: ctx.tenant.id,
            ownerId: ctx.userId,
            name: r.name,
            status: stage.id,
            probability: stage.probability,
            value: value !== null && Number.isFinite(value) ? value : null,
            source: r.source ?? null,
            dueDate: due && !Number.isNaN(due.getTime()) ? due : null,
            notes: r.notes ?? null,
            companyId: r.company ? await companyIdFor(r.company) : null,
          },
        });
        await logActivity({ tenantId: ctx.tenant.id, entityType: "LEAD", entityId: rec.id, type: "CREATED", actorId: ctx.userId, summary: "importó la oportunidad desde CSV" });
      }
      created++;
    }

    revalidateTenant(tenantSlug);
    return { success: true, created, skipped: skipped.slice(0, 20), skippedCount: skipped.length };
  } catch (err) {
    return actionError(err, "No se pudo completar la importación");
  }
}
