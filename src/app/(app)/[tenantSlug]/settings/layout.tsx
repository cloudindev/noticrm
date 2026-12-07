import React from "react";
import { isAdmin, requirePageContext } from "@/lib/tenant";
import { SettingsSidebar } from "./components/settings-sidebar";
import { isCf7Installed } from "@/features/webforms/server";
import { isChatGptInstalled } from "@/features/chatgpt/oauth";
import { isAppInstalled } from "@/features/chatgpt/apps";
import { isGDriveInstalled } from "@/features/gdrive/config";
import { getDocuFirmaRow, isDocuFirmaActive } from "@/features/docufirma/server";

export default async function SettingsLayoutWrapper({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ tenantSlug: string }>;
}) {
  const { tenantSlug } = await params;
  const ctx = await requirePageContext(tenantSlug);
  // Settings only link the modules that are active here; the Marketplace is where you browse and install them.
  const modules = {
    esign: isDocuFirmaActive(await getDocuFirmaRow(ctx.tenant.id)),
    cf7: isCf7Installed(ctx.tenant),
    chatgpt: isChatGptInstalled(ctx.tenant),
    claude: isAppInstalled(ctx.tenant, "claude"),
    gemini: isAppInstalled(ctx.tenant, "gemini"),
    gdrive: isGDriveInstalled(ctx.tenant),
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col md:flex-row bg-background h-dvh w-full overflow-hidden animate-in fade-in duration-200">
      <SettingsSidebar tenantSlug={tenantSlug} isAdmin={isAdmin(ctx.membership)} modules={modules} />
      <main className="flex-1 min-h-0 min-w-0 overflow-y-auto bg-background">{children}</main>
    </div>
  );
}
