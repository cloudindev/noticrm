import React from "react";
import Link from "next/link";
import { CreditCard, ExternalLink } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { isAdmin, requirePageContext } from "@/lib/tenant";
import { isStripeConfigured } from "@/lib/stripe";
import { SettingsPage } from "@/features/settings/components/settings-page";
import { PortalButton, UpgradeButton } from "@/features/billing/components/upgrade-button";
import { FeatureList, StatusBadge, StripeNotConfiguredNote } from "@/features/billing/components/subscription-ui";
import { billingState, formatEuros, PLAN, PRICE_TIERS, tierDiscount, tierFor, tierLabel } from "@/features/billing/plans";

export const metadata = { title: "Suscripción | Ajustes | NotiCRM" };

const longDate = (d: Date) => d.toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" });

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
  const seats = await prisma.membership.count({ where: { tenantId: ctx.tenant.id } });
  const state = billingState(ctx.tenant, { seats });
  const { success, canceled } = await searchParams;

  const hasStripeSubscription = Boolean(ctx.tenant.stripeSubscriptionId);
  const canManage = admin && Boolean(ctx.tenant.stripeCustomerId);
  const farFuture = state.renewsAt && state.renewsAt.getFullYear() >= 2090;

  let detail: string;
  switch (state.status) {
    case "trialing":
      detail = `${state.trialDaysLeft === 1 ? "Queda 1 día" : `Quedan ${state.trialDaysLeft} días`} de prueba gratuita · termina el ${longDate(state.trialEndsAt)}`;
      break;
    case "active":
      detail = state.renewsAt && !farFuture ? `Próxima renovación el ${longDate(state.renewsAt)}` : "Suscripción activa";
      break;
    case "past_due":
      detail = "No se pudo cobrar el último pago. Actualiza el método de pago en Stripe.";
      break;
    case "expired":
      detail = `La prueba terminó el ${longDate(state.trialEndsAt)}. El espacio está en modo solo lectura.`;
      break;
  }


  return (
    <SettingsPage
      icon={<CreditCard size={16} />}
      title="Suscripción"
      description={`Un único plan con todo incluido, por usuario y mes + IVA: cuanto más grande es el equipo, menos pagas por cada usuario.`}
    >
      <div className="space-y-3 mb-6 empty:hidden">
        {success && (
          <p className="rounded-lg border border-green-200 bg-green-50 px-3 py-2.5 text-[13px] text-green-800 dark:border-green-900/50 dark:bg-green-950/30 dark:text-green-300">
            ¡Gracias! El pago se ha completado. La suscripción se activará en cuanto Stripe la confirme.
          </p>
        )}
        {canceled && (
          <p className="rounded-lg border border-border/60 bg-muted/30 px-3 py-2.5 text-[13px]">
            Has cancelado el proceso de pago. No se ha realizado ningún cargo.
          </p>
        )}
        {admin && !stripeReady && !state.subscribed && <StripeNotConfiguredNote />}
      </div>

      <section className="rounded-xl border border-border/60">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 p-5">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold">{PLAN.name}</h2>
              <StatusBadge status={state.status} />
            </div>
            <p className="text-[13px] text-muted-foreground mt-1">{detail}</p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            {admin && state.status !== "active" && !hasStripeSubscription && (
              <UpgradeButton
                tenantSlug={tenantSlug}
                disabled={!stripeReady}
                title={!stripeReady ? "Pagos no configurados todavía" : undefined}
                size="sm"
                className="bg-[#2f6bff] text-white hover:bg-[#2f6bff]/90"
              >
                {!stripeReady ? "Pagos no configurados todavía" : "Activar suscripción"}
              </UpgradeButton>
            )}
            {canManage && (
              <PortalButton tenantSlug={tenantSlug} variant="outline" size="sm" disabled={!stripeReady} className="gap-1.5">
                Gestionar en Stripe <ExternalLink size={13} />
              </PortalButton>
            )}
          </div>
        </div>

        <dl className="grid grid-cols-3 border-t border-border/60 text-[13px]">
          <div className="p-4 sm:px-5">
            <dt className="text-xs text-muted-foreground">Usuarios</dt>
            <dd className="mt-0.5 font-semibold tabular-nums">{state.seats}</dd>
          </div>
          <div className="p-4 sm:px-5 border-l border-border/60">
            <dt className="text-xs text-muted-foreground">Precio por usuario</dt>
            <dd className="mt-0.5 font-semibold tabular-nums">
              {formatEuros(state.seatPrice)} <span className="font-normal text-muted-foreground">/mes</span>
            </dd>
          </div>
          <div className="p-4 sm:px-5 border-l border-border/60">
            <dt className="text-xs text-muted-foreground">Total mensual</dt>
            <dd className="mt-0.5 font-semibold tabular-nums">
              {formatEuros(state.monthlyTotal)} <span className="font-normal text-muted-foreground">+ IVA</span>
            </dd>
          </div>
        </dl>
      </section>

      <p className="mt-3 text-xs text-muted-foreground">
        {state.seats} {state.seats === 1 ? "usuario" : "usuarios"} × {formatEuros(state.seatPrice)} = {formatEuros(state.monthlyTotal)} al mes, IVA no incluido.
        Al añadir o quitar miembros, la suscripción se ajusta automáticamente y Stripe prorratea la diferencia.
        {state.status === "trialing" && " Si activas la suscripción ahora, no se cobra nada hasta que termine la prueba."}
      </p>

      <section className="mt-8 rounded-xl border border-border/60 p-5">
        <h2 className="text-sm font-semibold">Precio según el tamaño del equipo</h2>
        <p className="mt-0.5 text-[13px] text-muted-foreground">
          Todos los usuarios pagan el precio del tramo en el que está tu espacio de trabajo.
        </p>
        <ul className="mt-4 divide-y divide-border/60 rounded-lg border border-border/60 text-[13px]">
          {PRICE_TIERS.map((t, i) => {
            const current = tierFor(state.seats) === t;
            return (
              <li key={i} className={`flex items-center justify-between gap-3 px-4 py-2.5 ${current ? "bg-[#2f6bff]/[0.06]" : ""}`}>
                <span className={current ? "font-medium text-foreground" : "text-muted-foreground"}>
                  {tierLabel(i)}
                  {current && <span className="ml-2 rounded-full bg-[#2f6bff]/10 px-2 py-0.5 text-[11px] font-medium text-[#1f5af0] dark:text-[#8eb0ff]">Tu tramo</span>}
                </span>
                <span className="tabular-nums">
                  <span className="font-semibold">{formatEuros(t.price)}</span> <span className="text-muted-foreground">por usuario</span>
                  {tierDiscount(i) > 0 && <span className="ml-2 text-[12px] font-medium text-emerald-700 dark:text-emerald-400">−{tierDiscount(i)}%</span>}
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="mt-4 rounded-xl border border-border/60 p-5">
        <h2 className="text-sm font-semibold">Todo incluido</h2>
        <p className="mt-0.5 text-[13px] text-muted-foreground">Sin límites de registros ni de miembros. Sin planes ni extras.</p>
        <FeatureList className="mt-4" />
      </section>

      <section className="mt-8 text-[13px] text-muted-foreground space-y-2">
        <p>
          Los métodos de pago, las facturas de NotiCRM y la cancelación se gestionan en el portal seguro de Stripe. Si cancelas, tus datos
          se conservan: el espacio pasa a modo solo lectura hasta que vuelvas a activar la suscripción.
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
