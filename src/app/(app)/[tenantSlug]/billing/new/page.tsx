import React from "react";
import { prisma } from "@/lib/prisma";
import { isAdmin, ownerScope, permissionsFor, requirePageContext } from "@/lib/tenant";
import { isBillingInstalled, loadEditorData } from "@/features/invoicing/server";
import { DocumentEditor } from "@/features/invoicing/components/document-editor";
import { ModuleNotInstalled } from "@/features/invoicing/components/ui";
import type { DocInput } from "@/features/invoicing/types";
import { madridDay } from "@/features/invoicing/calc";

const addDays = (d: Date, n: number) => madridDay(d.getTime() + n * 86_400_000);
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function NewBillingDocPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenantSlug: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { tenantSlug } = await params;
  const sp = await searchParams;
  const ctx = await requirePageContext(tenantSlug);
  if (!isBillingInstalled(ctx.tenant)) return <ModuleNotInstalled tenantSlug={tenantSlug} isAdmin={isAdmin(ctx.membership)} />;
  const permissions = permissionsFor(ctx.membership);
  if (!permissions.canCreate)
    return <div className="p-8 text-sm text-muted-foreground">No tienes permiso para crear documentos de facturación.</div>;

  const kind = one(sp.kind)?.toLowerCase() === "quote" ? "QUOTE" : "INVOICE";
  const { companies, leads, settings, editorSettings } = await loadEditorData(ctx);

  // Optional prefill from an opportunity or a company.
  const leadId = one(sp.leadId);
  const lead = leadId
    ? await prisma.lead.findFirst({ where: { id: leadId, tenantId: ctx.tenant.id, ...ownerScope(ctx) }, select: { id: true, name: true, value: true, companyId: true } })
    : null;
  const companyId = one(sp.companyId) ?? lead?.companyId ?? null;
  const company = companyId ? companies.find((c) => c.id === companyId) ?? null : null;

  const initial: DocInput = {
    companyId: company?.id ?? null,
    leadId: lead?.id ?? null,
    client: company?.client ?? { name: "", taxId: "", address: "", zip: "", city: "", province: "", country: "España", email: "" },
    title: kind === "QUOTE" && lead ? lead.name : "",
    notes: "",
    internalNotes: "",
    terms: kind === "QUOTE" ? settings.quoteTerms ?? "" : "",
    paymentMethod: settings.paymentMethod,
    irpfRate: settings.defaultIrpfRate,
    dueDate: null,
    validUntil: kind === "QUOTE" ? addDays(new Date(), settings.quoteValidityDays) : null,
    rectificationReason: "",
    cover: {
      showCover: true,
      title: settings.coverTitle,
      subtitle: settings.coverSubtitle ?? (lead ? lead.name : ""),
      imageUrl: settings.coverImageUrl ?? "",
      color: settings.coverColor,
      intro: settings.coverIntro ?? "",
    },
    lines: lead?.value
      ? [{ description: lead.name, quantity: 1, unitPrice: lead.value, discountPct: 0, vatRate: settings.defaultVatRate }]
      : [],
  };

  return (
    <DocumentEditor
      tenantSlug={tenantSlug}
      kind={kind}
      doc={null}
      initial={initial}
      companies={companies}
      leads={leads}
      settings={editorSettings}
      permissions={permissions}
    />
  );
}
