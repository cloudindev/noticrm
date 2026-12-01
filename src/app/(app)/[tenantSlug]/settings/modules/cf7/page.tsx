import { headers } from "next/headers";
import { Webhook } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { isAdmin, requirePageContext } from "@/lib/tenant";
import { SettingsPage } from "@/features/settings/components/settings-page";
import { cf7EndpointUrl, getCf7Endpoint, isCf7Installed } from "@/features/webforms/server";
import { Cf7Settings } from "@/features/webforms/components/cf7-settings";

export const metadata = { title: "Formularios CF7 | Ajustes | NotiCRM" };

/** The app's public origin as the browser sees it (www.noticrm.com in production, localhost in dev). */
async function appOrigin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "www.noticrm.com";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

export default async function Cf7SettingsPage({ params }: { params: Promise<{ tenantSlug: string }> }) {
  const { tenantSlug } = await params;
  const ctx = await requirePageContext(tenantSlug);
  const frame = (children: React.ReactNode) => (
    <SettingsPage
      icon={<Webhook size={16} />}
      title="Formularios CF7 WordPress"
      description="Los formularios de Contact Form 7 de tu web crean oportunidades con origen «Web» directamente en NotiCRM."
    >
      {children}
    </SettingsPage>
  );
  if (!isAdmin(ctx.membership)) return frame(<p className="text-[13px] text-muted-foreground">Solo los administradores pueden configurar este módulo.</p>);

  const installed = isCf7Installed(ctx.tenant);
  const [endpoint, memberships, origin] = await Promise.all([
    installed ? getCf7Endpoint(ctx.tenant.id) : null,
    prisma.membership.findMany({
      where: { tenantId: ctx.tenant.id, role: { not: "READ_ONLY" } },
      select: { user: { select: { id: true, name: true, email: true } } },
      orderBy: { createdAt: "asc" },
    }),
    appOrigin(),
  ]);

  return frame(
    <Cf7Settings
      tenantSlug={tenantSlug}
      view={{
        installed: installed && !!endpoint,
        url: endpoint ? cf7EndpointUrl(endpoint.token, origin) : null,
        ownerId: endpoint?.ownerId ?? null,
        receivedCount: endpoint?.receivedCount ?? 0,
        lastReceivedAt: endpoint?.lastReceivedAt?.toISOString() ?? null,
        members: memberships.map((m) => ({ id: m.user.id, name: m.user.name || m.user.email || "Usuario" })),
      }}
    />,
  );
}
