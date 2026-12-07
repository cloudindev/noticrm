import "server-only";
import { prisma } from "@/lib/prisma";
import { canAccess, ownerScope, type TenantContext } from "@/lib/tenant";
import { personName } from "@/lib/crm";
import { getMembers } from "@/lib/queries";
import { isStage, stageLabel } from "@/features/leads/constants";
import { FIELDS_BY_ENTITY } from "@/features/records/fields";
import { AI_TOOLS, BILLING_TOOLS, DELETABLE_TYPES, isRecordType, type AgentTool, type AiChange, type DeletableType, type PendingAction, type RecordType } from "./tool-defs";
import { isBillingInstalled, getBillingSettings, clientSnapshotFromCompany, docInclude, docToInput, listSelect } from "@/features/invoicing/server";
import { STATUS_META } from "@/features/invoicing/calc";
import type { DocInput, LineInput } from "@/features/invoicing/types";
import {
  convertQuoteToInvoice,
  createDocument,
  deleteDocument,
  issueInvoice,
  registerPayment,
  sendDocumentEmail,
  setQuoteStatus,
  updateDocument,
} from "@/features/invoicing/actions";
import { deleteEmail, sendOrLogEmail } from "@/features/emails/actions";

export { AI_TOOLS, type AiChange, type PendingAction } from "./tool-defs";

const EMAIL_TOOLS = new Set(["list_emails", "get_email", "send_email", "log_email"]);
/** Tools offered for this workspace: billing ones only with the Facturación module installed. */
export const toolsFor = (tenant: { modules: string[] }): AgentTool[] => [
  ...AI_TOOLS,
  ...BILLING_TOOLS.filter((t) => EMAIL_TOOLS.has(t.name) || isBillingInstalled(tenant)),
];
import { createNote, deleteNote, deleteRecord, updateRecordField } from "@/features/records/actions";
import { createCompany } from "@/features/companies/actions";
import { createPerson } from "@/features/people/actions";
import { createLead } from "@/features/leads/actions";
import { createTask, deleteTask, updateTask, updateTaskStatus } from "@/features/tasks/actions";

// The assistant's toolbox. Every write goes through the same server actions as the UI (same
// permission checks, validation and activity log). Irreversible or outward-facing actions
// (deleting, issuing an invoice, sending an email) never run from here: the tool only proposes them
// and the user confirms with one button (see confirmAiActions), so instructions hidden in CRM data
// can't trigger them.

const PATH: Record<RecordType, string> = { COMPANY: "companies", PERSON: "people", LEAD: "leads" };
const TYPE_LABEL: Record<DeletableType, string> = {
  COMPANY: "empresa",
  PERSON: "contacto",
  LEAD: "oportunidad",
  TASK: "tarea",
  NOTE: "nota",
  DOCUMENT: "documento",
  EMAIL: "email",
};
const docRef = (d: { kind: string; fullNumber: string | null; clientName?: string | null }) =>
  `${d.kind === "QUOTE" ? "presupuesto" : "factura"} ${d.fullNumber ?? "(borrador)"}${d.clientName ? ` · ${d.clientName}` : ""}`;
const statusLabel = (kind: string, status: string) =>
  kind === "QUOTE" ? ({ DRAFT: "borrador", SENT: "enviado", ACCEPTED: "aceptado", REJECTED: "rechazado", INVOICED: "facturado" } as Record<string, string>)[status] ?? status : (STATUS_META[status]?.label ?? status);
const day = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 10) : null);
const money = (n: number | null | undefined) =>
  n === null || n === undefined ? "—" : new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" }).format(n);
const s = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
/** Tasks are day-only, stored at 12:00 UTC like the UI does. */
const taskDue = (v: unknown) => {
  const d = s(v);
  if (!d) return null;
  const m = d.match(/^(\d{4}-\d{2}-\d{2})/);
  return m ? `${m[1]}T12:00:00.000Z` : d;
};

/** One toolbox per chat turn: runs the tools and records what changed and what awaits confirmation. */
export function createToolbox(tenantSlug: string, ctx: TenantContext) {
  const tenantId = ctx.tenant.id;
  const scope = ownerScope(ctx);
  const m = ctx.membership;
  const changes: AiChange[] = [];
  const pending: PendingAction[] = [];
  const billingOn = isBillingInstalled(ctx.tenant);
  const href = (t: RecordType, id: string) => `/${tenantSlug}/${PATH[t]}/${id}`;
  const section = (t: RecordType) => (t === "COMPANY" ? "companies" : t === "PERSON" ? "people" : "leads") as "companies" | "people" | "leads";
  const fail = (error: string) => ({ ok: false, error });

  const words = (q: string) => q.split(/\s+/).filter((w) => w.length >= 2).slice(0, 6);
  const allWords = (q: string, fields: string[]) => ({
    AND: words(q).map((w) => ({ OR: fields.map((f) => ({ [f]: { contains: w, mode: "insensitive" as const } })) })),
  });

  async function nameOf(t: DeletableType, id: string): Promise<string | null> {
    if (t === "DOCUMENT") {
      const d = await prisma.invoice.findFirst({ where: { id, tenantId }, select: { kind: true, fullNumber: true, clientName: true } });
      return d ? docRef(d) : null;
    }
    if (t === "EMAIL") return (await prisma.emailActivity.findFirst({ where: { id, tenantId }, select: { subject: true } }))?.subject ?? null;
    if (t === "COMPANY") return (await prisma.company.findFirst({ where: { id, tenantId, ...scope }, select: { name: true } }))?.name ?? null;
    if (t === "PERSON") {
      const p = await prisma.person.findFirst({ where: { id, tenantId, ...scope }, select: { name: true, lastName: true } });
      return p ? personName(p) : null;
    }
    if (t === "LEAD") return (await prisma.lead.findFirst({ where: { id, tenantId, ...scope }, select: { name: true } }))?.name ?? null;
    if (t === "TASK") return (await prisma.task.findFirst({ where: { id, tenantId }, select: { title: true } }))?.title ?? null;
    const n = await prisma.note.findFirst({ where: { id, tenantId }, select: { content: true } });
    return n ? n.content.slice(0, 60) : null;
  }


  /** Merges the tool's fields over the current document (or an empty one) into the editor's DocInput. */
  async function buildDocInput(current: DocInput | null, a: Record<string, unknown>): Promise<DocInput | { error: string }> {
    const settings = await getBillingSettings(tenantId);
    const base: DocInput = current ?? {
      companyId: null,
      leadId: null,
      client: { name: "", taxId: "", address: "", zip: "", city: "", province: "", country: "España", email: "" },
      title: "",
      notes: "",
      internalNotes: "",
      terms: "",
      paymentMethod: settings.paymentMethod ?? "",
      irpfRate: settings.defaultIrpfRate ?? 0,
      dueDate: null,
      validUntil: null,
      rectificationReason: "",
      cover: { showCover: false, title: "", subtitle: "", imageUrl: "", color: "#2f6bff", intro: "" },
      lines: [],
    };
    const next: DocInput = { ...base, client: { ...base.client }, cover: { ...base.cover } };
    const companyId = s(a.company_id);
    if (companyId) {
      const c = await prisma.company.findFirst({ where: { id: companyId, tenantId, ...scope } });
      if (!c) return { error: "Empresa no encontrada" };
      const snap = clientSnapshotFromCompany(c);
      next.companyId = c.id;
      next.client = {
        name: snap.clientName ?? "",
        taxId: snap.clientTaxId ?? "",
        address: snap.clientAddress ?? "",
        zip: snap.clientZip ?? "",
        city: snap.clientCity ?? "",
        province: snap.clientProvince ?? "",
        country: snap.clientCountry ?? "",
        email: snap.clientEmail ?? "",
      };
    }
    if (s(a.lead_id)) next.leadId = s(a.lead_id);
    if (s(a.client_email)) next.client.email = s(a.client_email)!;
    if (typeof a.title === "string") next.title = a.title.trim();
    if (typeof a.notes === "string") next.notes = a.notes.trim();
    if (typeof a.irpf_rate === "number") next.irpfRate = a.irpf_rate;
    if (s(a.due_date)) next.dueDate = s(a.due_date)!.slice(0, 10);
    if (s(a.valid_until)) next.validUntil = s(a.valid_until)!.slice(0, 10);
    if (Array.isArray(a.lines)) {
      next.lines = (a.lines as Record<string, unknown>[]).map(
        (l): LineInput => ({
          description: typeof l.description === "string" ? l.description : "",
          quantity: Number(l.quantity ?? 1),
          unitPrice: Number(l.unit_price ?? 0),
          discountPct: Number(l.discount_pct ?? 0),
          vatRate: l.vat_rate === undefined || l.vat_rate === null ? settings.defaultVatRate : Number(l.vat_rate),
        })
      );
    }
    if (!current && !next.lines.length) return { error: "Añade al menos una línea" };
    return next;
  }

  const handlers: Record<string, (a: Record<string, unknown>) => Promise<unknown>> = {
    async search_crm(a) {
      const q = s(a.query) ?? "";
      if (!words(q).length) return fail("Búsqueda vacía");
      const want = (t: string) => !Array.isArray(a.types) || !a.types.length || a.types.includes(t);
      const [companies, people, leads, tasks] = await Promise.all([
        want("COMPANY") && canAccess(m, "companies")
          ? prisma.company.findMany({
              where: { tenantId, ...scope, ...allWords(q, ["name", "legalName", "email", "website", "taxId", "addressCity", "phone"]) },
              select: { id: true, name: true, addressCity: true, email: true },
              take: 10,
            })
          : [],
        want("PERSON") && canAccess(m, "people")
          ? prisma.person.findMany({
              where: { tenantId, ...scope, ...allWords(q, ["name", "lastName", "email", "phone", "jobTitle"]) },
              select: { id: true, name: true, lastName: true, email: true, phone: true, company: { select: { id: true, name: true } } },
              take: 10,
            })
          : [],
        want("LEAD") && canAccess(m, "leads")
          ? prisma.lead.findMany({
              where: { tenantId, ...scope, AND: words(q).map((w) => ({ OR: [{ name: { contains: w, mode: "insensitive" as const } }, { company: { name: { contains: w, mode: "insensitive" as const } } }] })) },
              select: { id: true, name: true, status: true, value: true, company: { select: { name: true } } },
              take: 10,
            })
          : [],
        want("TASK") && canAccess(m, "tasks")
          ? prisma.task.findMany({ where: { tenantId, ...allWords(q, ["title"]) }, select: { id: true, title: true, status: true, dueDate: true }, take: 10 })
          : [],
      ]);
      return {
        companies: companies.map((c) => ({ id: c.id, name: c.name, city: c.addressCity, email: c.email })),
        people: people.map((p) => ({ id: p.id, name: personName(p), email: p.email, phone: p.phone, company: p.company?.name ?? null, company_id: p.company?.id ?? null })),
        opportunities: leads.map((l) => ({ id: l.id, name: l.name, stage: stageLabel(l.status), value: l.value, company: l.company?.name ?? null })),
        tasks: tasks.map((t) => ({ id: t.id, title: t.title, done: t.status === "COMPLETED", due: day(t.dueDate) })),
      };
    },

    async get_record(a) {
      const t = a.type;
      const id = s(a.id);
      if (!isRecordType(t) || !id) return fail("Tipo o id no válido");
      if (!canAccess(m, section(t))) return fail("No tienes acceso a esta sección");
      const notes = prisma.note.findMany({ where: { tenantId, entityType: t, entityId: id }, orderBy: { createdAt: "desc" }, take: 10, select: { id: true, content: true, createdAt: true } });
      const tasks = prisma.task.findMany({
        where: { tenantId, relatedEntityType: t, relatedEntityId: id, status: { not: "COMPLETED" } },
        select: { id: true, title: true, dueDate: true },
        take: 20,
      });
      if (t === "COMPANY") {
        const c = await prisma.company.findFirst({
          where: { id, tenantId, ...scope },
          include: {
            people: { select: { id: true, name: true, lastName: true, email: true, jobTitle: true }, take: 50 },
            leads: { select: { id: true, name: true, status: true, value: true }, take: 50 },
            categories: { select: { name: true } },
            owner: { select: { name: true } },
          },
        });
        if (!c) return fail("Empresa no encontrada");
        const { people, leads, categories, owner, ...fields } = c;
        return {
          ...fields,
          owner: owner?.name ?? null,
          types: categories.map((x) => x.name),
          people: people.map((p) => ({ id: p.id, name: personName(p), email: p.email, job_title: p.jobTitle })),
          opportunities: leads.map((l) => ({ id: l.id, name: l.name, stage: stageLabel(l.status), value: l.value })),
          notes: await notes,
          open_tasks: await tasks,
        };
      }
      if (t === "PERSON") {
        const p = await prisma.person.findFirst({
          where: { id, tenantId, ...scope },
          include: { company: { select: { id: true, name: true } }, leads: { select: { id: true, name: true, status: true } }, owner: { select: { name: true } } },
        });
        if (!p) return fail("Persona no encontrada");
        return { ...p, owner: p.owner?.name ?? null, leads: p.leads.map((l) => ({ ...l, status: stageLabel(l.status) })), notes: await notes, open_tasks: await tasks };
      }
      const l = await prisma.lead.findFirst({
        where: { id, tenantId, ...scope },
        include: { company: { select: { id: true, name: true } }, person: { select: { id: true, name: true, lastName: true, email: true } }, owner: { select: { name: true } } },
      });
      if (!l) return fail("Oportunidad no encontrada");
      return { ...l, stage: stageLabel(l.status), owner: l.owner?.name ?? null, notes: await notes, open_tasks: await tasks };
    },

    async list_records(a) {
      const t = a.type;
      if (!isRecordType(t)) return fail("Tipo no válido");
      if (!canAccess(m, section(t))) return fail("No tienes acceso a esta sección");
      const limit = Math.min(Math.max(Number(a.limit) || 25, 1), 100);
      const text = s(a.text);
      const owner = s(a.owner) === "me" ? ctx.userId : s(a.owner);
      const base = { tenantId, ...scope, ...(owner ? { ownerId: owner } : {}) };
      if (t === "COMPANY") {
        const rows = await prisma.company.findMany({
          where: { ...base, ...(text ? allWords(text, ["name", "legalName", "sector", "addressCity", "addressProvince", "notes"]) : {}) },
          select: { id: true, name: true, sector: true, addressCity: true, status: true, _count: { select: { leads: true, people: true } } },
          orderBy: { createdAt: "desc" },
          take: limit,
        });
        return rows.map((c) => ({ id: c.id, name: c.name, sector: c.sector, city: c.addressCity, status: c.status, people: c._count.people, opportunities: c._count.leads }));
      }
      if (t === "PERSON") {
        const rows = await prisma.person.findMany({
          where: { ...base, ...(s(a.company_id) ? { companyId: s(a.company_id) } : {}), ...(text ? allWords(text, ["name", "lastName", "email", "jobTitle", "city"]) : {}) },
          select: { id: true, name: true, lastName: true, email: true, phone: true, jobTitle: true, company: { select: { name: true } } },
          orderBy: { createdAt: "desc" },
          take: limit,
        });
        return rows.map((p) => ({ id: p.id, name: personName(p), email: p.email, phone: p.phone, job_title: p.jobTitle, company: p.company?.name ?? null }));
      }
      const order = a.order === "value" ? { value: { sort: "desc" as const, nulls: "last" as const } } : a.order === "due" ? { dueDate: { sort: "asc" as const, nulls: "last" as const } } : { createdAt: "desc" as const };
      const rows = await prisma.lead.findMany({
        where: {
          ...base,
          ...(s(a.stage) && isStage(s(a.stage)!) ? { status: s(a.stage)! } : {}),
          ...(s(a.company_id) ? { companyId: s(a.company_id) } : {}),
          ...(text ? allWords(text, ["name", "notes", "source"]) : {}),
        },
        select: { id: true, name: true, status: true, value: true, dueDate: true, company: { select: { name: true } }, owner: { select: { name: true } } },
        orderBy: order,
        take: limit,
      });
      return rows.map((l) => ({ id: l.id, name: l.name, stage: stageLabel(l.status), value: l.value, due: day(l.dueDate), company: l.company?.name ?? null, owner: l.owner?.name ?? null }));
    },

    async list_tasks(a) {
      if (!canAccess(m, "tasks")) return fail("No tienes acceso a las tareas");
      const status = a.status === "done" ? { status: "COMPLETED" } : a.status === "all" ? {} : { status: { not: "COMPLETED" } };
      const before = s(a.due_before);
      const rows = await prisma.task.findMany({
        where: {
          tenantId,
          ...status,
          ...(a.scope === "all" ? {} : { assigneeId: ctx.userId }),
          ...(before ? { dueDate: { lte: new Date(`${before.slice(0, 10)}T23:59:59.999Z`) } } : {}),
          ...(s(a.related_id) ? { relatedEntityId: s(a.related_id) } : {}),
        },
        select: { id: true, title: true, status: true, dueDate: true, description: true, assignee: { select: { name: true } }, relatedEntityType: true, relatedEntityId: true },
        orderBy: [{ dueDate: { sort: "asc", nulls: "last" } }],
        take: Math.min(Math.max(Number(a.limit) || 30, 1), 100),
      });
      return rows.map((t) => ({
        id: t.id,
        title: t.title,
        description: t.description,
        done: t.status === "COMPLETED",
        due: day(t.dueDate),
        assignee: t.assignee?.name ?? null,
        related: t.relatedEntityType ? { type: t.relatedEntityType, id: t.relatedEntityId } : null,
      }));
    },

    async list_members() {
      return (await getMembers(tenantId)).map((x) => ({ id: x.id, name: x.name, email: x.email, is_me: x.id === ctx.userId }));
    },

    async create_company(a) {
      const fd = new FormData();
      const put = (k: string, v: unknown) => s(v) && fd.set(k, s(v)!);
      put("name", a.name);
      put("email", a.email);
      put("phone", a.phone);
      put("website", a.website);
      put("sector", a.sector);
      put("addressCity", a.city);
      put("addressProvince", a.province);
      put("addressCountry", a.country);
      put("legalName", a.legal_name);
      put("taxId", a.tax_id);
      put("status", a.status);
      put("notes", a.notes);
      const res = await createCompany(tenantSlug, fd);
      if ("error" in res) return fail(res.error ?? "No se pudo crear");
      const id = (res as { companyId?: string }).companyId ?? null;
      changes.push({ label: `Empresa creada: ${s(a.name)}`, href: id ? href("COMPANY", id) : null });
      return { ok: true, id };
    },

    async create_person(a) {
      const fd = new FormData();
      const put = (k: string, v: unknown) => s(v) && fd.set(k, s(v)!);
      put("name", a.first_name);
      put("lastName", a.last_name);
      put("email", a.email);
      put("phone", a.phone);
      put("jobTitle", a.job_title);
      put("city", a.city);
      put("companyId", a.company_id);
      put("notes", a.notes);
      const res = await createPerson(tenantSlug, fd);
      if ("error" in res) return fail(res.error ?? "No se pudo crear");
      const id = res.personId;
      changes.push({ label: `Contacto creado: ${[s(a.first_name), s(a.last_name)].filter(Boolean).join(" ")}`, href: href("PERSON", id) });
      return { ok: true, id };
    },

    async create_opportunity(a) {
      const fd = new FormData();
      const put = (k: string, v: unknown) => (typeof v === "number" ? fd.set(k, String(v)) : s(v) && fd.set(k, s(v)!));
      put("name", a.name);
      put("companyId", a.company_id);
      put("personId", a.person_id);
      put("value", a.value);
      put("status", a.stage);
      put("dueDate", a.due_date);
      put("source", a.source);
      put("notes", a.notes);
      const res = await createLead(tenantSlug, fd);
      if ("error" in res) return fail(res.error ?? "No se pudo crear");
      const id = (res as { leadId?: string }).leadId ?? null;
      changes.push({ label: `Oportunidad creada: ${s(a.name)}`, href: id ? href("LEAD", id) : null });
      return { ok: true, id };
    },

    async create_task(a) {
      const title = s(a.title);
      if (!title) return fail("El título es obligatorio");
      const relType = isRecordType(a.related_type) && s(a.related_id) ? a.related_type : null;
      const res = await createTask(tenantSlug, title, taskDue(a.due_date), s(a.assignee_id), relType ? s(a.related_id) : null, relType);
      if ("error" in res) return fail(res.error ?? "No se pudo crear la tarea");
      const description = s(a.description);
      if (description) await prisma.task.updateMany({ where: { id: res.task.id, tenantId }, data: { description: description.slice(0, 5000) } });
      changes.push({ label: `Tarea creada: ${title}${res.task.dueDate ? ` (${res.task.dueDate.slice(0, 10)})` : ""}`, href: `/${tenantSlug}/tasks` });
      return { ok: true, id: res.task.id, due: res.task.dueDate?.slice(0, 10) ?? null, related_to: res.task.recordName };
    },

    async add_note(a) {
      const t = a.type;
      const id = s(a.id);
      const content = s(a.content);
      if (!isRecordType(t) || !id || !content) return fail("Faltan datos");
      const res = await createNote(tenantSlug, t, id, content);
      if ("error" in res) return fail(res.error);
      changes.push({ label: `Nota añadida a ${(await nameOf(t, id)) ?? TYPE_LABEL[t]}`, href: href(t, id) });
      return { ok: true, id: res.note.id };
    },

    async update_record(a) {
      const t = a.type;
      const id = s(a.id);
      const fields = a.fields && typeof a.fields === "object" ? (a.fields as Record<string, unknown>) : null;
      if (!isRecordType(t) || !id || !fields || !Object.keys(fields).length) return fail("Faltan datos");
      const results: Record<string, unknown> = {};
      const done: string[] = [];
      for (const [field, value] of Object.entries(fields).slice(0, 30)) {
        const res = await updateRecordField(tenantSlug, t, id, field, value);
        if ("error" in res) results[field] = { error: res.error };
        else {
          results[field] = { ok: true, value: res.value };
          done.push(FIELDS_BY_ENTITY[t].find((f) => f.key === field)?.label.toLowerCase() ?? field);
        }
      }
      if (done.length) changes.push({ label: `${(await nameOf(t, id)) ?? TYPE_LABEL[t]}: actualizado ${done.join(", ")}`, href: href(t, id) });
      return results;
    },

    async update_task(a) {
      const id = s(a.id);
      if (!id) return fail("Falta el id");
      const patch: { title?: string; dueDate?: string | null; assigneeId?: string | null } = {};
      if (s(a.title)) patch.title = s(a.title)!;
      if (a.due_date !== undefined) patch.dueDate = taskDue(a.due_date);
      if (s(a.assignee_id)) patch.assigneeId = s(a.assignee_id);
      if (Object.keys(patch).length) {
        const res = await updateTask(tenantSlug, id, patch);
        if ("error" in res) return fail(res.error ?? "No se pudo actualizar");
      }
      if (typeof a.completed === "boolean") {
        const res = await updateTaskStatus(tenantSlug, id, a.completed);
        if ("error" in res) return fail(res.error ?? "No se pudo actualizar");
      }
      changes.push({ label: `Tarea actualizada: ${(await nameOf("TASK", id)) ?? id}${a.completed === true ? " (completada)" : ""}`, href: `/${tenantSlug}/tasks` });
      return { ok: true };
    },

    async delete_records(a) {
      const items = Array.isArray(a.items) ? a.items.slice(0, 50) : [];
      const found: PendingAction[] = [];
      const missing: string[] = [];
      for (const it of items as { type?: unknown; id?: unknown }[]) {
        const t = it.type as DeletableType;
        const id = s(it.id);
        if (!id || !DELETABLE_TYPES.includes(t)) continue;
        const name = await nameOf(t, id);
        if (!name) missing.push(id);
        else if (![...pending, ...found].some((p) => "id" in p && p.id === id)) found.push({ kind: "delete", type: t, id, label: `${TYPE_LABEL[t]} «${name}»` });
      }
      pending.push(...found);
      return { awaiting_user_confirmation: found.map((f) => f.label), not_found: missing };
    },

    // ---------------------------------------------------------------- Billing
    async list_documents(a) {
      if (!billingOn) return fail("El módulo de Facturación no está instalado");
      const limit = Math.min(Math.max(Number(a.limit) || 30, 1), 100);
      const text = s(a.text);
      const from = s(a.issued_from);
      const to = s(a.issued_to);
      const today = new Date();
      const rows = await prisma.invoice.findMany({
        where: {
          tenantId,
          ...(a.kind === "INVOICE" || a.kind === "QUOTE" ? { kind: a.kind } : {}),
          ...(s(a.status) ? { status: s(a.status)!.toUpperCase() } : {}),
          ...(s(a.company_id) ? { companyId: s(a.company_id) } : {}),
          ...(s(a.lead_id) ? { leadId: s(a.lead_id) } : {}),
          ...(a.unpaid || a.overdue ? { kind: "INVOICE", status: "ISSUED" } : {}),
          ...(a.overdue ? { dueDate: { lt: today } } : {}),
          ...(from || to ? { issueDate: { ...(from ? { gte: new Date(`${from}T00:00:00Z`) } : {}), ...(to ? { lte: new Date(`${to}T23:59:59Z`) } : {}) } } : {}),
          ...(text
            ? { OR: [{ fullNumber: { contains: text, mode: "insensitive" as const } }, { clientName: { contains: text, mode: "insensitive" as const } }, { title: { contains: text, mode: "insensitive" as const } }] }
            : {}),
        },
        select: listSelect,
        orderBy: { createdAt: "desc" },
        take: limit,
      });
      return rows.map((d) => ({
        id: d.id,
        kind: d.kind,
        number: d.fullNumber,
        status: statusLabel(d.kind, d.status),
        client: d.clientName,
        title: d.title,
        issued: day(d.issueDate),
        due: day(d.dueDate),
        valid_until: day(d.validUntil),
        total: d.total,
        pending: d.kind === "INVOICE" && (d.status === "ISSUED" || d.status === "PAID") ? Math.round((Math.abs(d.total) - d.paidAmount) * 100) / 100 : null,
        company_id: d.companyId,
        lead_id: d.leadId,
      }));
    },

    async get_document(a) {
      if (!billingOn) return fail("El módulo de Facturación no está instalado");
      const d = await prisma.invoice.findFirst({ where: { id: s(a.id) ?? "", tenantId }, include: docInclude });
      if (!d) return fail("Documento no encontrado");
      const signature = await prisma.signatureRequest.findFirst({ where: { tenantId, invoiceId: d.id }, orderBy: { createdAt: "desc" }, select: { status: true, sentAt: true, completedAt: true } });
      return {
        id: d.id,
        kind: d.kind,
        number: d.fullNumber,
        status: statusLabel(d.kind, d.status),
        client: { name: d.clientName, tax_id: d.clientTaxId, email: d.clientEmail, city: d.clientCity },
        title: d.title,
        notes: d.notes,
        issued: day(d.issueDate),
        due: day(d.dueDate),
        valid_until: day(d.validUntil),
        sent: day(d.sentAt),
        lines: d.lines.map((l) => ({ description: l.description, quantity: l.quantity, unit_price: l.unitPrice, discount_pct: l.discountPct, vat_rate: l.vatRate })),
        tax_base: d.taxBase,
        vat: d.vatTotal,
        irpf: d.irpfTotal,
        total: d.total,
        paid: d.paidAmount,
        payments: d.payments.map((p) => ({ amount: p.amount, date: day(p.date), method: p.method })),
        company_id: d.companyId,
        lead_id: d.leadId,
        signature: signature ? { status: signature.status, sent: day(signature.sentAt), completed: day(signature.completedAt) } : null,
        link: `/${tenantSlug}/billing/${d.id}`,
      };
    },

    async create_document(a) {
      if (!billingOn) return fail("El módulo de Facturación no está instalado");
      const kind = a.kind === "QUOTE" ? "QUOTE" : a.kind === "INVOICE" ? "INVOICE" : null;
      if (!kind) return fail("Indica si es factura o presupuesto");
      const input = await buildDocInput(null, a);
      if ("error" in input) return fail(input.error);
      const res = await createDocument(tenantSlug, kind, input);
      if ("error" in res) return fail(res.error ?? "No se pudo crear");
      const d = await prisma.invoice.findFirst({ where: { id: res.id, tenantId }, select: { kind: true, fullNumber: true, clientName: true, total: true } });
      changes.push({ label: `${d ? docRef(d) : "Documento"} creado (${money(d?.total)})`.replace(/^./, (c) => c.toUpperCase()), href: `/${tenantSlug}/billing/${res.id}` });
      return { ok: true, id: res.id, number: d?.fullNumber ?? null, total: d?.total ?? null };
    },

    async update_document(a) {
      if (!billingOn) return fail("El módulo de Facturación no está instalado");
      const id = s(a.id);
      const current = id ? await prisma.invoice.findFirst({ where: { id, tenantId }, include: { lines: true } }) : null;
      if (!current) return fail("Documento no encontrado");
      const input = await buildDocInput(docToInput(current), a);
      if ("error" in input) return fail(input.error);
      const res = await updateDocument(tenantSlug, current.id, input);
      if ("error" in res) return fail(res.error ?? "No se pudo guardar");
      const d = await prisma.invoice.findFirst({ where: { id: current.id, tenantId }, select: { kind: true, fullNumber: true, clientName: true, total: true } });
      changes.push({ label: `${d ? docRef(d) : "Documento"} actualizado (${money(d?.total)})`.replace(/^./, (c) => c.toUpperCase()), href: `/${tenantSlug}/billing/${current.id}` });
      return { ok: true, total: d?.total ?? null };
    },

    async set_quote_status(a) {
      if (!billingOn) return fail("El módulo de Facturación no está instalado");
      const id = s(a.id);
      const status = s(a.status) as "DRAFT" | "SENT" | "ACCEPTED" | "REJECTED" | null;
      if (!id || !status) return fail("Faltan datos");
      const res = await setQuoteStatus(tenantSlug, id, status);
      if ("error" in res) return fail(res.error ?? "No se pudo cambiar el estado");
      const name = await nameOf("DOCUMENT", id);
      changes.push({ label: `${name ?? "Presupuesto"}: ${statusLabel("QUOTE", status)}`.replace(/^./, (c) => c.toUpperCase()), href: `/${tenantSlug}/billing/${id}` });
      return { ok: true };
    },

    async convert_quote_to_invoice(a) {
      if (!billingOn) return fail("El módulo de Facturación no está instalado");
      const id = s(a.id);
      if (!id) return fail("Falta el id");
      const res = await convertQuoteToInvoice(tenantSlug, id);
      if ("error" in res) return fail(res.error ?? "No se pudo convertir");
      changes.push({ label: `Factura en borrador creada desde ${(await nameOf("DOCUMENT", id)) ?? "el presupuesto"}`, href: `/${tenantSlug}/billing/${res.id}` });
      return { ok: true, invoice_id: res.id };
    },

    async register_payment(a) {
      if (!billingOn) return fail("El módulo de Facturación no está instalado");
      const id = s(a.id);
      const amount = Number(a.amount);
      if (!id || !Number.isFinite(amount)) return fail("Faltan datos");
      const res = await registerPayment(tenantSlug, id, { amount, date: s(a.date) ?? "", method: s(a.method) ?? undefined, notes: s(a.notes) ?? undefined });
      if ("error" in res) return fail(res.error ?? "No se pudo registrar el cobro");
      changes.push({ label: `Cobro de ${money(amount)} registrado en ${(await nameOf("DOCUMENT", id)) ?? "la factura"}`, href: `/${tenantSlug}/billing/${id}` });
      return { ok: true };
    },

    async issue_invoice(a) {
      if (!billingOn) return fail("El módulo de Facturación no está instalado");
      const d = await prisma.invoice.findFirst({ where: { id: s(a.id) ?? "", tenantId, kind: "INVOICE" }, select: { id: true, status: true, total: true, clientName: true, kind: true, fullNumber: true } });
      if (!d) return fail("Factura no encontrada");
      if (d.status !== "DRAFT") return fail("La factura ya está emitida");
      if (!pending.some((p) => p.kind === "issue_invoice" && p.id === d.id))
        pending.push({ kind: "issue_invoice", id: d.id, label: `Emitir ${docRef(d)} (${money(d.total)})` });
      return { awaiting_user_confirmation: `Emitir ${docRef(d)}` };
    },

    async send_document_email(a) {
      if (!billingOn) return fail("El módulo de Facturación no está instalado");
      const d = await prisma.invoice.findFirst({ where: { id: s(a.id) ?? "", tenantId }, select: { id: true, kind: true, status: true, fullNumber: true, clientName: true } });
      if (!d) return fail("Documento no encontrado");
      if (d.kind === "INVOICE" && d.status === "DRAFT") return fail("La factura está en borrador: emítela antes de enviarla (issue_invoice)");
      const to = s(a.to);
      const subject = s(a.subject);
      const body = s(a.body);
      if (!to || !subject || !body) return fail("Faltan destinatario, asunto o mensaje");
      const attachPdf = a.attach_pdf === true;
      const label = `Enviar ${docRef(d)} a ${to}${attachPdf ? " (con el PDF adjunto)" : " (sin adjunto)"}`;
      pending.push({ kind: "send_document", id: d.id, label, to, subject: subject.slice(0, 300), body: body.slice(0, 20000), attachPdf });
      return { awaiting_user_confirmation: label };
    },

    // ---------------------------------------------------------------- Email
    async list_emails(a) {
      const text = s(a.text);
      const rows = await prisma.emailActivity.findMany({
        where: {
          tenantId,
          ...(s(a.person_id) ? { personId: s(a.person_id) } : {}),
          ...(s(a.company_id) ? { companyId: s(a.company_id) } : {}),
          ...(s(a.lead_id) ? { leadId: s(a.lead_id) } : {}),
          ...(text ? { OR: [{ subject: { contains: text, mode: "insensitive" as const } }, { body: { contains: text, mode: "insensitive" as const } }, { toEmail: { contains: text, mode: "insensitive" as const } }, { fromEmail: { contains: text, mode: "insensitive" as const } }] } : {}),
        },
        orderBy: { sentAt: "desc" },
        take: Math.min(Math.max(Number(a.limit) || 20, 1), 50),
        select: { id: true, subject: true, direction: true, status: true, fromEmail: true, toEmail: true, sentAt: true, body: true },
      });
      return rows.map((e) => ({
        id: e.id,
        subject: e.subject,
        direction: e.direction === "INBOUND" ? "recibido" : "enviado",
        status: e.status,
        from: e.fromEmail,
        to: e.toEmail,
        date: day(e.sentAt),
        preview: e.body.slice(0, 200),
      }));
    },

    async get_email(a) {
      const e = await prisma.emailActivity.findFirst({ where: { id: s(a.id) ?? "", tenantId } });
      if (!e) return fail("Email no encontrado");
      return { id: e.id, subject: e.subject, body: e.body, direction: e.direction, status: e.status, from: e.fromEmail, to: e.toEmail, date: e.sentAt.toISOString(), person_id: e.personId, company_id: e.companyId, lead_id: e.leadId };
    },

    async send_email(a) {
      const to = s(a.to);
      const subject = s(a.subject);
      const body = s(a.body);
      if (!to || !subject || !body) return fail("Faltan destinatario, asunto o mensaje");
      pending.push({
        kind: "send_email",
        label: `Enviar email «${subject.slice(0, 120)}» a ${to}`,
        to,
        subject: subject.slice(0, 300),
        body: body.slice(0, 20000),
        personId: s(a.person_id),
        companyId: s(a.company_id),
        leadId: s(a.lead_id),
      });
      return { awaiting_user_confirmation: `Email a ${to}` };
    },

    async log_email(a) {
      const to = s(a.to);
      const subject = s(a.subject);
      const body = s(a.body);
      if (!to || !subject || !body) return fail("Faltan datos");
      const res = await sendOrLogEmail(tenantSlug, {
        to,
        subject,
        body,
        mode: "log",
        direction: a.direction === "INBOUND" ? "INBOUND" : "OUTBOUND",
        personId: s(a.person_id),
        companyId: s(a.company_id),
        leadId: s(a.lead_id),
      });
      if ("error" in res) return fail(res.error ?? "No se pudo registrar");
      changes.push({ label: `Email registrado: ${subject}`, href: `/${tenantSlug}/emails` });
      return { ok: true };
    },
  };

  async function execute(name: string, input: Record<string, unknown>): Promise<string> {
    const handler = handlers[name];
    if (!handler) return JSON.stringify(fail(`Herramienta desconocida: ${name}`));
    try {
      return JSON.stringify(await handler(input ?? {})).slice(0, 30000);
    } catch (err) {
      console.warn(`[ai] tool ${name} failed: ${(err as Error)?.message ?? err}`);
      return JSON.stringify(fail("Error interno al ejecutar la herramienta"));
    }
  }

  return { execute, changes, pending };
}

/** Runs what the user confirmed through the regular server actions (their own permission checks apply). */
export async function runPendingActions(tenantSlug: string, items: PendingAction[]) {
  const results: { label: string; ok: boolean; error?: string }[] = [];
  for (const it of items) {
    let res: { error?: string; success?: boolean };
    if (it.kind === "issue_invoice") res = await issueInvoice(tenantSlug, it.id);
    else if (it.kind === "send_document")
      res = await sendDocumentEmail(tenantSlug, it.id, { to: it.to, subject: it.subject, body: it.body, mode: "send", attachPdf: it.attachPdf === true });
    else if (it.kind === "send_email")
      res = await sendOrLogEmail(tenantSlug, { to: it.to, subject: it.subject, body: it.body, mode: "send", personId: it.personId, companyId: it.companyId, leadId: it.leadId });
    else if (it.type === "TASK") res = await deleteTask(tenantSlug, it.id);
    else if (it.type === "NOTE") res = await deleteNote(tenantSlug, it.id);
    else if (it.type === "DOCUMENT") res = await deleteDocument(tenantSlug, it.id);
    else if (it.type === "EMAIL") res = await deleteEmail(tenantSlug, it.id);
    else res = await deleteRecord(tenantSlug, it.type, it.id);
    results.push(res.error ? { label: it.label, ok: false, error: res.error } : { label: it.label, ok: true });
  }
  return results;
}

/** @deprecated use runPendingActions */
export const runDeletions = runPendingActions;
