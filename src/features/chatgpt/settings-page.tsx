import React from "react";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { isAdmin, requirePageContext } from "@/lib/tenant";
import { SettingsPage } from "@/features/settings/components/settings-page";
import { mcpUrl } from "./oauth";
import { AI_APPS, isAppInstalled, type AiApp } from "./apps";
import { APP_CONTENT } from "./app-content";
import { AiAppSettings, type AiAppConnection } from "./components/ai-app-settings";
import { AiAppLogo } from "./components/app-logo";

async function appOrigin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "www.noticrm.com";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

/** Settings → Módulos → ChatGPT / Claude / Gemini (shared by the three pages). */
export async function AiAppSettingsPage({ app, tenantSlug }: { app: AiApp; tenantSlug: string }) {
  const ctx = await requirePageContext(tenantSlug);
  const admin = isAdmin(ctx.membership);
  const installed = isAppInstalled(ctx.tenant, app);

  // Active connections (a refresh rotates tokens: keep the newest per client + user).
  const rows = installed
    ? await prisma.oAuthToken.findMany({
        where: { tenantId: ctx.tenant.id, app, revokedAt: null, refreshExpiresAt: { gt: new Date() }, ...(admin ? {} : { userId: ctx.userId }) },
        orderBy: { createdAt: "desc" },
        include: { client: { select: { name: true } }, user: { select: { name: true, email: true } } },
        take: 200,
      })
    : [];
  const seen = new Set<string>();
  const connections: AiAppConnection[] = [];
  for (const r of rows) {
    const k = `${r.clientId}:${r.userId}`;
    if (seen.has(k)) continue;
    seen.add(k);
    connections.push({ id: r.id, app: r.client.name, user: r.user.name || r.user.email || "Usuario", mine: r.userId === ctx.userId, lastUsedAt: (r.lastUsedAt ?? r.createdAt).toISOString() });
  }

  return (
    <SettingsPage icon={<AiAppLogo app={app} className="size-4 rounded" />} title={AI_APPS[app].name} description={`${APP_CONTENT[app].tagline}: consulta y actualiza NotiCRM sin cambiar de pestaña.`} wide>
      <AiAppSettings app={app} tenantSlug={tenantSlug} installed={installed} isAdmin={admin} mcpUrl={mcpUrl(await appOrigin(), app)} connections={connections} />
    </SettingsPage>
  );
}
