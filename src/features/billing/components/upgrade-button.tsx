"use client";

import React, { useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createCheckoutSessionAction, createCustomerPortalSessionAction } from "../billing.actions";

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

/** Starts Stripe Checkout for the single NotiCRM plan. */
export function UpgradeButton({ tenantSlug, children, disabled, ...props }: ButtonProps & { tenantSlug: string }) {
  const { loading, run } = useRedirectAction(() => createCheckoutSessionAction(tenantSlug));
  return (
    <Button onClick={run} disabled={disabled || loading} {...props}>
      {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
      {children}
    </Button>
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
