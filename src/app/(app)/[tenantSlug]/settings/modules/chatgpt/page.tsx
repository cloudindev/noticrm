import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { isAdmin, requirePageContext } from "@/lib/tenant";
import { SettingsPage } from "@/features/settings/components/settings-page";
import { isChatGptInstalled, mcpUrl } from "@/features/chatgpt/oauth";
import { ChatGptSettings, type ChatGptConnection } from "@/features/chatgpt/components/chatgpt-settings";
import { ChatGptLogo } from "@/features/chatgpt/components/chatgpt-logo";

export const metadata = { title: "ChatGPT | Ajustes | NotiCRM" };

async function appOrigin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "www.noticrm.com";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

export default async function ChatGptSettingsPage({ params }: { params: Promise<{ tenantSlug: string }> }) {
  const { tenantSlug } = await params;
  const ctx = await requirePageContext(tenantSlug);
  const admin = isAdmin(ctx.membership);
  const installed = isChatGptInstalled(ctx.tenant);

  // Active connections (a refresh rotates tokens: keep the newest per app + user).
  const rows = installed
    ? await prisma.oAuthToken.findMany({
        where: { tenantId: ctx.tenant.id, revokedAt: null, refreshExpiresAt: { gt: new Date() }, ...(admin ? {} : { userId: ctx.userId }) },
        orderBy: { createdAt: "desc" },
        include: { client: { select: { name: true } }, user: { select: { name: true, email: true } } },
        take: 200,
      })
    : [];
  const seen = new Set<string>();
  const connections: ChatGptConnection[] = [];
  for (const r of rows) {
    const k = `${r.clientId}:${r.userId}`;
    if (seen.has(k)) continue;
    seen.add(k);
    connections.push({
      id: r.id,
      app: r.client.name,
      user: r.user.name || r.user.email || "Usuario",
      mine: r.userId === ctx.userId,
      lastUsedAt: (r.lastUsedAt ?? r.createdAt).toISOString(),
    });
  }

  return (
    <SettingsPage
      icon={<ChatGptLogo className="size-4 rounded" />}
      title="ChatGPT"
      description="Gestiona tus ventas desde ChatGPT: consulta y actualiza NotiCRM sin cambiar de pestaña."
      wide
    >
      <ChatGptSettings tenantSlug={tenantSlug} installed={installed} isAdmin={admin} mcpUrl={mcpUrl(await appOrigin())} connections={connections} />
    </SettingsPage>
  );
}
