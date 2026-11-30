"use client";

import React, { useState } from "react";
import { toast } from "sonner";
import { CreditCard, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { primaryBtn } from "@/features/invoicing/components/ui";
import { startDocuFirmaCheckout } from "../actions";
import { DF } from "../messages";
import { formatPrice, type PackDTO } from "../types";

export type PaymentNeed = { kind: "pro" | "signatures" | "sms"; needed?: number | null; available?: number | null };

/** Opens DocuFirma's Stripe Checkout (subscription or pack) and redirects the browser to it. */
export function useCheckout(tenantSlug: string, quoteId?: string) {
  const [busy, setBusy] = useState<string | null>(null);
  const go = async (input: { type: "subscription" } | { type: "pack"; pack: string }) => {
    const key = input.type === "pack" ? input.pack : "subscription";
    setBusy(key);
    const res = await startDocuFirmaCheckout(tenantSlug, input, quoteId ? { quoteId } : {});
    if ("error" in res) {
      setBusy(null);
      toast.error(res.error);
      return;
    }
    window.location.assign(res.url);
  };
  return { busy, go };
}

export function PackList({ packs, kind, busy, onBuy, disabled }: { packs: PackDTO[] | null; kind: "signatures" | "sms"; busy: string | null; onBuy: (slug: string) => void; disabled?: boolean }) {
  const list = (packs ?? []).filter((p) => p.kind === kind).sort((a, b) => a.credits - b.credits);
  if (packs === null)
    return (
      <div className="flex items-center gap-2 py-3 text-[13px] text-muted-foreground">
        <Loader2 size={14} className="animate-spin" /> Cargando packs…
      </div>
    );
  if (list.length === 0) return <p className="py-2 text-[13px] text-muted-foreground">No hay packs disponibles ahora mismo.</p>;
  return (
    <div className="grid gap-2 sm:grid-cols-3">
      {list.map((p) => (
        <button
          key={p.slug}
          type="button"
          disabled={disabled || !!busy}
          onClick={() => onBuy(p.slug)}
          className="flex flex-col items-start rounded-lg border border-border/60 px-3 py-2.5 text-left transition-colors hover:border-[#2f6bff]/50 hover:bg-[#2f6bff]/5 disabled:opacity-60"
        >
          <span className="text-[13px] font-semibold">
            {p.credits} {kind === "sms" ? "SMS" : "firmas"}
          </span>
          <span className="text-[12px] text-muted-foreground">{formatPrice(p.priceCents, p.currency)}</span>
          {busy === p.slug && <Loader2 size={12} className="mt-1 animate-spin text-[#2f6bff]" />}
        </button>
      ))}
    </div>
  );
}

/** Shown instead of a generic error when sending fails for plan or balance reasons. */
export function PaymentNeededDialog({
  tenantSlug,
  quoteId,
  need,
  packs,
  isAdmin,
  onOpenChange,
}: {
  tenantSlug: string;
  quoteId?: string;
  need: PaymentNeed | null;
  packs: PackDTO[] | null;
  isAdmin: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { busy, go } = useCheckout(tenantSlug, quoteId);
  const kind = need?.kind ?? "pro";
  const title = kind === "pro" ? DF.needProTitle : kind === "sms" ? DF.needSmsTitle : DF.needCreditsTitle;
  const body = kind === "pro" ? DF.needProBody : kind === "sms" ? DF.needSmsBody : DF.needCreditsBody(need?.needed ?? null, need?.available ?? null);
  return (
    <Dialog open={!!need} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CreditCard size={16} className="text-[#2f6bff]" /> {title}
          </DialogTitle>
          <DialogDescription className="text-[13px]">{body}</DialogDescription>
        </DialogHeader>
        {!isAdmin ? (
          <p className="rounded-md bg-muted/40 px-3 py-2 text-[13px] text-muted-foreground">{DF.askAdminToPay}</p>
        ) : kind === "pro" ? (
          <p className="text-[12px] text-muted-foreground">{DF.billingNote}</p>
        ) : (
          <PackList packs={packs} kind={kind} busy={busy} onBuy={(pack) => go({ type: "pack", pack })} />
        )}
        <DialogFooter>
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            {DF.close}
          </Button>
          {isAdmin && kind === "pro" && (
            <Button size="sm" className={cn("gap-1.5", primaryBtn)} disabled={!!busy} onClick={() => go({ type: "subscription" })}>
              {busy ? <Loader2 size={14} className="animate-spin" /> : <CreditCard size={14} />} {DF.activatePro}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
