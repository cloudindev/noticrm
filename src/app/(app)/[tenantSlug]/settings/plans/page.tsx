import React from "react";
import Link from "next/link";
import { Blocks, Check } from "lucide-react";
import { isAdmin, requirePageContext } from "@/lib/tenant";
import { isStripeConfigured } from "@/lib/stripe";
import { getUsageStats, PLAN_LIMITS } from "@/lib/limits";
import { cn } from "@/lib/utils";
import { SettingsPage } from "@/features/settings/components/settings-page";
import { UpgradeButton } from "@/features/billing/components/upgrade-button";
import { StripeNotConfiguredNote, UsageMeters } from "@/features/billing/components/usage-meters";
import { isUnlimited, PAID_PLANS, PLAN_NAMES } from "@/features/billing/plans";

export const metadata = { title: "Planes | Ajustes | NotiCRM" };

const limit = (kind: "members" | "records", n: number, singular: string, plural: string) =>
  isUnlimited(kind, n) ? `${plural} ilimitados` : `${n.toLocaleString("es-ES")} ${n === 1 ? singular : plural}`;

const INCLUDED = ["Empresas, personas y oportunidades", "Pipeline, tareas y notas", "Emails e historial de actividad", "Informes", "Importación y exportación CSV"];

export default async function PlansSettingsPage({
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
  const { canceled } = await searchParams;

  return (
    <SettingsPage icon={<Blocks size={16} />} title="Planes" description="Elige el plan que mejor encaja con tu equipo. Precios por espacio de trabajo y mes, IVA no incluido." wide>
      <div className="space-y-4 mb-8">
        {canceled && (
          <p className="rounded-lg border border-border/60 bg-muted/30 px-3 py-2.5 text-[13px]">Has cancelado el proceso de pago. No se ha realizado ningún cargo.</p>
        )}
        {!stripeReady && <StripeNotConfiguredNote />}
        {stripeReady && !admin && (
          <p className="rounded-lg border border-border/60 bg-muted/30 px-3 py-2.5 text-[13px] text-muted-foreground">
            Solo los administradores pueden cambiar el plan.
          </p>
        )}
      </div>

      <div className="rounded-xl border border-border/60 p-5 mb-10">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
          <div>
            <div className="text-xs text-muted-foreground">Plan actual</div>
            <div className="text-base font-semibold">{PLAN_NAMES[stats.tier]}</div>
          </div>
          <Link href={`/${tenantSlug}/settings/billing`} className="text-[13px] text-[#2f6bff] hover:underline">
            Ver suscripción →
          </Link>
        </div>
        <UsageMeters members={stats.members} records={stats.records} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {PAID_PLANS.map((p) => {
          const current = stats.tier === p.tier;
          const l = PLAN_LIMITS[p.tier];
          return (
            <div
              key={p.tier}
              className={cn(
                "rounded-xl border p-5 flex flex-col",
                current ? "border-[#2f6bff] ring-1 ring-[#2f6bff]/30" : "border-border/60"
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold">{p.name}</h2>
                {current ? (
                  <span className="rounded bg-[#2f6bff]/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[#2f6bff]">Actual</span>
                ) : p.popular ? (
                  <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold uppercase text-muted-foreground">Popular</span>
                ) : null}
              </div>
              <p className="text-xs text-muted-foreground mt-1 min-h-[32px]">{p.tagline}</p>
              <div className="mt-3">
                <span className="text-2xl font-semibold tabular-nums">{p.price} €</span>
                <span className="text-[13px] text-muted-foreground">/mes</span>
              </div>
              <ul className="mt-4 space-y-1.5 text-[13px] flex-1">
                <li className="flex gap-2">
                  <Check size={14} className="mt-0.5 shrink-0 text-muted-foreground" /> {limit("members", l.members, "usuario", "usuarios")}
                </li>
                <li className="flex gap-2">
                  <Check size={14} className="mt-0.5 shrink-0 text-muted-foreground" /> {limit("records", l.records, "registro", "registros")}
                </li>
              </ul>
              <UpgradeButton
                tenantSlug={tenantSlug}
                productId={p.productId}
                disabled={current || !stripeReady || !admin}
                variant={current ? "secondary" : "outline"}
                size="sm"
                className="mt-5 w-full"
                title={!stripeReady ? "Pagos no configurados" : !admin ? "Solo administradores" : undefined}
              >
                {current ? "Plan actual" : "Seleccionar"}
              </UpgradeButton>
            </div>
          );
        })}
      </div>

      <div className="mt-8 rounded-xl border border-border/60 p-5">
        <h2 className="text-sm font-semibold">Incluido en todos los planes</h2>
        <ul className="mt-3 grid gap-1.5 sm:grid-cols-2 text-[13px] text-muted-foreground">
          {INCLUDED.map((f) => (
            <li key={f} className="flex gap-2">
              <Check size={14} className="mt-0.5 shrink-0" /> {f}
            </li>
          ))}
        </ul>
        <p className="mt-4 text-xs text-muted-foreground">
          La prueba gratuita permite hasta {PLAN_LIMITS.TRIAL.members} usuarios y {PLAN_LIMITS.TRIAL.records.toLocaleString("es-ES")} registros.
        </p>
      </div>
    </SettingsPage>
  );
}
