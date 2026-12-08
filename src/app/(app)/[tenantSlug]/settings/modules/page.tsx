import React from "react";
import Link from "next/link";
import { ArrowRight, Blocks, FolderOpen, PenLine, Receipt, Webhook } from "lucide-react";
import { isAdmin, requirePageContext } from "@/lib/tenant";
import { isDocuFirmaConfigured } from "@/lib/docufirma/config";
import { SettingsPage } from "@/features/settings/components/settings-page";
import { isBillingInstalled } from "@/features/invoicing/server";
import { getDocuFirmaRow, isDocuFirmaActive } from "@/features/docufirma/server";
import { DF } from "@/features/docufirma/messages";
import { isCf7Installed } from "@/features/webforms/server";
import { isChatGptInstalled } from "@/features/chatgpt/oauth";
import { ChatGptLogo } from "@/features/chatgpt/components/chatgpt-logo";
import { AiAppLogo } from "@/features/chatgpt/components/app-logo";
import { AI_APPS, isAppInstalled } from "@/features/chatgpt/apps";
import { GoogleDriveLogo } from "@/components/brand-logos";
import { isGDriveInstalled } from "@/features/gdrive/config";

export const metadata = { title: "Módulos | Ajustes | NotiCRM" };

export default async function ModulesSettingsPage({ params }: { params: Promise<{ tenantSlug: string }> }) {
  const { tenantSlug } = await params;
  const ctx = await requirePageContext(tenantSlug);
  if (!isAdmin(ctx.membership)) {
    return (
      <SettingsPage icon={<Blocks size={16} />} title="Módulos">
        <p className="text-[13px] text-muted-foreground">{DF.adminOnly}</p>
      </SettingsPage>
    );
  }
  const configured = isDocuFirmaConfigured();
  const esignOn = isDocuFirmaActive(await getDocuFirmaRow(ctx.tenant.id));
  const billingOn = isBillingInstalled(ctx.tenant);

  const all = [
    {
      icon: <FolderOpen size={18} className="text-amber-500" />,
      title: "Gestor documental",
      description: "Documentos en empresas y oportunidades. 1 GB incluido, ampliable.",
      status: "Incluido",
      on: true,
      href: `/${tenantSlug}/settings/modules/docs`,
    },
    {
      icon: <Receipt size={18} className="text-[#2f6bff]" />,
      title: "Facturación",
      description: "Facturas, presupuestos y cobros.",
      status: billingOn ? "Instalado" : "No instalado",
      on: billingOn,
      href: billingOn ? `/${tenantSlug}/billing/settings` : `/${tenantSlug}/marketplace`,
    },
    {
      icon: <PenLine size={18} className="text-cyan-600" />,
      title: `${DF.moduleName} · ${DF.provider}`,
      description: DF.tagline,
      status: !configured ? DF.notConfigured : esignOn ? "Activo" : "Inactivo",
      on: esignOn,
      href: `/${tenantSlug}/settings/modules/docufirma`,
    },
    {
      icon: <Webhook size={18} className="text-[#E8572A]" />,
      title: "Formularios CF7 WordPress",
      description: "Los formularios de Contact Form 7 de tu web crean oportunidades con origen «Web».",
      status: isCf7Installed(ctx.tenant) ? "Instalado" : "No instalado",
      on: isCf7Installed(ctx.tenant),
      href: `/${tenantSlug}/settings/modules/cf7`,
    },
    {
      icon: <ChatGptLogo className="size-[18px] rounded" />,
      title: "ChatGPT",
      description: "Consulta y actualiza NotiCRM desde ChatGPT.",
      status: isChatGptInstalled(ctx.tenant) ? "Instalado" : "No instalado",
      on: isChatGptInstalled(ctx.tenant),
      href: `/${tenantSlug}/settings/modules/chatgpt`,
    },
    ...(["claude", "gemini"] as const).map((app) => ({
      icon: <AiAppLogo app={app} className="size-[18px] rounded" />,
      title: AI_APPS[app].name,
      description: `Consulta y actualiza NotiCRM desde ${AI_APPS[app].name}.`,
      status: isAppInstalled(ctx.tenant, app) ? "Instalado" : "No instalado",
      on: isAppInstalled(ctx.tenant, app),
      href: `/${tenantSlug}/settings/modules/${app}`,
    })),
    {
      icon: <GoogleDriveLogo className="size-[18px]" />,
      title: "Google Drive",
      description: "Archivos y carpetas de Drive en empresas y oportunidades.",
      status: isGDriveInstalled(ctx.tenant) ? "Instalado" : "No instalado",
      on: isGDriveInstalled(ctx.tenant),
      href: `/${tenantSlug}/settings/modules/gdrive`,
    },
  ];
  // Only what's active here; browsing and installing happens in the Marketplace.
  const rows = all.filter((r) => r.on);

  return (
    <SettingsPage icon={<Blocks size={16} />} title="Módulos instalados" description="Módulos activos en este espacio de trabajo. Descubre e instala más desde el Marketplace.">
      {rows.length === 0 && (
        <div className="rounded-xl border border-dashed border-border/60 p-6 text-center text-[13px] text-muted-foreground">
          No hay ningún módulo instalado.{" "}
          <Link href={`/${tenantSlug}/marketplace`} className="font-medium text-[#2f6bff] hover:underline">
            Ir al Marketplace
          </Link>
        </div>
      )}
      <div className={rows.length ? "divide-y divide-border/50 rounded-xl border border-border/60" : "hidden"}>
        {rows.map((r) => (
          <Link key={r.title} href={r.href} className="flex items-center gap-4 px-4 py-3.5 transition-colors hover:bg-muted/30">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border/60 bg-background">{r.icon}</span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-semibold">{r.title}</span>
              <span className="block truncate text-[12px] text-muted-foreground">{r.description}</span>
            </span>
            <span
              className={
                r.on
                  ? "rounded bg-emerald-100 px-1.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400"
                  : "rounded bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground"
              }
            >
              {r.status}
            </span>
            <ArrowRight size={14} className="text-muted-foreground" />
          </Link>
        ))}
      </div>
      {rows.length > 0 && (
        <Link href={`/${tenantSlug}/marketplace`} className="mt-4 inline-flex items-center gap-1 text-[13px] font-medium text-[#2f6bff] hover:underline">
          Descubrir más módulos en el Marketplace <ArrowRight size={13} />
        </Link>
      )}
    </SettingsPage>
  );
}
