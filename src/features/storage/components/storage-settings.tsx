"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AlertTriangle, Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmbeddedCheckoutDialog } from "@/components/app/embedded-checkout-dialog";
import { cn } from "@/lib/utils";
import { buyStoragePack, cancelStoragePack, getStoragePackAction, testStorageAction } from "../actions";
import { formatPackPrice, formatStorage, INCLUDED_STORAGE_GB, STORAGE_PACKS } from "../plans";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const day = (d: string) => new Date(d).toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" });

export type StorageSummary = {
  usedBytes: number;
  limitBytes: number;
  packGb: number;
  warn: boolean;
  full: boolean;
  renewsAt: string | null;
  cancelAt: string | null;
  pastDue: boolean;
};

/** Usage bar: blue, amber from 75%, red when full. */
export function StorageBar({ usedBytes, limitBytes, warn, full, className }: Pick<StorageSummary, "usedBytes" | "limitBytes" | "warn" | "full"> & { className?: string }) {
  const pct = Math.min(100, (usedBytes / limitBytes) * 100);
  return (
    <div className={cn("h-2 w-full overflow-hidden rounded-full bg-muted", className)} role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      <div className={cn("h-full rounded-full transition-all", full ? "bg-red-500" : warn ? "bg-amber-500" : "bg-[#2f6bff]")} style={{ width: `${Math.max(pct, usedBytes > 0 ? 1 : 0)}%` }} />
    </div>
  );
}

export function StorageSettings({ tenantSlug, storage, isAdmin, paymentsReady }: { tenantSlug: string; storage: StorageSummary; isAdmin: boolean; paymentsReady: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState<number | "cancel" | "keep" | null>(null);
  const [checkout, setCheckout] = useState<{ clientSecret: string; publishableKey: string; gb: number } | null>(null);
  const pct = Math.min(100, Math.round((storage.usedBytes / storage.limitBytes) * 100));
  const [diag, setDiag] = useState<{ ok: boolean; text: string } | "busy" | null>(null);
  const LABEL = { supabase: "Supabase Storage", s3: "S3", db: "Base de datos" } as const;
  const testStorage = async () => {
    setDiag("busy");
    const res = await testStorageAction(tenantSlug);
    if ("error" in res) return setDiag({ ok: false, text: res.error });
    setDiag({ ok: res.ok, text: `Destino de los archivos nuevos: ${LABEL[res.backend]}. ${res.detail}` });
  };

  const waitForPack = async (gb: number) => {
    const id = toast.loading("Activando el espacio…");
    for (let i = 0; i < 10; i++) {
      await sleep(2000);
      const res = await getStoragePackAction(tenantSlug).catch(() => null);
      if (res && "success" in res && res.packGb === gb) {
        toast.success(`¡Listo! Tienes ${gb} GB más de espacio.`, { id });
        router.refresh();
        return;
      }
    }
    toast.success("Pago completado. El espacio se ampliará en cuanto Stripe lo confirme.", { id });
    router.refresh();
  };

  const buy = async (gb: number) => {
    if (storage.packGb && !confirm(`¿Cambiar al pack de +${gb} GB? Stripe ajusta el importe de este mes de forma proporcional.`)) return;
    setBusy(gb);
    const res = await buyStoragePack(tenantSlug, gb);
    setBusy(null);
    if ("error" in res) return toast.error(res.error);
    if (res.mode === "updated") {
      toast.success(`Pack cambiado: ahora tienes ${INCLUDED_STORAGE_GB + gb} GB.`);
      return router.refresh();
    }
    if (res.mode === "redirect") return window.location.assign(res.url);
    setCheckout({ clientSecret: res.clientSecret, publishableKey: res.publishableKey, gb });
  };

  const cancel = async (keep: boolean) => {
    if (!keep && !confirm("¿Cancelar el pack de espacio? Seguirá activo hasta el final del mes pagado. Tus documentos se conservan, pero no podrás subir más si superas el espacio incluido.")) return;
    setBusy(keep ? "keep" : "cancel");
    const res = await cancelStoragePack(tenantSlug, keep);
    setBusy(null);
    if ("error" in res) return toast.error(res.error);
    toast.success(keep ? "El pack seguirá renovándose" : "El pack se cancelará al final del mes pagado");
    router.refresh();
  };

  return (
    <div className="space-y-8">
      <section className="rounded-xl border border-border/60 p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold">Espacio usado</h2>
          <p className="text-sm tabular-nums">
            <span className="font-semibold">{formatStorage(storage.usedBytes)}</span>
            <span className="text-muted-foreground"> de {formatStorage(storage.limitBytes)} · {pct}%</span>
          </p>
        </div>
        <StorageBar {...storage} className="mt-3" />
        <p className="mt-3 text-xs text-muted-foreground">
          {INCLUDED_STORAGE_GB} GB incluido{storage.packGb ? ` + ${storage.packGb} GB del pack` : ""}. Cuentan los documentos subidos y los PDF firmados; los archivos de Google Drive no ocupan espacio en NotiCRM.
        </p>
        {(storage.warn || storage.pastDue) && (
          <div
            className={cn(
              "mt-4 flex gap-2.5 rounded-lg border px-3.5 py-3 text-[13px]",
              storage.full || storage.pastDue
                ? "border-red-200 bg-red-50 text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
                : "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300"
            )}
          >
            <AlertTriangle size={16} className="mt-px shrink-0" />
            <p>
              {storage.pastDue
                ? "No se pudo cobrar el pack de espacio. Actualiza el método de pago en Ajustes → Suscripción para no perderlo."
                : storage.full
                  ? "Has llenado el espacio de documentos: no se pueden subir más archivos. Amplía el espacio o elimina documentos que ya no necesites."
                  : `Has usado el ${pct}% del espacio. Amplíalo antes de que se llene para seguir subiendo documentos.`}
            </p>
          </div>
        )}
      </section>

      <section>
        <h2 className="text-sm font-semibold">Ampliar espacio</h2>
        <p className="mt-1 text-[13px] text-muted-foreground">Packs mensuales que se suman al GB incluido. Puedes cambiar de pack o cancelarlo cuando quieras.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {STORAGE_PACKS.map((p) => {
            const current = storage.packGb === p.gb;
            return (
              <div key={p.gb} className={cn("flex flex-col rounded-xl border p-5", current ? "border-[#2f6bff] ring-1 ring-[#2f6bff]/30" : "border-border/60")}>
                <div className="flex items-center justify-between">
                  <span className="text-lg font-semibold">+{p.gb} GB</span>
                  {current && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#2f6bff]/10 px-2 py-0.5 text-[11px] font-semibold text-[#2f6bff]">
                      <Check size={11} /> Tu pack
                    </span>
                  )}
                </div>
                <p className="mt-3 flex items-baseline gap-1">
                  <span className="text-2xl font-semibold tabular-nums">{formatPackPrice(p.price)}</span>
                  <span className="text-xs text-muted-foreground">/ mes + IVA</span>
                </p>
                <p className="mt-1 text-xs text-muted-foreground">{INCLUDED_STORAGE_GB + p.gb} GB en total</p>
                <div className="mt-4">
                  {current ? (
                    <Button variant="outline" size="sm" className="w-full" disabled>
                      Pack actual
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      className="w-full bg-[#2f6bff] text-white hover:bg-[#1a55e8]"
                      disabled={!isAdmin || !paymentsReady || busy !== null}
                      onClick={() => buy(p.gb)}
                    >
                      {busy === p.gb && <Loader2 size={13} className="animate-spin" />}
                      {storage.packGb ? "Cambiar a este pack" : "Contratar"}
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        {!isAdmin && <p className="mt-3 text-xs text-muted-foreground">Solo los administradores del espacio de trabajo pueden ampliar el espacio.</p>}
        {isAdmin && !paymentsReady && <p className="mt-3 text-xs text-muted-foreground">Los pagos no están configurados en este entorno.</p>}
      </section>

      {storage.packGb > 0 && isAdmin && (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/60 px-5 py-4 text-[13px]">
          <p className="text-muted-foreground">
            {storage.cancelAt
              ? `Tu pack de +${storage.packGb} GB se cancelará el ${day(storage.cancelAt)}.`
              : storage.renewsAt
                ? `Tu pack de +${storage.packGb} GB se renueva el ${day(storage.renewsAt)}.`
                : `Tienes el pack de +${storage.packGb} GB.`}
          </p>
          {storage.cancelAt ? (
            <Button variant="outline" size="sm" disabled={busy !== null} onClick={() => cancel(true)}>
              {busy === "keep" && <Loader2 size={13} className="animate-spin" />} Mantener pack
            </Button>
          ) : (
            <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-red-600" disabled={busy !== null} onClick={() => cancel(false)}>
              {busy === "cancel" && <Loader2 size={13} className="animate-spin" />} Cancelar pack
            </Button>
          )}
        </section>
      )}

      {isAdmin && (
        <section className="flex flex-wrap items-center gap-3 text-[13px]">
          <Button variant="outline" size="sm" disabled={diag === "busy"} onClick={testStorage}>
            {diag === "busy" && <Loader2 size={13} className="animate-spin" />} Probar almacenamiento
          </Button>
          {diag && diag !== "busy" && <p className={cn("min-w-0 flex-1 break-words", diag.ok ? "text-emerald-700 dark:text-emerald-400" : "text-red-600 dark:text-red-400")}>{diag.text}</p>}
        </section>
      )}

      <EmbeddedCheckoutDialog
        open={!!checkout}
        onOpenChange={(o) => !o && setCheckout(null)}
        clientSecret={checkout?.clientSecret ?? null}
        publishableKey={checkout?.publishableKey ?? null}
        title={checkout ? `Ampliar espacio: +${checkout.gb} GB` : "Ampliar espacio"}
        onComplete={() => {
          const gb = checkout?.gb ?? 0;
          setCheckout(null);
          void waitForPack(gb);
        }}
      />
    </div>
  );
}
