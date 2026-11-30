import React from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { PLAN, STATUS_LABEL, type BillingStatus } from "../plans";

const STATUS_STYLE: Record<BillingStatus, string> = {
  trialing: "bg-[#2f6bff]/10 text-[#2f6bff]",
  active: "bg-green-500/10 text-green-700 dark:text-green-400",
  past_due: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
  expired: "bg-red-500/10 text-red-700 dark:text-red-400",
};

export function StatusBadge({ status }: { status: BillingStatus }) {
  return (
    <span className={cn("rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide", STATUS_STYLE[status])}>
      {STATUS_LABEL[status]}
    </span>
  );
}

export function FeatureList({ className }: { className?: string }) {
  return (
    <ul className={cn("grid gap-1.5 sm:grid-cols-2 text-[13px]", className)}>
      {PLAN.features.map((f) => (
        <li key={f} className="flex gap-2">
          <Check size={14} className="mt-0.5 shrink-0 text-[#2f6bff]" /> {f}
        </li>
      ))}
    </ul>
  );
}

export function StripeNotConfiguredNote() {
  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-[13px] text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300">
      <span className="font-medium">Pagos no configurados todavía.</span> Este entorno no tiene Stripe conectado, así que aún no es posible
      activar la suscripción.
    </div>
  );
}
