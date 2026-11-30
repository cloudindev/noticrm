import React from "react";
import Link from "next/link";
import { CreditCard, ExternalLink } from "lucide-react";
import { isAdmin, requirePageContext } from "@/lib/tenant";
import { isStripeConfigured } from "@/lib/stripe";
import { getUsageStats } from "@/lib/limits";
import { SettingsPage } from "@/features/settings/components/settings-page";
import { PortalButton } from "@/features/billing/components/upgrade-button";
import { StripeNotConfiguredNote, UsageMeters } from "@/features/billing/components/usage-meters";
import { PAID_PLANS, PLAN_NAMES } from "@/features/billing/plans";

export const metadata = { title: "Suscripción | Ajustes | NotiCRM" };

export default async function BillingSettingsPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenantSlug: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { tenantSlug } = await params;
  const ctx = await requirePageContext(tenantSlug);
  const admin = isAdmin(ctx.membership);
  const stripeReady = isStripeConfigured();
  const stats = await getUsageStats(ctx.tenant.id);
  const { success } = await searchParams;

  const plan = PAID_PLANS.find((p) => p.tier === stats.tier);
  const hasSubscription = Boolean(ctx.tenant.stripeSubscriptionId);
  const periodEnd = stats.periodEnd ? new Date(stats.periodEnd).toLocaleDateString("es-ES", { dateStyle: "long" }) : null;

  return (
    <SettingsPage icon={<CreditCard size={16} />} title="Suscripción" description="Tu plan de NotiCRM, el uso del espacio de trabajo y la gestión del pago.">
      <div className="space-y-4 mb-8">
        {success && (
          <p className="rounded-lg border border-green-200 bg-green-50 px-3 py-2.5 text-[13px] text-green-800 dark:border-green-900/50 dark:bg-green-950/30 dark:text-green-300">
            ¡Gracias! El pago se ha completado. El plan se actualizará en cuanto Stripe confirme la suscripción.
          </p>
        )}
        {!stripeReady && <StripeNotConfiguredNote />}
      </div>

      <section className="rounded-xl border border-border/60 p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-6">
          <div>
            <div className="text-xs text-muted-foreground">Plan actual</div>
            <div className="flex items-center gap-2 mt-0.5">
              <h2 className="text-lg font-semibold">{PLAN_NAMES[stats.tier]}</h2>
              {stats.tier === "TRIAL" && (
                <span className="rounded bg-[#2f6bff]/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[#2f6bff]">Prueba</span>
              )}
            </div>
            <p className="text-[13px] text-muted-foreground mt-1">
              {plan ? `${plan.price} € al mes` : "Sin suscripción de pago"}
              {periodEnd && ` · el periodo actual termina el ${periodEnd}`}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href={`/${tenantSlug}/settings/plans`}
              className="inline-flex items-center h-8 rounded-lg border border-border/60 px-3 text-[13px] font-medium hover:bg-muted/50 transition-colors"
            >
              {stats.tier === "TRIAL" ? "Ver planes" : "Cambiar plan"}
            </Link>
            {admin && hasSubscription && (
              <PortalButton tenantSlug={tenantSlug} variant="outline" disabled={!stripeReady} className="gap-1.5">
                Gestionar pago y facturas <ExternalLink size={13} />
              </PortalButton>
            )}
          </div>
        </div>
        <UsageMeters members={stats.members} records={stats.records} />
      </section>

      <section className="mt-8 text-[13px] text-muted-foreground space-y-2">
        <p>
          Los métodos de pago, las facturas de NotiCRM y la cancelación se gestionan en el portal seguro de Stripe
          {hasSubscription ? " (botón «Gestionar pago y facturas»)." : ", disponible cuando contrates un plan."}
        </p>
        {!admin && <p>Solo los administradores del espacio de trabajo pueden gestionar la suscripción.</p>}
        <p>
          ¿Buscas la facturación a tus clientes? Está en el módulo <span className="text-foreground">Facturación</span>, que se activa desde el{" "}
          <Link href={`/${tenantSlug}/marketplace`} className="text-[#2f6bff] hover:underline">
            marketplace
          </Link>
          .
        </p>
      </section>
    </SettingsPage>
  );
}
