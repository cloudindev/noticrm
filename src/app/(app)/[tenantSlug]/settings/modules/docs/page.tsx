import { FolderOpen } from "lucide-react";
import { isAdmin, requirePageContext } from "@/lib/tenant";
import { isStripeConfigured } from "@/lib/stripe";
import { SettingsPage } from "@/features/settings/components/settings-page";
import { StorageSettings } from "@/features/storage/components/storage-settings";
import { storageSummary } from "@/features/storage/server";

export const metadata = { title: "Gestor documental | Ajustes | NotiCRM" };

export default async function DocsModuleSettingsPage({ params }: { params: Promise<{ tenantSlug: string }> }) {
  const { tenantSlug } = await params;
  const ctx = await requirePageContext(tenantSlug);
  return (
    <SettingsPage
      icon={<FolderOpen size={16} />}
      title="Gestor documental"
      description="Documentos, contratos y planos en cada empresa y oportunidad. Incluye 1 GB de espacio; amplíalo con un pack mensual cuando lo necesites."
      wide
    >
      <StorageSettings tenantSlug={tenantSlug} storage={await storageSummary(ctx.tenant)} isAdmin={isAdmin(ctx.membership)} paymentsReady={isStripeConfigured()} />
    </SettingsPage>
  );
}
