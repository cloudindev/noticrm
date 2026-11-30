import React from "react";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { prisma } from "@/lib/prisma";
import { isAdmin, isReadOnlyWorkspace, permissionsFor, requirePageContext } from "@/lib/tenant";
import { docInclude, isBillingInstalled, loadEditorData, toDocDTO } from "@/features/invoicing/server";
import { DocumentEditor } from "@/features/invoicing/components/document-editor";
import { ModuleNotInstalled } from "@/features/invoicing/components/ui";
import { loadQuoteSignatureState, needsFiles, refreshAccountCache, storeSignedFiles } from "@/features/docufirma/server";

// Server actions on this page include "Enviar a firmar" (PDF generation + upload to DocuFirma).
export const maxDuration = 60;

export default async function BillingDocPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenantSlug: string; id: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { tenantSlug, id } = await params;
  const ctx = await requirePageContext(tenantSlug);
  if (!isBillingInstalled(ctx.tenant)) return <ModuleNotInstalled tenantSlug={tenantSlug} isAdmin={isAdmin(ctx.membership)} />;

  const inv = await prisma.invoice.findFirst({ where: { id, tenantId: ctx.tenant.id }, include: docInclude });
  if (!inv) notFound();

  const permissions = permissionsFor(ctx.membership);
  if (inv.kind === "QUOTE") {
    // Back from DocuFirma's Stripe Checkout: refresh plan and balances (the webhook may lag a few seconds).
    const { checkout } = await searchParams;
    if (checkout === "success") await refreshAccountCache(ctx.tenant.id).catch(() => null);
  }

  const [doc, { companies, leads, editorSettings }, esign] = await Promise.all([
    toDocDTO(inv),
    loadEditorData(ctx),
    loadQuoteSignatureState({ tenantId: ctx.tenant.id, canSend: permissions.canEdit && !isReadOnlyWorkspace(ctx.tenant), isAdmin: permissions.isAdmin }, inv),
  ]);

  if (esign?.enabled && esign.current?.status === "completed" && !esign.current.filesStoredAt) {
    // A completed signature whose files were not copied yet (e.g. the webhook's background job failed).
    const pending = await prisma.signatureRequest.findMany({
      where: { tenantId: ctx.tenant.id, invoiceId: inv.id, status: "completed", filesStoredAt: null },
      select: { id: true, status: true, filesStoredAt: true, filesAttemptAt: true },
    });
    for (const r of pending.filter(needsFiles)) after(() => storeSignedFiles(r.id).catch(() => undefined));
  }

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
      permissions={permissions}
      esign={esign}
    />
  );
}
