"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CreditCard, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { primaryBtn } from "@/features/invoicing/components/ui";
import { EmbeddedCheckoutDialog } from "@/components/app/embedded-checkout-dialog";
import { refreshDocuFirmaAccount, startDocuFirmaCheckout } from "../actions";
import { DF } from "../messages";
import { formatPrice, type PackDTO } from "../types";

export type PaymentNeed = { kind: "pro" | "signatures" | "sms"; needed?: number | null; available?: number | null };

type CheckoutInput = { type: "subscription" } | { type: "pack"; pack: string };
type Embedded = { clientSecret: string; publishableKey: string; title: string };

/** DocuFirma's webhook can lag a few seconds behind Stripe: re-read the account this many times. */
const REFRESH_ROUNDS = 3;
const REFRESH_EVERY_MS = 3000;

/**
 * Starts DocuFirma's Stripe Checkout (subscription or pack). When DocuFirma returns an embedded
 * session the payment happens in a modal inside NotiCRM (`dialog`, render it once); otherwise the
 * browser goes to the hosted Stripe page as before. `onEmbeddedOpen` lets the caller close the
 * dialog that launched the purchase so two modals never stack.
 */
export function useCheckout(tenantSlug: string, quoteId?: string, opts: { onEmbeddedOpen?: () => void } = {}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [embedded, setEmbedded] = useState<Embedded | null>(null);

  const go = async (input: CheckoutInput, title?: string) => {
    const key = input.type === "pack" ? input.pack : "subscription";
    setBusy(key);
    const res = await startDocuFirmaCheckout(tenantSlug, input, quoteId ? { quoteId } : {});
    if ("error" in res) {
      setBusy(null);
      toast.error(res.error);
      return;
    }
    if (res.mode === "redirect") {
      window.location.assign(res.url);
      return;
    }
    setBusy(null);
    opts.onEmbeddedOpen?.();
    setEmbedded({ clientSecret: res.clientSecret, publishableKey: res.publishableKey, title: title ?? (input.type === "subscription" ? DF.activatePro : DF.payTitle) });
  };

  /** Same as landing on ?checkout=success: refresh the cached account (a few times) and re-render. */
  const completed = async () => {
    setEmbedded(null);
    const id = toast.loading(DF.checkoutSuccess);
    for (let round = 0; round < REFRESH_ROUNDS; round++) {
      if (round > 0) await new Promise((r) => setTimeout(r, REFRESH_EVERY_MS));
      await refreshDocuFirmaAccount(tenantSlug).catch(() => null);
      router.refresh();
    }
    toast.success(DF.checkoutSuccessDone, { id });
  };

  const dialog = (
    <EmbeddedCheckoutDialog
      open={!!embedded}
      onOpenChange={(o) => !o && setEmbedded(null)}
      clientSecret={embedded?.clientSecret ?? null}
      publishableKey={embedded?.publishableKey ?? null}
      title={embedded?.title ?? DF.payTitle}
      description={DF.embeddedNote}
      onComplete={completed}
    />
  );
  return { busy, go, dialog };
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
  const { busy, go, dialog } = useCheckout(tenantSlug, quoteId, { onEmbeddedOpen: () => onOpenChange(false) });
  const kind = need?.kind ?? "pro";
  const title = kind === "pro" ? DF.needProTitle : kind === "sms" ? DF.needSmsTitle : DF.needCreditsTitle;
  const body = kind === "pro" ? DF.needProBody : kind === "sms" ? DF.needSmsBody : DF.needCreditsBody(need?.needed ?? null, need?.available ?? null);
  return (
    <>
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
            <PackList packs={packs} kind={kind} busy={busy} onBuy={(pack) => go({ type: "pack", pack }, kind === "sms" ? DF.buySms : DF.buySignatures)} />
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
      {dialog}
    </>
  );
}
