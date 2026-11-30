import "server-only";

import type { DocuFirmaAccount as AccountRow, Prisma, SignatureRequest } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/crm";
import { isDocuFirmaConfigured } from "@/lib/docufirma/config";
import { getDocuFirma } from "@/lib/docufirma/client";
import type { DocuFirmaAccount, DocuFirmaEnvelope, DocuFirmaPack } from "@/lib/docufirma/schemas";
import { storeFile } from "@/lib/storage";
import { getBillingSettings, issuerSnapshot } from "@/features/invoicing/server";
import { DF } from "./messages";
import {
  TERMINAL_SIGNATURE_STATUSES,
  signatureDisplayStatus,
  type PackDTO,
  type QuoteSignatureState,
  type SignatureRequestDTO,
  type SignerCandidate,
  type SignerDTO,
} from "./types";
import { normalizePhone, splitName } from "./signers";

// ---------------------------------------------------------------------------
// Tenant account
// ---------------------------------------------------------------------------

export const getDocuFirmaRow = (tenantId: string) => prisma.docuFirmaAccount.findUnique({ where: { tenantId } });

/** Module usable for this tenant: server configured + enabled with a DocuFirma account. */
export const isDocuFirmaActive = (row: Pick<AccountRow, "enabled" | "docufirmaAccountId"> | null | undefined): row is AccountRow & { docufirmaAccountId: string } =>
  isDocuFirmaConfigured() && !!row?.enabled && !!row.docufirmaAccountId;

/** Maps a DocuFirma Account to the cached columns. */
export function accountCacheFields(a: DocuFirmaAccount) {
  return {
    planActive: !!a.plan?.active,
    planName: a.plan?.name ?? null,
    planStatus: a.plan?.status ?? null,
    planPeriodEnd: a.plan?.current_period_end ? new Date(a.plan.current_period_end) : null,
    planCancelAtPeriodEnd: !!a.plan?.cancel_at_period_end,
    signaturesAvailable: a.signatures?.available ?? null,
    signaturesReserved: a.signatures?.reserved ?? null,
    smsAvailable: a.sms?.available ?? null,
    autoRecharge: (a.auto_recharge ?? null) as Prisma.InputJsonValue | undefined,
    syncedAt: new Date(),
  } satisfies Prisma.DocuFirmaAccountUpdateInput;
}

/** The plan/balance cache is refreshed on page views when older than 5 minutes. */
export const isAccountCacheStale = (row: Pick<AccountRow, "syncedAt">) => !row.syncedAt || Date.now() - row.syncedAt.getTime() > 5 * 60_000;

/** GET /accounts/{id} → refreshes the plan/balance cache. */
export async function refreshAccountCache(tenantId: string) {
  const row = await getDocuFirmaRow(tenantId);
  if (!isDocuFirmaActive(row)) return row;
  const account = await getDocuFirma().partner.getAccount(row.docufirmaAccountId);
  return prisma.docuFirmaAccount.update({ where: { tenantId }, data: accountCacheFields(account) });
}

let packsCache: { at: number; packs: DocuFirmaPack[] } | null = null;

/** Pack catalogue (GET /packs), cached in memory for 10 minutes. Never hardcoded. */
export async function listPacks(): Promise<PackDTO[]> {
  if (!packsCache || Date.now() - packsCache.at > 10 * 60_000) {
    packsCache = { at: Date.now(), packs: await getDocuFirma().partner.listPacks() };
  }
  return packsCache.packs.map((p) => ({ slug: p.slug, kind: p.kind, credits: p.credits, priceCents: p.price_cents, currency: p.currency }));
}

// ---------------------------------------------------------------------------
// Signature requests
// ---------------------------------------------------------------------------

const iso = (d: Date | null | undefined) => (d ? d.toISOString() : null);
const date = (v: string | null | undefined) => (v ? new Date(v) : null);

export function signersSnapshot(env: DocuFirmaEnvelope): SignerDTO[] {
  return env.signers.map((s) => ({
    id: s.id,
    name: [s.first_name, s.last_name].filter(Boolean).join(" ") || s.email || "Firmante",
    email: s.email ?? null,
    phone: s.phone ?? null,
    status: s.status,
    delivery: s.delivery ?? null,
    requireSms: !!s.require_sms_otp,
    signedAt: s.signed_at ?? null,
    declinedAt: s.declined_at ?? null,
    declineReason: s.decline_reason ?? null,
  }));
}

export function envelopeFields(env: DocuFirmaEnvelope) {
  return {
    status: env.status,
    verificationCode: env.verification_code ?? null,
    signers: signersSnapshot(env) as unknown as Prisma.InputJsonValue,
    sentAt: date(env.sent_at),
    expiresAt: date(env.expires_at),
    completedAt: date(env.completed_at),
    declinedAt: date(env.declined_at),
    expiredAt: date(env.expired_at),
    canceledAt: date(env.canceled_at),
  };
}

export function toSignatureDTO(r: SignatureRequest): SignatureRequestDTO {
  const signers = (Array.isArray(r.signers) ? r.signers : []) as unknown as SignerDTO[];
  return {
    id: r.id,
    envelopeId: r.envelopeId,
    status: r.status,
    display: signatureDisplayStatus(r.status, signers),
    title: r.title,
    verificationCode: r.verificationCode,
    signers,
    sentAt: iso(r.sentAt),
    expiresAt: iso(r.expiresAt),
    completedAt: iso(r.completedAt),
    declinedAt: iso(r.declinedAt),
    expiredAt: iso(r.expiredAt),
    canceledAt: iso(r.canceledAt),
    signedFileId: r.signedFileId,
    evidenceFileId: r.evidenceFileId,
    filesStoredAt: iso(r.filesStoredAt),
    filesError: r.filesError,
    createdAt: r.createdAt.toISOString(),
  };
}

const isTerminal = (s: string) => TERMINAL_SIGNATURE_STATUSES.includes(s);

/**
 * Applies an envelope snapshot (from a webhook or GET /envelopes/{id}) to the request.
 * Out-of-order webhooks never move a finished request back to an active state.
 * On completion/decline it optionally marks the quote as accepted/rejected.
 */
export async function applyEnvelopeUpdate(req: SignatureRequest, env: DocuFirmaEnvelope, opts: { eventAt?: Date | null; actorId?: string | null } = {}) {
  const eventAt = opts.eventAt ?? new Date();
  if (isTerminal(req.status) && !isTerminal(env.status)) return { request: req, transitioned: null as string | null };
  if (req.lastEventAt && eventAt < req.lastEventAt && !(isTerminal(env.status) && !isTerminal(req.status))) {
    return { request: req, transitioned: null as string | null };
  }
  const updated = await prisma.signatureRequest.update({
    where: { id: req.id },
    data: { ...envelopeFields(env), lastEventAt: eventAt > (req.lastEventAt ?? new Date(0)) ? eventAt : req.lastEventAt },
  });
  const transitioned = updated.status !== req.status ? updated.status : null;
  if (transitioned && updated.invoiceId) await onTransition(updated, transitioned, opts.actorId ?? null);
  return { request: updated, transitioned };
}

const STATUS_SUMMARY: Record<string, string> = {
  completed: "firmado electrónicamente con DocuFirma",
  declined: "rechazado en DocuFirma",
  expired: "caducado en DocuFirma sin firmar",
  canceled: "cancelado en DocuFirma",
};

async function onTransition(req: SignatureRequest, status: string, actorId: string | null) {
  const inv = await prisma.invoice.findFirst({ where: { id: req.invoiceId!, tenantId: req.tenantId } });
  if (!inv) return;
  const settings = await prisma.docuFirmaAccount.findUnique({ where: { tenantId: req.tenantId }, select: { autoAcceptOnSigned: true, autoRejectOnDeclined: true } });
  let quoteStatus: string | null = null;
  if (inv.kind === "QUOTE" && ["DRAFT", "SENT"].includes(inv.status)) {
    if (status === "completed" && (settings?.autoAcceptOnSigned ?? true)) quoteStatus = "ACCEPTED";
    if (status === "declined" && (settings?.autoRejectOnDeclined ?? true)) quoteStatus = "REJECTED";
  }
  if (quoteStatus) await prisma.invoice.update({ where: { id: inv.id }, data: { status: quoteStatus } });
  const summary = STATUS_SUMMARY[status];
  if (!summary) return;
  const text = `${inv.kind === "QUOTE" ? "Presupuesto" : "Documento"} ${inv.fullNumber ?? ""} ${summary}${quoteStatus === "ACCEPTED" ? " (marcado como aceptado)" : quoteStatus === "REJECTED" ? " (marcado como rechazado)" : ""}`;
  await logDocActivity(inv, text.replace(/\s+/g, " ").trim(), actorId, req.id);
}

export async function logDocActivity(inv: { id: string; tenantId: string; companyId: string | null; leadId: string | null }, summary: string, actorId: string | null, requestId?: string) {
  const targets: ["COMPANY" | "LEAD", string | null][] = [
    ["COMPANY", inv.companyId],
    ["LEAD", inv.leadId],
  ];
  for (const [entityType, entityId] of targets) {
    if (entityId)
      await logActivity({ tenantId: inv.tenantId, entityType, entityId, type: "SIGNATURE", actorId, summary, data: { invoiceId: inv.id, signatureRequestId: requestId ?? null } });
  }
}

/** Freezes the issuer data and marks a draft quote as sent (same as "Marcar como enviado"). */
export async function markQuoteSent(inv: { id: string; tenantId: string; status: string; sentAt: Date | null }) {
  if (inv.status !== "DRAFT" && inv.sentAt) return;
  const settings = inv.status === "DRAFT" ? await getBillingSettings(inv.tenantId) : null;
  await prisma.invoice.update({
    where: { id: inv.id },
    data: { sentAt: inv.sentAt ?? new Date(), ...(settings ? { status: "SENT", ...issuerSnapshot(settings) } : {}) },
  });
}

// ---------------------------------------------------------------------------
// Signed files → NotiCRM storage
// ---------------------------------------------------------------------------

const MAX_FILE_BYTES = 30 * 1024 * 1024;

async function download(url: string): Promise<Buffer> {
  const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`download failed (${res.status})`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > MAX_FILE_BYTES) throw new Error("file too large");
  return buf;
}

/**
 * Downloads the signed PDF and the evidence report of a completed envelope and stores them
 * in NotiCRM (the DocuFirma URLs expire in minutes and are never persisted).
 * Safe to call concurrently: a claim on filesAttemptAt makes only one caller do the work.
 */
export async function storeSignedFiles(requestId: string): Promise<{ ok: boolean; backend?: string; error?: string }> {
  const staleBefore = new Date(Date.now() - 2 * 60_000);
  const claim = await prisma.signatureRequest.updateMany({
    where: {
      id: requestId,
      status: "completed",
      filesStoredAt: null,
      // Free when never tried, when the last attempt finished with an error, or when it looks abandoned.
      OR: [{ filesAttemptAt: null }, { filesError: { not: null } }, { filesAttemptAt: { lt: staleBefore } }],
    },
    data: { filesAttemptAt: new Date(), filesError: null },
  });
  if (claim.count === 0) return { ok: false, error: "not_claimed" };
  const req = await prisma.signatureRequest.findUniqueOrThrow({ where: { id: requestId } });
  try {
    const files = await getDocuFirma().account(req.docufirmaAccountId).files(req.envelopeId);
    const signed = files.find((f) => f.type === "signed");
    const evidence = files.find((f) => f.type === "evidence");
    if (!signed) throw new Error("signed PDF not available yet");
    const base = `docufirma/${req.envelopeId}`;
    const safeTitle = req.title.replace(/[^\w.-]+/g, "_").slice(0, 80) || "documento";
    const signedFile = await storeFile({ tenantId: req.tenantId, key: `${base}/signed.pdf`, filename: `${safeTitle}-firmado.pdf`, contentType: "application/pdf", body: await download(signed.url) });
    const evidenceFile = evidence
      ? await storeFile({ tenantId: req.tenantId, key: `${base}/evidence.pdf`, filename: `${safeTitle}-evidencias.pdf`, contentType: "application/pdf", body: await download(evidence.url) })
      : null;
    await prisma.signatureRequest.update({
      where: { id: req.id },
      data: { signedFileId: signedFile.id, evidenceFileId: evidenceFile?.id ?? null, filesStoredAt: new Date(), filesError: null },
    });
    return { ok: true, backend: signedFile.backend };
  } catch (err) {
    const message = err instanceof Error ? err.message.slice(0, 300) : "error";
    console.warn(`[docufirma] storing files for request ${req.id} failed: ${message}`);
    await prisma.signatureRequest.update({ where: { id: req.id }, data: { filesError: message } });
    return { ok: false, error: message };
  }
}

/** True when a completed request still lacks its files and nobody tried in the last 2 minutes. */
export const needsFiles = (r: Pick<SignatureRequest, "status" | "filesStoredAt" | "filesAttemptAt">) =>
  r.status === "completed" && !r.filesStoredAt && (!r.filesAttemptAt || r.filesAttemptAt.getTime() < Date.now() - 2 * 60_000);

// ---------------------------------------------------------------------------
// Quote page state
// ---------------------------------------------------------------------------

function daysUntil(d: Date | null) {
  if (!d) return 30;
  const n = Math.ceil((d.getTime() - Date.now()) / 86_400_000);
  return Math.min(Math.max(n, 1), 120);
}

/** Candidate signers: the lead's main contact, the company's people, its legal rep and the billing email. */
export async function signerCandidates(tenantId: string, inv: { companyId: string | null; leadId: string | null; clientName: string | null; clientEmail: string | null }) {
  const [lead, company] = await Promise.all([
    inv.leadId
      ? prisma.lead.findFirst({ where: { id: inv.leadId, tenantId }, select: { person: { select: { id: true, name: true, lastName: true, email: true, phone: true } } } })
      : null,
    inv.companyId
      ? prisma.company.findFirst({
          where: { id: inv.companyId, tenantId },
          select: {
            legalRepName: true,
            legalRepLastName: true,
            legalRepEmail: true,
            legalRepPhone: true,
            people: { where: { email: { not: null } }, select: { id: true, name: true, lastName: true, email: true, phone: true }, orderBy: { createdAt: "asc" }, take: 20 },
          },
        })
      : null,
  ]);
  const out: SignerCandidate[] = [];
  const seen = new Set<string>();
  const push = (c: Omit<SignerCandidate, "phone"> & { phone: string | null | undefined }) => {
    const email = c.email.trim().toLowerCase();
    if (!email || seen.has(email)) return;
    seen.add(email);
    out.push({ ...c, email: c.email.trim(), phone: normalizePhone(c.phone) ?? (c.phone ?? "") });
  };
  const person = lead?.person;
  if (person?.email) push({ key: `p:${person.id}`, label: `${[person.name, person.lastName].filter(Boolean).join(" ")} · contacto de la oportunidad`, firstName: person.name, lastName: person.lastName ?? "", email: person.email, phone: person.phone });
  for (const p of company?.people ?? [])
    if (p.email) push({ key: `p:${p.id}`, label: [p.name, p.lastName].filter(Boolean).join(" "), firstName: p.name, lastName: p.lastName ?? "", email: p.email, phone: p.phone });
  if (company?.legalRepEmail)
    push({ key: "rep", label: `${[company.legalRepName, company.legalRepLastName].filter(Boolean).join(" ") || "Representante legal"} · representante legal`, firstName: company.legalRepName ?? "", lastName: company.legalRepLastName ?? "", email: company.legalRepEmail, phone: company.legalRepPhone });
  if (inv.clientEmail) {
    const n = splitName(inv.clientName ?? "");
    push({ key: "client", label: `${inv.clientEmail} · email de facturación`, firstName: n.firstName, lastName: n.lastName, email: inv.clientEmail, phone: null });
  }
  return out;
}

export async function loadQuoteSignatureState(
  ctx: { tenantId: string; canSend: boolean; isAdmin: boolean },
  inv: { id: string; kind: string; companyId: string | null; leadId: string | null; clientName: string | null; clientEmail: string | null; fullNumber: string | null; validUntil: Date | null }
): Promise<QuoteSignatureState | null> {
  if (inv.kind !== "QUOTE") return null;
  const row = await getDocuFirmaRow(ctx.tenantId);
  if (!row) return null; // never activated: nothing to show
  const active = isDocuFirmaActive(row);
  const canSend = active && ctx.canSend;
  const [requests, contacts, settings] = await Promise.all([
    prisma.signatureRequest.findMany({ where: { tenantId: ctx.tenantId, invoiceId: inv.id }, orderBy: { createdAt: "desc" }, take: 10 }),
    canSend ? signerCandidates(ctx.tenantId, inv) : Promise.resolve([]),
    getBillingSettings(ctx.tenantId),
  ]);
  // Module off (deactivated or not configured): still show past signatures and the copies NotiCRM kept.
  if (!active && requests.length === 0) return null;
  const dtos = requests.map(toSignatureDTO);
  const first = contacts[0];
  return {
    enabled: active,
    canSend,
    isAdmin: ctx.isAdmin,
    current: dtos[0] ?? null,
    previous: dtos.slice(1),
    balance: active ? { planActive: row.planActive, signatures: row.signaturesAvailable, sms: row.smsAvailable } : null,
    contacts,
    defaultMessage: DF.defaultMessage(first?.firstName ?? "", inv.fullNumber ?? "", settings.legalName ?? ""),
    defaultExpiryDays: daysUntil(inv.validUntil),
  };
}
