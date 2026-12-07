"use server";

import { prisma } from "@/lib/prisma";
import { actionError, isAdmin, requireActionContext } from "@/lib/tenant";
import { revalidateTenant } from "@/lib/crm";
import { CHATGPT_MODULE } from "./oauth";

/** Installs/uninstalls the ChatGPT app. Uninstalling disconnects every ChatGPT session of the workspace. */
export async function setChatGptModule(tenantSlug: string, installed: boolean) {
  try {
    const ctx = await requireActionContext(tenantSlug, { adminOnly: true });
    const current = ctx.tenant.modules ?? [];
    const modules = installed ? [...new Set([...current, CHATGPT_MODULE])] : current.filter((m) => m !== CHATGPT_MODULE);
    await prisma.tenant.update({ where: { id: ctx.tenant.id }, data: { modules } });
    if (!installed) await prisma.oAuthToken.updateMany({ where: { tenantId: ctx.tenant.id, revokedAt: null }, data: { revokedAt: new Date() } });
    revalidateTenant(tenantSlug);
    return { success: true as const, installed };
  } catch (err) {
    return actionError(err, installed ? "No se pudo instalar la app" : "No se pudo desinstalar la app");
  }
}

/** Disconnects one ChatGPT connection (all its tokens): your own, or anyone's if you're an admin. */
export async function revokeChatGptConnection(tenantSlug: string, tokenId: string) {
  try {
    const ctx = await requireActionContext(tenantSlug, { write: true, personal: true });
    const t = await prisma.oAuthToken.findFirst({ where: { id: tokenId, tenantId: ctx.tenant.id }, select: { clientId: true, userId: true } });
    if (!t) return { error: "Conexión no encontrada" };
    if (t.userId !== ctx.userId && !isAdmin(ctx.membership)) return { error: "Solo puedes desconectar tus propias conexiones" };
    await prisma.oAuthToken.updateMany({ where: { tenantId: ctx.tenant.id, clientId: t.clientId, userId: t.userId, revokedAt: null }, data: { revokedAt: new Date() } });
    revalidateTenant(tenantSlug);
    return { success: true as const };
  } catch (err) {
    return actionError(err, "No se pudo desconectar");
  }
}
