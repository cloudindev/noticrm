"use server";

import { prisma } from "@/lib/prisma";
import { actionError, requireActionContext } from "@/lib/tenant";
import { revalidateTenant } from "@/lib/crm";
import { CF7_MODULE, ensureCf7Endpoint, newWebFormToken } from "./server";

const fail = (err: unknown, fallback: string) => actionError(err, fallback);

/** Installs/uninstalls the Contact Form 7 module. Uninstalling disables the URL but keeps it (and the leads). */
export async function setCf7Module(tenantSlug: string, installed: boolean) {
  try {
    const ctx = await requireActionContext(tenantSlug, { adminOnly: true });
    const current = ctx.tenant.modules ?? [];
    const modules = installed ? [...new Set([...current, CF7_MODULE])] : current.filter((m) => m !== CF7_MODULE);
    await prisma.tenant.update({ where: { id: ctx.tenant.id }, data: { modules } });
    if (installed) {
      const ep = await ensureCf7Endpoint(ctx.tenant.id);
      if (!ep.enabled) await prisma.webFormEndpoint.update({ where: { id: ep.id }, data: { enabled: true } });
    } else {
      await prisma.webFormEndpoint.updateMany({ where: { tenantId: ctx.tenant.id, provider: CF7_MODULE }, data: { enabled: false } });
    }
    revalidateTenant(tenantSlug);
    return { success: true as const, installed };
  } catch (err) {
    return fail(err, installed ? "No se pudo instalar el módulo" : "No se pudo desinstalar el módulo");
  }
}

/** New secret URL; the old one stops working immediately. */
export async function rotateCf7Token(tenantSlug: string) {
  try {
    const ctx = await requireActionContext(tenantSlug, { adminOnly: true });
    const ep = await ensureCf7Endpoint(ctx.tenant.id);
    await prisma.webFormEndpoint.update({ where: { id: ep.id }, data: { token: newWebFormToken() } });
    revalidateTenant(tenantSlug);
    return { success: true as const };
  } catch (err) {
    return fail(err, "No se pudo regenerar la URL");
  }
}

/** Who owns the contacts/leads created from the website (must be a member of the workspace). */
export async function setCf7Owner(tenantSlug: string, ownerId: string | null) {
  try {
    const ctx = await requireActionContext(tenantSlug, { adminOnly: true });
    if (ownerId) {
      const m = await prisma.membership.findFirst({ where: { tenantId: ctx.tenant.id, userId: ownerId }, select: { id: true } });
      if (!m) return { error: "Ese usuario no pertenece a este espacio de trabajo" };
    }
    const ep = await ensureCf7Endpoint(ctx.tenant.id);
    await prisma.webFormEndpoint.update({ where: { id: ep.id }, data: { ownerId } });
    revalidateTenant(tenantSlug);
    return { success: true as const };
  } catch (err) {
    return fail(err, "No se pudo guardar el responsable");
  }
}
