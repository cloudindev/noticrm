import React from "react";
import { isAdmin, requirePageContext } from "@/lib/tenant";
import { getBillingSettings, isBillingInstalled } from "@/features/invoicing/server";
import { BillingSettingsForm } from "@/features/invoicing/components/billing-settings-form";
import { ModuleNotInstalled } from "@/features/invoicing/components/ui";

export default async function BillingSettingsPage({ params }: { params: Promise<{ tenantSlug: string }> }) {
  const { tenantSlug } = await params;
  const ctx = await requirePageContext(tenantSlug);
  const admin = isAdmin(ctx.membership);
  if (!isBillingInstalled(ctx.tenant)) return <ModuleNotInstalled tenantSlug={tenantSlug} isAdmin={admin} />;
  if (!admin) return <div className="p-8 text-sm text-muted-foreground">Solo los administradores pueden cambiar los ajustes de facturación.</div>;

  const s = await getBillingSettings(ctx.tenant.id);
  const v = (x: string | null) => x ?? "";
  return (
    <BillingSettingsForm
      tenantSlug={tenantSlug}
      initial={{
        legalName: v(s.legalName),
        taxId: v(s.taxId),
        address: v(s.address),
        zip: v(s.zip),
        city: v(s.city),
        province: v(s.province),
        country: v(s.country),
        email: v(s.email),
        phone: v(s.phone),
        website: v(s.website),
        iban: v(s.iban),
        logoUrl: v(s.logoUrl),
        invoiceSeries: s.invoiceSeries,
        rectifyingSeries: s.rectifyingSeries,
        quoteSeries: s.quoteSeries,
        defaultVatRate: s.defaultVatRate,
        defaultIrpfRate: s.defaultIrpfRate,
        paymentTermsDays: s.paymentTermsDays,
        paymentMethod: s.paymentMethod,
        invoiceFooter: v(s.invoiceFooter),
        quoteTerms: v(s.quoteTerms),
        quoteValidityDays: s.quoteValidityDays,
        coverTitle: s.coverTitle,
        coverSubtitle: v(s.coverSubtitle),
        coverImageUrl: v(s.coverImageUrl),
        coverColor: s.coverColor,
        coverIntro: v(s.coverIntro),
      }}
    />
  );
}
