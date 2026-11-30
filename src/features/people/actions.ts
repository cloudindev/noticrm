"use server";

import { prisma } from "@/lib/prisma";
import { checkRecordLimit } from "@/lib/limits";
import { actionError, ownerScope, requireActionContext } from "@/lib/tenant";
import { EMAIL_RE, assertEntityInTenant, clean, logActivity, personName, revalidateTenant } from "@/lib/crm";
import { deleteRecord } from "@/features/records/actions";

function readPerson(formData: FormData) {
  const f = (k: string) => clean(formData.get(k));
  return {
    name: f("name"),
    lastName: f("lastName"),
    email: f("email")?.toLowerCase() ?? null,
    phone: f("phone"),
    jobTitle: f("jobTitle"),
    companyId: f("companyId"),
    linkedinUrl: f("linkedinUrl"),
    city: f("city"),
    notes: f("notes"),
  };
}

export async function createPerson(tenantSlug: string, formData: FormData) {
  try {
    const ctx = await requireActionContext(tenantSlug, { section: "people", operation: "create" });
    try {
      await checkRecordLimit(ctx.tenant.id);
    } catch (err) {
      return { error: (err as Error).message };
    }
    const data = readPerson(formData);
    if (!data.name) return { error: "El nombre es obligatorio" };
    if (data.email && !EMAIL_RE.test(data.email)) return { error: "Email no válido" };
    if (data.companyId) await assertEntityInTenant(ctx.tenant.id, "COMPANY", data.companyId);

    const person = await prisma.person.create({
      data: { ...data, name: data.name, tenantId: ctx.tenant.id, ownerId: ctx.userId },
    });
    await logActivity({
      tenantId: ctx.tenant.id,
      entityType: "PERSON",
      entityId: person.id,
      type: "CREATED",
      actorId: ctx.userId,
      summary: "creó el contacto",
    });
    if (data.companyId) {
      await logActivity({
        tenantId: ctx.tenant.id,
        entityType: "COMPANY",
        entityId: data.companyId,
        type: "LINKED",
        actorId: ctx.userId,
        summary: `añadió a ${personName(person)} como contacto`,
        data: { personId: person.id },
      });
    }
    revalidateTenant(tenantSlug);
    return { success: true, personId: person.id };
  } catch (err) {
    return actionError(err, "No se pudo crear el contacto");
  }
}

export async function updatePerson(tenantSlug: string, personId: string, formData: FormData) {
  try {
    const ctx = await requireActionContext(tenantSlug, { section: "people", operation: "edit" });
    const existing = await prisma.person.findFirst({ where: { id: personId, tenantId: ctx.tenant.id, ...ownerScope(ctx) } });
    if (!existing) return { error: "Contacto no encontrado" };
    const data = readPerson(formData);
    if (!data.name) return { error: "El nombre es obligatorio" };
    if (data.email && !EMAIL_RE.test(data.email)) return { error: "Email no válido" };
    if (data.companyId) await assertEntityInTenant(ctx.tenant.id, "COMPANY", data.companyId);

    await prisma.person.update({ where: { id: personId }, data: { ...data, name: data.name } });
    await logActivity({
      tenantId: ctx.tenant.id,
      entityType: "PERSON",
      entityId: personId,
      type: "UPDATED",
      actorId: ctx.userId,
      summary: "actualizó los datos del contacto",
    });
    revalidateTenant(tenantSlug);
    return { success: true };
  } catch (err) {
    return actionError(err, "No se pudo actualizar el contacto");
  }
}

export async function deletePerson(tenantSlug: string, personId: string) {
  return deleteRecord(tenantSlug, "PERSON", personId);
}
