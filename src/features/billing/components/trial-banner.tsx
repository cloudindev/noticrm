import React from "react";
import Link from "next/link";
import { AlertTriangle, Clock } from "lucide-react";
import type { BillingState } from "../plans";

/** App-wide strip above the page content: subtle during the trial, prominent once it has expired. */
export function TrialBanner({ state, tenantSlug, admin }: { state: BillingState; tenantSlug: string; admin: boolean }) {
  const href = `/${tenantSlug}/settings/billing`;

  if (state.status === "trialing") {
    const days = state.trialDaysLeft;
    return (
      <div className="flex h-8 shrink-0 items-center justify-center gap-2 border-b border-border/60 bg-muted/40 px-3 text-[12px] text-muted-foreground">
        <Clock size={13} className="shrink-0" />
        <span className="truncate">
          {days === 1 ? "Te queda 1 día de prueba" : `Te quedan ${days} días de prueba`}
        </span>
        {/* Only admins can subscribe: members just see the countdown. */}
        {admin && (
          <>
            <span aria-hidden>·</span>
            <Link href={href} className="shrink-0 font-medium text-[#2f6bff] hover:underline">
              Activar suscripción
            </Link>
          </>
        )}
      </div>
    );
  }

  if (state.status === "expired" || state.status === "past_due") {
    const expired = state.status === "expired";
    return (
      <div
        role="alert"
        className="flex min-h-9 shrink-0 flex-wrap items-center justify-center gap-x-3 gap-y-1 border-b border-amber-300 bg-amber-50 px-3 py-1.5 text-[13px] text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200"
      >
        <span className="flex items-center gap-2">
          <AlertTriangle size={14} className="shrink-0" />
          {expired
            ? "Tu periodo de prueba ha terminado. El espacio está en modo solo lectura."
            : "No hemos podido cobrar la suscripción. Actualiza el método de pago para evitar interrupciones."}
        </span>
        {admin ? (
          <Link
            href={href}
            className="inline-flex h-6 items-center rounded-md bg-amber-900 px-2.5 text-[12px] font-medium text-amber-50 hover:bg-amber-800 dark:bg-amber-200 dark:text-amber-950 dark:hover:bg-amber-100"
          >
            {expired ? "Activar suscripción" : "Revisar pago"}
          </Link>
        ) : (
          <span className="text-[12px] opacity-80">Pide a un administrador que active la suscripción.</span>
        )}
      </div>
    );
  }

  return null;
}
