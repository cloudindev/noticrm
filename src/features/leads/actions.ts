"use server";

import { prisma } from "@/lib/prisma";
import { actionError, requireActionContext, ownerScope } from "@/lib/tenant";
import { assertEntityInTenant, clean, logActivity, revalidateTenant } from "@/lib/crm";
import { deleteRecord, updateRecordField } from "@/features/records/actions";
import { LEAD_SOURCES, isStage, stageProbability } from "./constants";
import { savePendingContact } from "./pending-contact-server";

export async function createLead(tenantSlug: string, formData: FormData) {
  try {
    const ctx = await requireActionContext(tenantSlug, { section: "leads", operation: "create" });

    const f = (k: string) => clean(formData.get(k));
    const name = f("name");
    if (!name) return { error: "El nombre es obligatorio" };
    const companyId = f("companyId");
    const personId = f("personId");
    if (companyId) await assertEntityInTenant(ctx.tenant.id, "COMPANY", companyId, ownerScope(ctx));
    if (personId) await assertEntityInTenant(ctx.tenant.id, "PERSON", personId, ownerScope(ctx));

    const rawValue = f("value");
    const value = rawValue ? Number(rawValue.replace(",", ".")) : null;
    if (value !== null && (!Number.isFinite(value) || value < 0)) return { error: "Valor no válido" };
    const dueDateStr = f("dueDate");
    const dueDate = dueDateStr ? new Date(dueDateStr) : null;
    if (dueDate && Number.isNaN(dueDate.getTime())) return { error: "Fecha no válida" };
    const status = f("status") && isStage(f("status")!) ? f("status")! : "PROSPECTING";
    const source = f("source") && LEAD_SOURCES.includes(f("source")!) ? f("source") : null;

    const lead = await prisma.lead.create({
      data: {
        tenantId: ctx.tenant.id,
        ownerId: ctx.userId,
        name,
        companyId,
        personId,
        status,
        source,
        value,
        probability: stageProbability(status),
        notes: f("notes"),
        dueDate,
      },
    });

    await logActivity({
      tenantId: ctx.tenant.id,
      entityType: "LEAD",
      entityId: lead.id,
      type: "CREATED",
      actorId: ctx.userId,
      summary: "creó la oportunidad",
    });
    if (companyId) {
      await logActivity({
        tenantId: ctx.tenant.id,
        entityType: "COMPANY",
        entityId: companyId,
        type: "LINKED",
        actorId: ctx.userId,
        summary: `abrió la oportunidad ${name}`,
        data: { leadId: lead.id },
      });
    }
    revalidateTenant(tenantSlug);
    return { success: true, leadId: lead.id };
  } catch (err) {
    return actionError(err, "No se pudo crear la oportunidad");
  }
}

export async function updateLeadStage(tenantSlug: string, leadId: string, newStage: string) {
  const res = await updateRecordField(tenantSlug, "LEAD", leadId, "status", newStage);
  return "error" in res ? { error: res.error } : { success: true };
}

/** Saves the web form submitter of an opportunity as a contact before it is won. */
export async function savePendingContactNow(tenantSlug: string, leadId: string) {
  try {
    const ctx = await requireActionContext(tenantSlug, { section: "leads", operation: "create" });
    await assertEntityInTenant(ctx.tenant.id, "LEAD", leadId, ownerScope(ctx));
    const res = await savePendingContact(ctx.tenant.id, leadId, ctx.userId);
    if (!res) return { error: "Esta oportunidad no tiene un contacto pendiente" };
    revalidateTenant(tenantSlug);
    return { success: true, ...res };
  } catch (err) {
    return actionError(err, "No se pudo guardar el contacto");
  }
}

export async function deleteLead(tenantSlug: string, leadId: string) {
  return deleteRecord(tenantSlug, "LEAD", leadId);
}

/** Kept for completeness: returns the open pipeline for the workspace. */
export async function getPipelineSummary(tenantSlug: string) {
  const ctx = await requireActionContext(tenantSlug, { section: "leads" });
  const rows = await prisma.lead.groupBy({
    by: ["status"],
    where: { tenantId: ctx.tenant.id, ...ownerScope(ctx) },
    _count: { _all: true },
    _sum: { value: true },
  });
  return rows.map((r) => ({ status: r.status, count: r._count._all, value: r._sum.value ?? 0 }));
}
