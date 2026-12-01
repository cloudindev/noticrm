"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmbeddedCheckoutDialog } from "@/components/app/embedded-checkout-dialog";
import { createCheckoutSessionAction, createCustomerPortalSessionAction, getSubscriptionStatusAction } from "../billing.actions";

type ButtonProps = Omit<React.ComponentProps<typeof Button>, "onClick">;

function useRedirectAction(action: () => Promise<{ success: true; url: string } | { error: string }>) {
  const [loading, setLoading] = useState(false);
  const run = async () => {
    setLoading(true);
    const res = await action();
    if ("error" in res) {
      setLoading(false);
      toast.error(res.error);
      return;
    }
    window.location.href = res.url;
  };
  return { loading, run };
}

/** The Stripe webhook writes the subscription a moment after payment: poll for it (bounded). */
const POLL_ROUNDS = 10;
const POLL_EVERY_MS = 2000;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Starts Stripe Checkout for the single NotiCRM plan: embedded in a modal when the publishable key
 * is configured, the hosted Stripe page otherwise.
 */
export function UpgradeButton({ tenantSlug, children, disabled, ...props }: ButtonProps & { tenantSlug: string }) {
  const router = useRouter();
  const [phase, setPhase] = useState<"idle" | "starting" | "activating">("idle");
  const [checkout, setCheckout] = useState<{ clientSecret: string; publishableKey: string } | null>(null);

  const start = async () => {
    setPhase("starting");
    const res = await createCheckoutSessionAction(tenantSlug);
    if ("error" in res) {
      setPhase("idle");
      toast.error(res.error);
      return;
    }
    if (res.mode === "redirect") {
      window.location.href = res.url;
      return;
    }
    setPhase("idle");
    setCheckout({ clientSecret: res.clientSecret, publishableKey: res.publishableKey });
  };

  const completed = async () => {
    setCheckout(null);
    setPhase("activating");
    const id = toast.loading("Activando tu suscripción…");
    for (let round = 0; round < POLL_ROUNDS; round++) {
      await sleep(POLL_EVERY_MS);
      const res = await getSubscriptionStatusAction(tenantSlug).catch(() => null);
      if (res && "success" in res && res.active) {
        toast.success("¡Suscripción activada! Gracias por confiar en NotiCRM.", { id });
        setPhase("idle");
        router.refresh();
        return;
      }
    }
    toast.success("Pago completado. La suscripción aparecerá activa en cuanto Stripe la confirme.", { id });
    setPhase("idle");
    router.refresh();
  };

  const busy = phase !== "idle";
  return (
    <>
      <Button onClick={start} disabled={disabled || busy} {...props}>
        {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
        {phase === "activating" ? "Activando tu suscripción…" : children}
      </Button>
      <EmbeddedCheckoutDialog
        open={!!checkout}
        onOpenChange={(o) => !o && setCheckout(null)}
        clientSecret={checkout?.clientSecret ?? null}
        publishableKey={checkout?.publishableKey ?? null}
        title="Activar suscripción a NotiCRM"
        onComplete={completed}
      />
    </>
  );
}

/** Opens the Stripe customer portal (payment method, invoices, cancellation). */
export function PortalButton({ tenantSlug, children, disabled, ...props }: ButtonProps & { tenantSlug: string }) {
  const { loading, run } = useRedirectAction(() => createCustomerPortalSessionAction(tenantSlug));
  return (
    <Button onClick={run} disabled={disabled || loading} {...props}>
      {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
      {children}
    </Button>
  );
}
