import React from "react";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { isAdmin, permissionsFor, requirePageContext } from "@/lib/tenant";
import { docInclude, isBillingInstalled, loadEditorData, toDocDTO } from "@/features/invoicing/server";
import { DocumentEditor } from "@/features/invoicing/components/document-editor";
import { ModuleNotInstalled } from "@/features/invoicing/components/ui";

export default async function BillingDocPage({ params }: { params: Promise<{ tenantSlug: string; id: string }> }) {
  const { tenantSlug, id } = await params;
  const ctx = await requirePageContext(tenantSlug);
  if (!isBillingInstalled(ctx.tenant)) return <ModuleNotInstalled tenantSlug={tenantSlug} isAdmin={isAdmin(ctx.membership)} />;

  const inv = await prisma.invoice.findFirst({ where: { id, tenantId: ctx.tenant.id }, include: docInclude });
  if (!inv) notFound();
  const [doc, { companies, leads, editorSettings }] = await Promise.all([toDocDTO(inv), loadEditorData(ctx)]);

  return (
    <DocumentEditor
      key={`${doc.id}:${inv.updatedAt.getTime()}`}
      tenantSlug={tenantSlug}
      kind={doc.kind}
      doc={doc}
      initial={doc.input}
      companies={companies}
      leads={leads}
      settings={editorSettings}
      permissions={permissionsFor(ctx.membership)}
    />
  );
}
