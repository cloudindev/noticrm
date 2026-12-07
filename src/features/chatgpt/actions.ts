"use server";

import { prisma } from "@/lib/prisma";
import { actionError, isAdmin, requireActionContext } from "@/lib/tenant";
import { revalidateTenant } from "@/lib/crm";
import { AI_APPS, isAiApp, type AiApp } from "./apps";

/** Installs/uninstalls an AI app (ChatGPT, Claude, Gemini). Uninstalling disconnects all its sessions here. */
export async function setAiAppModule(tenantSlug: string, app: AiApp, installed: boolean) {
  try {
    if (!isAiApp(app)) return { error: "App no válida" };
    const ctx = await requireActionContext(tenantSlug, { adminOnly: true });
    const mod = AI_APPS[app].module;
    const current = ctx.tenant.modules ?? [];
    const modules = installed ? [...new Set([...current, mod])] : current.filter((m) => m !== mod);
    await prisma.tenant.update({ where: { id: ctx.tenant.id }, data: { modules } });
    if (!installed) await prisma.oAuthToken.updateMany({ where: { tenantId: ctx.tenant.id, app, revokedAt: null }, data: { revokedAt: new Date() } });
    revalidateTenant(tenantSlug);
    return { success: true as const, installed };
  } catch (err) {
    return actionError(err, installed ? "No se pudo instalar la app" : "No se pudo desinstalar la app");
  }
}

/** Kept for existing callers. */
export async function setChatGptModule(tenantSlug: string, installed: boolean) {
  return setAiAppModule(tenantSlug, "chatgpt", installed);
}

/** Disconnects one connection (all its tokens): your own, or anyone's if you're an admin. */
export async function revokeAiAppConnection(tenantSlug: string, tokenId: string) {
  try {
    const ctx = await requireActionContext(tenantSlug, { write: true, personal: true });
    const t = await prisma.oAuthToken.findFirst({ where: { id: tokenId, tenantId: ctx.tenant.id }, select: { clientId: true, userId: true, app: true } });
    if (!t) return { error: "Conexión no encontrada" };
    if (t.userId !== ctx.userId && !isAdmin(ctx.membership)) return { error: "Solo puedes desconectar tus propias conexiones" };
    await prisma.oAuthToken.updateMany({
      where: { tenantId: ctx.tenant.id, clientId: t.clientId, userId: t.userId, app: t.app, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    revalidateTenant(tenantSlug);
    return { success: true as const };
  } catch (err) {
    return actionError(err, "No se pudo desconectar");
  }
}
