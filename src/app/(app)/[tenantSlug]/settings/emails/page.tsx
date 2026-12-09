import { Mail } from "lucide-react";
import { requirePageContext } from "@/lib/tenant";
import { SettingsPage } from "@/features/settings/components/settings-page";
import { MailboxSettings } from "@/features/mailbox/components/mailbox-settings";
import { mailboxSummary } from "@/features/mailbox/server/sync";
import { isOAuthConfigured } from "@/features/mailbox/server/oauth";

export const metadata = { title: "Cuentas de email | NotiCRM" };

export default async function EmailSettingsPage({ params, searchParams }: { params: Promise<{ tenantSlug: string }>; searchParams: Promise<{ mailbox?: string }> }) {
  const { tenantSlug } = await params;
  const { mailbox } = await searchParams;
  const ctx = await requirePageContext(tenantSlug);
  const account = await mailboxSummary(ctx.tenant.id, ctx.userId);

  return (
    <SettingsPage icon={<Mail size={16} />} title="Cuentas de email" description="Conecta tu buzón para enviar desde tu dirección y guardar en el CRM los emails con tus contactos." wide>
      <MailboxSettings
        tenantSlug={tenantSlug}
        account={account}
        oauth={{ gmail: isOAuthConfigured("gmail"), microsoft: isOAuthConfigured("microsoft") }}
        flash={mailbox ?? null}
      />
    </SettingsPage>
  );
}
