import React from "react";
import { prisma } from "@/lib/prisma";
import { isAdmin, permissionsFor, requirePageContext } from "@/lib/tenant";
import { isBillingInstalled, listSelect, toListItem } from "@/features/invoicing/server";
import { displayStatus, madridYear, round2 } from "@/features/invoicing/calc";
import { BillingList } from "@/features/invoicing/components/billing-list";
import { ModuleNotInstalled } from "@/features/invoicing/components/ui";

export default async function BillingPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenantSlug: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { tenantSlug } = await params;
  const { tab } = await searchParams;
  const ctx = await requirePageContext(tenantSlug);
  if (!isBillingInstalled(ctx.tenant)) return <ModuleNotInstalled tenantSlug={tenantSlug} isAdmin={isAdmin(ctx.membership)} />;

  const rows = await prisma.invoice.findMany({
    where: { tenantId: ctx.tenant.id },
    select: listSelect,
    orderBy: [{ createdAt: "desc" }],
    take: 2000,
  });
  const docs = rows.map(toListItem);

  // Spanish calendar year (the server runs in UTC).
  const year = madridYear();
  const invoices = docs.filter((d) => d.kind === "INVOICE" && d.status !== "DRAFT");
  const open = invoices.filter((d) => d.status === "ISSUED" && d.total > 0);
  const quotesOpen = docs.filter((d) => d.kind === "QUOTE" && (d.status === "DRAFT" || d.status === "SENT") && displayStatus(d) !== "EXPIRED");
  const kpis = {
    year,
    invoicedYear: round2(invoices.filter((d) => d.issueDate && madridYear(new Date(d.issueDate)) === year).reduce((s, d) => s + d.total, 0)),
    pending: round2(open.reduce((s, d) => s + (d.total - d.paidAmount), 0)),
    overdue: round2(open.filter((d) => displayStatus(d) === "OVERDUE").reduce((s, d) => s + (d.total - d.paidAmount), 0)),
    openQuotes: quotesOpen.length,
    openQuotesValue: round2(quotesOpen.reduce((s, d) => s + d.total, 0)),
  };
  const perms = permissionsFor(ctx.membership);

  return (
    <BillingList
      tenantSlug={tenantSlug}
      docs={docs}
      kpis={kpis}
      initialTab={tab === "quotes" ? "quotes" : "invoices"}
      canCreate={perms.canCreate}
      isAdmin={perms.isAdmin}
    />
  );
}
