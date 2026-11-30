"use client";

import React, { useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createCheckoutSessionAction, createCustomerPortalSessionAction } from "../billing.actions";

type ButtonProps = Omit<React.ComponentProps<typeof Button>, "onClick">;

export function UpgradeButton({
  tenantSlug,
  productId,
  isAnnual = false,
  children,
  disabled,
  ...props
}: ButtonProps & { tenantSlug: string; productId: string; isAnnual?: boolean }) {
  const [loading, setLoading] = useState(false);

  const handle = async () => {
    setLoading(true);
    const res = await createCheckoutSessionAction(tenantSlug, productId, isAnnual);
    if ("error" in res) {
      setLoading(false);
      toast.error(res.error);
      return;
    }
    window.location.href = res.url;
  };

  return (
    <Button onClick={handle} disabled={disabled || loading} {...props}>
      {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
      {children}
    </Button>
  );
}

export function PortalButton({ tenantSlug, children, disabled, ...props }: ButtonProps & { tenantSlug: string }) {
  const [loading, setLoading] = useState(false);

  const handle = async () => {
    setLoading(true);
    const res = await createCustomerPortalSessionAction(tenantSlug);
    if ("error" in res) {
      setLoading(false);
      toast.error(res.error);
      return;
    }
    window.location.href = res.url;
  };

  return (
    <Button onClick={handle} disabled={disabled || loading} {...props}>
      {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
      {children}
    </Button>
  );
}
