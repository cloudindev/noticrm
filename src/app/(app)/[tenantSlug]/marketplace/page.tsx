import React from "react";
import { isAdmin, requirePageContext } from "@/lib/tenant";
import { isBillingInstalled } from "@/features/invoicing/server";
import { MarketplaceClient } from "./marketplace-client";

export default async function MarketplacePage({ params }: { params: Promise<{ tenantSlug: string }> }) {
  const { tenantSlug } = await params;
  const ctx = await requirePageContext(tenantSlug);
  return <MarketplaceClient tenantSlug={tenantSlug} billingInstalled={isBillingInstalled(ctx.tenant)} isAdmin={isAdmin(ctx.membership)} />;
}
