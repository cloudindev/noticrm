import "server-only";
import { prisma } from "@/lib/prisma";
import { canAccess, ownerScope, type TenantContext } from "@/lib/tenant";
import { personName } from "@/lib/crm";
import { getMembers } from "@/lib/queries";
import { isStage, stageLabel } from "@/features/leads/constants";
import { FIELDS_BY_ENTITY } from "@/features/records/fields";
import { isRecordType, type AiChange, type PendingDeletion, type RecordType } from "./tool-defs";

export { AI_TOOLS, type AiChange, type PendingDeletion } from "./tool-defs";
import { createNote, deleteNote, deleteRecord, updateRecordField } from "@/features/records/actions";
import { createCompany } from "@/features/companies/actions";
import { createPerson } from "@/features/people/actions";
import { createLead } from "@/features/leads/actions";
import { createTask, deleteTask, updateTask, updateTaskStatus } from "@/features/tasks/actions";

// The assistant's toolbox. Every write goes through the same server actions as the UI (same
// permission checks, validation and activity log). Deletions never run from here: the tool only
// proposes them and the user confirms with a button (see confirmAiActions), so instructions hidden
// in CRM data can't delete anything.

const PATH: Record<RecordType, string> = { COMPANY: "companies", PERSON: "people", LEAD: "leads" };
const TYPE_LABEL: Record<PendingDeletion["type"], string> = { COMPANY: "empresa", PERSON: "contacto", LEAD: "oportunidad", TASK: "tarea", NOTE: "nota" };
const day = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 10) : null);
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
  const pending: PendingDeletion[] = [];
  const href = (t: RecordType, id: string) => `/${tenantSlug}/${PATH[t]}/${id}`;
  const section = (t: RecordType) => (t === "COMPANY" ? "companies" : t === "PERSON" ? "people" : "leads") as "companies" | "people" | "leads";
  const fail = (error: string) => ({ ok: false, error });

  const words = (q: string) => q.split(/\s+/).filter((w) => w.length >= 2).slice(0, 6);
  const allWords = (q: string, fields: string[]) => ({
    AND: words(q).map((w) => ({ OR: fields.map((f) => ({ [f]: { contains: w, mode: "insensitive" as const } })) })),
  });

  async function nameOf(t: PendingDeletion["type"], id: string): Promise<string | null> {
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
      const found: PendingDeletion[] = [];
      const missing: string[] = [];
      for (const it of items as { type?: unknown; id?: unknown }[]) {
        const t = it.type as PendingDeletion["type"];
        const id = s(it.id);
        if (!id || !["COMPANY", "PERSON", "LEAD", "TASK", "NOTE"].includes(t)) continue;
        const name = await nameOf(t, id);
        if (!name) missing.push(id);
        else if (![...pending, ...found].some((p) => p.id === id)) found.push({ type: t, id, label: `${TYPE_LABEL[t]} «${name}»` });
      }
      pending.push(...found);
      return { awaiting_user_confirmation: found.map((f) => f.label), not_found: missing };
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

/** Runs confirmed deletions through the regular server actions (their own permission checks apply). */
export async function runDeletions(tenantSlug: string, items: PendingDeletion[]) {
  const results: { label: string; ok: boolean; error?: string }[] = [];
  for (const it of items) {
    const res =
      it.type === "TASK" ? await deleteTask(tenantSlug, it.id) : it.type === "NOTE" ? await deleteNote(tenantSlug, it.id) : await deleteRecord(tenantSlug, it.type, it.id);
    results.push("error" in res ? { label: it.label, ok: false, error: res.error } : { label: it.label, ok: true });
  }
  return results;
}
