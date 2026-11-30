import React from "react";
import { isAdmin, requirePageContext } from "@/lib/tenant";
import { SettingsSidebar } from "./components/settings-sidebar";

export default async function SettingsLayoutWrapper({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ tenantSlug: string }>;
}) {
  const { tenantSlug } = await params;
  const ctx = await requirePageContext(tenantSlug);

  return (
    <div className="fixed inset-0 z-50 flex flex-col md:flex-row bg-background h-dvh w-full overflow-hidden animate-in fade-in duration-200">
      <SettingsSidebar tenantSlug={tenantSlug} isAdmin={isAdmin(ctx.membership)} />
      <main className="flex-1 min-h-0 min-w-0 overflow-y-auto bg-background">{children}</main>
    </div>
  );
}
