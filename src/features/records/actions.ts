"use server";

import { prisma } from "@/lib/prisma";
import { actionError, ownerScope, requireActionContext, type Section, type TenantContext } from "@/lib/tenant";
import {
  EMAIL_RE,
  assertEntityInTenant,
  entityDisplayName,
  isEntityType,
  logActivity,
  logoFromWebsite,
  personName,
  revalidateTenant,
  type EntityType,
} from "@/lib/crm";
import { parseAmount } from "@/lib/crm-client";
import { provinceFromZip, provincesFor } from "@/lib/geo";
import { FIELDS_BY_ENTITY, type FieldDef } from "./fields";
import { isStage, stageLabel, stageProbability } from "@/features/leads/constants";
import { savePendingContact } from "@/features/leads/pending-contact-server";
import { deleteStoredFiles } from "@/lib/storage";

const SECTION: Record<EntityType, Section> = { COMPANY: "companies", PERSON: "people", LEAD: "leads" };

type Result<T = object> = ({ success: true } & T) | { error: string };

class ValidationError extends Error {}

async function coerce(ctx: TenantContext, def: FieldDef, raw: unknown): Promise<unknown> {
  const str = raw === null || raw === undefined ? "" : String(raw).trim();
  if (str === "") {
    if (def.required) throw new ValidationError(`${def.label} es obligatorio`);
    return null;
  }
  switch (def.type) {
    case "text":
    case "textarea":
    case "phone":
    case "country":
    case "province":
      return str.slice(0, def.type === "textarea" ? 20000 : 500);
    case "email":
      if (!EMAIL_RE.test(str)) throw new ValidationError("Email no válido");
      return str.toLowerCase();
    case "url": {
      const url = /^https?:\/\//i.test(str) ? str : `https://${str}`;
      try {
        new URL(url);
      } catch {
        throw new ValidationError("URL no válida");
      }
      return url;
    }
    case "number": {
      const n = Number(str.replace(",", "."));
      if (!Number.isFinite(n)) throw new ValidationError(`${def.label} debe ser un número`);
      return Math.round(n);
    }
    case "currency": {
      const n = parseAmount(str);
      if (n === null || n < 0) throw new ValidationError("Valor no válido");
      return n;
    }
    case "percent": {
      const n = Math.round(Number(str.replace("%", "")));
      if (!Number.isFinite(n) || n < 0 || n > 100) throw new ValidationError("La probabilidad debe estar entre 0 y 100");
      return n;
    }
    case "date": {
      const d = new Date(str);
      if (Number.isNaN(d.getTime())) throw new ValidationError("Fecha no válida");
      return d;
    }
    case "select":
      if (!def.options?.some((o) => o.value === str)) throw new ValidationError(`Opción no válida para ${def.label}`);
      return str;
    case "company":
    case "person":
      try {
        await assertEntityInTenant(ctx.tenant.id, def.type === "company" ? "COMPANY" : "PERSON", str, ownerScope(ctx));
      } catch {
        throw new ValidationError("Registro relacionado no encontrado");
      }
      return str;
    case "user": {
      const m = await prisma.membership.findFirst({ where: { tenantId: ctx.tenant.id, userId: str } });
      if (!m) throw new ValidationError("Usuario no válido");
      return str;
    }
  }
}

async function describeValue(ctx: TenantContext, def: FieldDef, value: unknown): Promise<string> {
  if (value === null || value === undefined) return "vacío";
  switch (def.type) {
    case "select":
      return def.options?.find((o) => o.value === value)?.label ?? String(value);
    case "currency":
      return new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" }).format(Number(value));
    case "percent":
      return `${value}%`;
    case "date":
      return (value as Date).toLocaleDateString("es-ES");
    case "company":
      return (await entityDisplayName(ctx.tenant.id, "COMPANY", String(value))) ?? "empresa";
    case "person":
      return (await entityDisplayName(ctx.tenant.id, "PERSON", String(value))) ?? "persona";
    case "user": {
      const u = await prisma.user.findUnique({ where: { id: String(value) }, select: { name: true, email: true } });
      return u?.name || u?.email || "usuario";
    }
    case "textarea":
      return "";
    default:
      return String(value);
  }
}

async function findRecord(ctx: TenantContext, type: EntityType, id: string) {
  const where = { id, tenantId: ctx.tenant.id, ...ownerScope(ctx) };
  if (type === "COMPANY") return prisma.company.findFirst({ where });
  if (type === "PERSON") return prisma.person.findFirst({ where });
  return prisma.lead.findFirst({ where });
}

export async function updateRecordField(
  tenantSlug: string,
  entityType: string,
  id: string,
  field: string,
  rawValue: unknown
): Promise<Result<{ value: unknown; also?: Record<string, unknown> }>> {
  try {
    if (!isEntityType(entityType)) return { error: "Tipo de registro no válido" };
    const ctx = await requireActionContext(tenantSlug, { section: SECTION[entityType], operation: "edit" });
    const def = FIELDS_BY_ENTITY[entityType].find((f) => f.key === field);
    if (!def) return { error: "Campo no editable" };

    const record = await findRecord(ctx, entityType, id);
    if (!record) return { error: "Registro no encontrado" };

    const value = await coerce(ctx, def, rawValue);
    const data: Record<string, unknown> = { [field]: value };

    if (entityType === "COMPANY" && field === "website" && value && !(record as { logoUrl?: string | null }).logoUrl) {
      data.logoUrl = logoFromWebsite(String(value));
    }

    // Address: a new country drops a province that isn't one of its own; a Spanish postal code
    // fills an empty province.
    if (entityType === "COMPANY") {
      const rec = record as { addressProvince?: string | null; addressCountry?: string | null; addressZip?: string | null };
      if (field === "addressCountry" && rec.addressProvince) {
        const list = provincesFor(value as string | null);
        if (!list.includes(rec.addressProvince) && (list.length || provincesFor(rec.addressCountry).includes(rec.addressProvince)))
          data.addressProvince = null;
      }
      if (field === "addressZip" && value && !rec.addressProvince) {
        const province = provinceFromZip(rec.addressCountry, String(value));
        if (province) data.addressProvince = province;
      }
    }

    let activityType = "UPDATED";
    if (entityType === "LEAD" && field === "status") {
      if (!isStage(String(value))) return { error: "Fase no válida" };
      data.probability = stageProbability(String(value));
      data.closedAt = value === "WON" || value === "LOST" ? new Date() : null;
      activityType = "STAGE_CHANGED";
    }

    if (entityType === "COMPANY") await prisma.company.update({ where: { id }, data });
    else if (entityType === "PERSON") await prisma.person.update({ where: { id }, data });
    else await prisma.lead.update({ where: { id }, data });

    const shown = await describeValue(ctx, def, value);
    await logActivity({
      tenantId: ctx.tenant.id,
      entityType,
      entityId: id,
      type: activityType,
      actorId: ctx.userId,
      summary:
        activityType === "STAGE_CHANGED"
          ? `movió la oportunidad a ${stageLabel(String(value))}`
          : def.type === "textarea"
            ? `actualizó ${def.label.toLowerCase()}`
            : `cambió ${def.label.toLowerCase()} a ${shown}`,
      data: { field, value: value instanceof Date ? value.toISOString() : (value as string | number | null) },
    });
    // A won opportunity from the web form: its submitter becomes a real contact now.
    if (entityType === "LEAD" && field === "status" && value === "WON") await savePendingContact(ctx.tenant.id, id, ctx.userId);

    revalidateTenant(tenantSlug);
    // Other fields this save changed too (e.g. the province after a country/postal code change).
    const also = "addressProvince" in data && field !== "addressProvince" ? { addressProvince: data.addressProvince } : undefined;
    return { success: true, value: value instanceof Date ? value.toISOString() : value, ...(also ? { also } : {}) };
  } catch (err) {
    if (err instanceof ValidationError) return { error: err.message };
    return actionError(err, "No se pudo guardar el cambio");
  }
}

export async function deleteRecord(tenantSlug: string, entityType: string, id: string): Promise<Result> {
  try {
    if (!isEntityType(entityType)) return { error: "Tipo de registro no válido" };
    const ctx = await requireActionContext(tenantSlug, { section: SECTION[entityType], operation: "delete" });
    const record = await findRecord(ctx, entityType, id);
    if (!record) return { error: "Registro no encontrado" };
    // An opportunity's or company's own documents go with it (rows cascade; stored bytes are removed
    // below). A company's opportunities keep theirs.
    const docOwner = entityType === "LEAD" ? { leadId: id } : entityType === "COMPANY" ? { companyId: id } : null;
    const documentFiles = docOwner
      ? (await prisma.leadDocument.findMany({ where: { tenantId: ctx.tenant.id, ...docOwner }, select: { fileId: true } })).map((d) => d.fileId)
      : [];

    await prisma.$transaction([
      entityType === "COMPANY"
        ? prisma.company.delete({ where: { id } })
        : entityType === "PERSON"
          ? prisma.person.delete({ where: { id } })
          : prisma.lead.delete({ where: { id } }),
      prisma.note.deleteMany({ where: { tenantId: ctx.tenant.id, entityType, entityId: id } }),
      prisma.activity.deleteMany({ where: { tenantId: ctx.tenant.id, entityType, entityId: id } }),
      prisma.task.updateMany({
        where: { tenantId: ctx.tenant.id, relatedEntityType: entityType, relatedEntityId: id },
        data: { relatedEntityType: null, relatedEntityId: null },
      }),
    ]);
    await deleteStoredFiles(ctx.tenant.id, documentFiles);

    revalidateTenant(tenantSlug);
    return { success: true };
  } catch (err) {
    return actionError(err, "No se pudo eliminar el registro");
  }
}

/* ---------------------------------- Notes --------------------------------- */

export async function createNote(
  tenantSlug: string,
  entityType: string,
  entityId: string,
  content: string
): Promise<Result<{ note: { id: string; content: string; createdAt: string; authorName: string | null } }>> {
  try {
    if (!isEntityType(entityType)) return { error: "Tipo de registro no válido" };
    const ctx = await requireActionContext(tenantSlug, { section: SECTION[entityType], write: true });
    const text = content.trim();
    if (!text) return { error: "La nota está vacía" };
    if (!(await findRecord(ctx, entityType, entityId))) return { error: "Registro no encontrado" };

    const note = await prisma.note.create({
      data: { tenantId: ctx.tenant.id, entityType, entityId, content: text.slice(0, 20000), authorId: ctx.userId },
      include: { author: { select: { name: true, email: true } } },
    });
    await logActivity({
      tenantId: ctx.tenant.id,
      entityType,
      entityId,
      type: "NOTE_ADDED",
      actorId: ctx.userId,
      summary: "añadió una nota",
      data: { noteId: note.id, preview: text.slice(0, 140) },
    });
    revalidateTenant(tenantSlug);
    return {
      success: true,
      note: {
        id: note.id,
        content: note.content,
        createdAt: note.createdAt.toISOString(),
        authorName: note.author?.name || note.author?.email || null,
      },
    };
  } catch (err) {
    return actionError(err, "No se pudo guardar la nota");
  }
}

export async function updateNote(tenantSlug: string, noteId: string, content: string): Promise<Result> {
  try {
    const ctx = await requireActionContext(tenantSlug, { write: true });
    const note = await prisma.note.findFirst({ where: { id: noteId, tenantId: ctx.tenant.id } });
    if (!note) return { error: "Nota no encontrada" };
    if (note.authorId !== ctx.userId && ctx.membership.role !== "OWNER" && ctx.membership.role !== "ADMIN")
      return { error: "Solo el autor puede editar esta nota" };
    const text = content.trim();
    if (!text) return { error: "La nota está vacía" };
    await prisma.note.update({ where: { id: noteId }, data: { content: text.slice(0, 20000) } });
    revalidateTenant(tenantSlug);
    return { success: true };
  } catch (err) {
    return actionError(err, "No se pudo actualizar la nota");
  }
}

export async function deleteNote(tenantSlug: string, noteId: string): Promise<Result> {
  try {
    const ctx = await requireActionContext(tenantSlug, { write: true });
    const note = await prisma.note.findFirst({ where: { id: noteId, tenantId: ctx.tenant.id } });
    if (!note) return { error: "Nota no encontrada" };
    if (note.authorId !== ctx.userId && ctx.membership.role !== "OWNER" && ctx.membership.role !== "ADMIN")
      return { error: "Solo el autor puede borrar esta nota" };
    await prisma.note.delete({ where: { id: noteId } });
    revalidateTenant(tenantSlug);
    return { success: true };
  } catch (err) {
    return actionError(err, "No se pudo borrar la nota");
  }
}

/* --------------------------------- Search --------------------------------- */

export type SearchHit = { type: EntityType; id: string; title: string; subtitle: string | null; logoUrl?: string | null };

export async function globalSearch(tenantSlug: string, query: string, types?: EntityType[]): Promise<SearchHit[]> {
  try {
    const ctx = await requireActionContext(tenantSlug);
    const q = query.trim();
    const scope = ownerScope(ctx);
    const contains = { contains: q, mode: "insensitive" as const };
    // An empty query lists the most recently updated records (useful for pickers).
    const m = ctx.membership;
    const admin = m.role === "OWNER" || m.role === "ADMIN";
    const want = (t: EntityType) => !types || types.includes(t);

    const [companies, people, leads] = await Promise.all([
      want("COMPANY") && (admin || m.canAccessCompanies)
        ? prisma.company.findMany({
            where: {
              tenantId: ctx.tenant.id,
              ...scope,
              OR: [{ name: contains }, { legalName: contains }, { website: contains }, { email: contains }, { taxId: contains }],
            },
            select: { id: true, name: true, website: true, sector: true, logoUrl: true },
            take: 6,
          })
        : [],
      want("PERSON") && (admin || m.canAccessPeople)
        ? prisma.person.findMany({
            where: {
              tenantId: ctx.tenant.id,
              ...scope,
              OR: [{ name: contains }, { lastName: contains }, { email: contains }, { phone: contains }, { jobTitle: contains }],
            },
            select: { id: true, name: true, lastName: true, email: true, jobTitle: true, company: { select: { name: true } } },
            take: 6,
          })
        : [],
      want("LEAD") && (admin || m.canAccessLeads)
        ? prisma.lead.findMany({
            where: { tenantId: ctx.tenant.id, ...scope, OR: [{ name: contains }, { company: { name: contains } }] },
            select: { id: true, name: true, status: true, company: { select: { name: true } } },
            take: 6,
          })
        : [],
    ]);

    return [
      ...companies.map((c) => ({
        type: "COMPANY" as const,
        id: c.id,
        title: c.name,
        subtitle: c.sector || c.website,
        logoUrl: c.logoUrl,
      })),
      ...people.map((p) => ({
        type: "PERSON" as const,
        id: p.id,
        title: personName(p),
        subtitle: [p.jobTitle, p.company?.name].filter(Boolean).join(" · ") || p.email,
      })),
      ...leads.map((l) => ({
        type: "LEAD" as const,
        id: l.id,
        title: l.name,
        subtitle: [stageLabel(l.status), l.company?.name].filter(Boolean).join(" · "),
      })),
    ];
  } catch (err) {
    console.error("globalSearch", err);
    return [];
  }
}
