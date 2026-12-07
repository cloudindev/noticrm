import React from "react";
import { isAdmin, requirePageContext } from "@/lib/tenant";
import { isBillingInstalled } from "@/features/invoicing/server";
import { isDocuFirmaConfigured } from "@/lib/docufirma/config";
import { getDocuFirmaRow, isDocuFirmaActive } from "@/features/docufirma/server";
import { isCf7Installed } from "@/features/webforms/server";
import { MarketplaceClient } from "./marketplace-client";
import { isChatGptInstalled } from "@/features/chatgpt/oauth";
import { isAppInstalled } from "@/features/chatgpt/apps";
import { isGDriveConfigured, isGDriveInstalled } from "@/features/gdrive/config";

export default async function MarketplacePage({ params }: { params: Promise<{ tenantSlug: string }> }) {
  const { tenantSlug } = await params;
  const ctx = await requirePageContext(tenantSlug);
  const esign = { configured: isDocuFirmaConfigured(), enabled: isDocuFirmaActive(await getDocuFirmaRow(ctx.tenant.id)) };
  return <MarketplaceClient tenantSlug={tenantSlug} billingInstalled={isBillingInstalled(ctx.tenant)} isAdmin={isAdmin(ctx.membership)} esign={esign} cf7Installed={isCf7Installed(ctx.tenant)} chatgptInstalled={isChatGptInstalled(ctx.tenant)} aiApps={{ claude: isAppInstalled(ctx.tenant, "claude"), gemini: isAppInstalled(ctx.tenant, "gemini") }} gdrive={{ configured: isGDriveConfigured(), installed: isGDriveInstalled(ctx.tenant) }} />;
}
