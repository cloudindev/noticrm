import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { isAdmin, requirePageContext } from "@/lib/tenant";
import { isBillingInstalled } from "@/features/invoicing/server";
import { buildPrintData, loadPrintableDoc } from "@/features/invoicing/print-data";
import { docLabel } from "@/features/invoicing/calc";
import { PrintDocument } from "@/features/invoicing/components/print-document";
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

  const inv = await loadPrintableDoc(ctx.tenant.id, id);
  if (!inv) notFound();
  const data = await buildPrintData(inv);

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
