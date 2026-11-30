import "server-only";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import type { WebhookEventStore, WebhookHandlers } from "./webhook-handler";
import { accountCacheFields, applyEnvelopeUpdate, storeSignedFiles } from "./server";

// Prisma-backed dependencies of the DocuFirma webhook.

const isUniqueViolation = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";

export const prismaEventStore: WebhookEventStore = {
  async claim({ id, type, accountId }) {
    try {
      await prisma.docuFirmaWebhookEvent.create({ data: { id, type, accountId } });
      return "new";
    } catch (err) {
      if (!isUniqueViolation(err)) throw err;
      const existing = await prisma.docuFirmaWebhookEvent.findUnique({ where: { id }, select: { processedAt: true } });
      // Recorded but not processed: a previous delivery failed half-way, process it again.
      return existing?.processedAt ? "duplicate" : "retry";
    }
  },
  async complete(id, outcome, tenantId) {
    await prisma.docuFirmaWebhookEvent.update({ where: { id }, data: { outcome, tenantId, processedAt: new Date(), error: null } });
  },
  async fail(id, error) {
    await prisma.docuFirmaWebhookEvent.update({ where: { id }, data: { error } });
  },
};

async function revalidateTenantId(tenantId: string) {
  const t = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { slug: true } });
  if (t) revalidatePath(`/${t.slug}`, "layout");
}

export const prismaWebhookHandlers: WebhookHandlers = {
  async resolveTenant(account) {
    const row = account.external_id
      ? await prisma.docuFirmaAccount.findUnique({ where: { tenantId: account.external_id } })
      : await prisma.docuFirmaAccount.findUnique({ where: { docufirmaAccountId: account.id } });
    if (!row) return null;
    if (row.docufirmaAccountId !== account.id) return { mismatch: true };
    return { tenantId: row.tenantId };
  },

  async onEnvelope({ tenantId, accountId, envelope, eventAt }) {
    let req = await prisma.signatureRequest.findUnique({ where: { envelopeId: envelope.id } });
    if (req && req.tenantId !== tenantId) return { outcome: "ignored_foreign_envelope" };

    if (!req) {
      // The envelope was created but the send action did not get to record it: recover it from metadata.
      const quoteId = typeof envelope.metadata?.quote_id === "string" ? envelope.metadata.quote_id : null;
      const metaTenant = typeof envelope.metadata?.tenant_id === "string" ? envelope.metadata.tenant_id : null;
      if (!quoteId || (metaTenant && metaTenant !== tenantId)) return { outcome: "ignored_unknown_envelope" };
      const inv = await prisma.invoice.findFirst({ where: { id: quoteId, tenantId }, select: { id: true, kind: true } });
      if (!inv) return { outcome: "ignored_unknown_envelope" };
      try {
        req = await prisma.signatureRequest.create({
          data: { tenantId, invoiceId: inv.id, documentType: inv.kind, docufirmaAccountId: accountId, envelopeId: envelope.id, title: envelope.title || "Documento", status: "draft" },
        });
      } catch (err) {
        if (!isUniqueViolation(err)) throw err;
        req = await prisma.signatureRequest.findUniqueOrThrow({ where: { envelopeId: envelope.id } });
      }
    }

    const { request, transitioned } = await applyEnvelopeUpdate(req, envelope, { eventAt });
    await revalidateTenantId(tenantId);
    const background = request.status === "completed" && !request.filesStoredAt ? [() => storeSignedFiles(request.id)] : [];
    return { outcome: transitioned ? `status_${transitioned}` : "updated", background };
  },

  async onAccountUpdated({ tenantId, account }) {
    await prisma.docuFirmaAccount.update({ where: { tenantId }, data: accountCacheFields(account) });
    await revalidateTenantId(tenantId);
  },
};
