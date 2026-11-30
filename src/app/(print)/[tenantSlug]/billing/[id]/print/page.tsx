import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { isAdmin, requirePageContext } from "@/lib/tenant";
import { composeAddress, getBillingSettings, isBillingInstalled, issuerSnapshot, verificationFor } from "@/features/invoicing/server";
import { docLabel } from "@/features/invoicing/calc";
import { PrintDocument, type PrintData } from "@/features/invoicing/components/print-document";
import { PrintToolbar } from "@/features/invoicing/components/print-toolbar";
import { ModuleNotInstalled } from "@/features/invoicing/components/ui";

// Lives outside the (app) group so the printable page has no sidebar/app chrome.

export async function generateMetadata({ params }: { params: Promise<{ tenantSlug: string; id: string }> }): Promise<Metadata> {
  const { tenantSlug, id } = await params;
  const ctx = await requirePageContext(tenantSlug);
  const inv = await prisma.invoice.findFirst({ where: { id, tenantId: ctx.tenant.id }, select: { kind: true, type: true, fullNumber: true, clientName: true } });
  // The title becomes the default file name of "Guardar como PDF".
  return { title: inv ? [docLabel(inv), inv.fullNumber ?? "borrador", inv.clientName].filter(Boolean).join(" ") : "Documento" };
}

export default async function BillingPrintPage({ params }: { params: Promise<{ tenantSlug: string; id: string }> }) {
  const { tenantSlug, id } = await params;
  const ctx = await requirePageContext(tenantSlug);
  if (!isBillingInstalled(ctx.tenant)) return <ModuleNotInstalled tenantSlug={tenantSlug} isAdmin={isAdmin(ctx.membership)} />;

  const inv = await prisma.invoice.findFirst({
    where: { id, tenantId: ctx.tenant.id },
    include: { lines: { orderBy: { position: "asc" } }, rectifies: { select: { fullNumber: true, issueDate: true } } },
  });
  if (!inv) notFound();
  const settings = await getBillingSettings(ctx.tenant.id);

  // Issued invoices (and sent quotes) use the frozen issuer snapshot; drafts show current settings.
  const frozen = !!inv.issuerName || !!inv.issuerTaxId;
  const live = issuerSnapshot(settings);
  const iso = (d: Date | null) => (d ? d.toISOString() : null);

  const data: PrintData = {
    kind: inv.kind as PrintData["kind"],
    type: inv.type as PrintData["type"],
    status: inv.status,
    fullNumber: inv.fullNumber,
    issueDate: iso(inv.issueDate),
    dueDate: iso(inv.dueDate),
    validUntil: iso(inv.validUntil),
    title: inv.title,
    notes: inv.notes,
    terms: inv.terms,
    paymentMethod: inv.paymentMethod || settings.paymentMethod,
    irpfRate: inv.irpfRate,
    currency: inv.currency,
    rectifies: inv.rectifies ? { fullNumber: inv.rectifies.fullNumber, issueDate: iso(inv.rectifies.issueDate) } : null,
    rectificationReason: inv.rectificationReason,
    issuer: {
      name: frozen ? inv.issuerName : live.issuerName,
      taxId: frozen ? inv.issuerTaxId : live.issuerTaxId,
      address: frozen ? inv.issuerAddress : live.issuerAddress,
      email: frozen ? inv.issuerEmail : live.issuerEmail,
      phone: frozen ? inv.issuerPhone : live.issuerPhone,
      iban: frozen ? inv.issuerIban : live.issuerIban,
      website: settings.website,
      logoUrl: settings.logoUrl,
    },
    client: {
      name: inv.clientName,
      taxId: inv.clientTaxId,
      address: composeAddress({ address: inv.clientAddress, zip: inv.clientZip, city: inv.clientCity, province: inv.clientProvince, country: inv.clientCountry }),
      email: inv.clientEmail,
    },
    lines: inv.lines.map((l) => ({ description: l.description, quantity: l.quantity, unitPrice: l.unitPrice, discountPct: l.discountPct, vatRate: l.vatRate })),
    footer: inv.kind === "INVOICE" ? settings.invoiceFooter : null,
    cover: {
      showCover: inv.showCover,
      title: inv.coverTitle ?? settings.coverTitle,
      subtitle: inv.coverSubtitle ?? "",
      imageUrl: inv.coverImageUrl ?? "",
      color: inv.coverColor ?? settings.coverColor,
      intro: inv.coverIntro ?? "",
    },
    hash: inv.hash,
    verification: verificationFor(inv),
  };

  return (
    <div className="min-h-screen bg-zinc-100 print:bg-white">
      <style>{`
        @media print {
          html, body { background: #fff !important; }
          .print-page { page-break-after: always; break-after: page; }
          .print-page:last-child { page-break-after: auto; break-after: auto; }
        }
      `}</style>
      <PrintToolbar backHref={`/${tenantSlug}/billing/${inv.id}`} title={`${docLabel(inv)} ${inv.fullNumber ?? "(borrador)"}`} />
      <PrintDocument d={data} />
    </div>
  );
}
