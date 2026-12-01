"use server";

import { after } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { revalidateTenant } from "@/lib/crm";
import { actionError, requireActionContext } from "@/lib/tenant";
import { getDocuFirma } from "@/lib/docufirma/client";
import { isDocuFirmaConfigured, returnUrl } from "@/lib/docufirma/config";
import { DocuFirmaError } from "@/lib/docufirma/errors";
import { EnvelopeCreateSchema, type DocuFirmaEnvelope, type EnvelopeCreateInput } from "@/lib/docufirma/schemas";
import { isBillingInstalled } from "@/features/invoicing/server";
import { buildPrintData, loadPrintableDoc, pdfFilename } from "@/features/invoicing/print-data";
import { renderDocumentPdf } from "@/features/invoicing/pdf/render";
import { DF, docufirmaErrorMessage, eventLabel } from "./messages";
import {
  accountCacheFields,
  applyEnvelopeUpdate,
  envelopeFields,
  getDocuFirmaRow,
  isDocuFirmaActive,
  listPacks,
  logDocActivity,
  markQuoteSent,
  refreshAccountCache,
  storeSignedFiles,
} from "./server";
import { normalizePhone } from "./signers";
import { ACTIVE_SIGNATURE_STATUSES, type DocuFirmaActionError, type SendForSignatureInput, type SignerDTO } from "./types";

// Server actions of the DocuFirma module. Every call checks workspace membership and
// permissions first; DocuFirma is only ever called from the server.

class ModuleError extends Error {
  constructor(message: string, readonly code?: string) {
    super(message);
  }
}

/** Only the numeric hints the UI needs (needed/available) leave the server. */
function safeDetails(code: string, details: unknown) {
  if (code !== "insufficient_credits" || !details || typeof details !== "object") return undefined;
  const d = details as Record<string, unknown>;
  return { needed: typeof d.needed === "number" ? d.needed : null, available: typeof d.available === "number" ? d.available : null };
}

function fail(err: unknown, fallback: string): DocuFirmaActionError {
  if (err instanceof DocuFirmaError) return { error: docufirmaErrorMessage(err), code: err.code, details: safeDetails(err.code, err.details) };
  if (err instanceof ModuleError) return { error: err.message, code: err.code };
  return actionError(err, fallback);
}

async function activeAccount(tenantId: string) {
  if (!isDocuFirmaConfigured()) throw new ModuleError(DF.notConfiguredHelp, "not_configured");
  const row = await getDocuFirmaRow(tenantId);
  if (!isDocuFirmaActive(row)) throw new ModuleError(docufirmaErrorMessage({ code: "module_disabled" }), "module_disabled");
  return row;
}

const httpsUrl = (url: string) => {
  if (!/^https:\/\//i.test(url)) throw new ModuleError("DocuFirma ha devuelto un enlace no válido.", "invalid_response");
  return url;
};

const settingsPath = (slug: string) => `/${slug}/settings/modules/docufirma`;

// ---------------------------------------------------------------------------
// Module activation (admins)
// ---------------------------------------------------------------------------

const ActivateSchema = z.object({
  email: z.string().trim().email(),
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().min(1).max(120),
  companyName: z.string().trim().max(200).optional().default(""),
  taxId: z.string().trim().max(30).optional().default(""),
});

export async function activateDocuFirma(tenantSlug: string, input: z.input<typeof ActivateSchema>) {
  try {
    const ctx = await requireActionContext(tenantSlug, { adminOnly: true });
    if (!isDocuFirmaConfigured()) return { error: DF.notConfiguredHelp, code: "not_configured" } satisfies DocuFirmaActionError;
    const parsed = ActivateSchema.safeParse(input);
    if (!parsed.success) return { error: "Revisa el email de contacto, el nombre y los apellidos." } satisfies DocuFirmaActionError;
    const v = parsed.data;
    // external_id is the stable tenant id (never the email): the call is idempotent per tenant.
    const { account } = await getDocuFirma().partner.createAccount({
      external_id: ctx.tenant.id,
      email: v.email,
      first_name: v.firstName,
      last_name: v.lastName,
      ...(v.companyName ? { company_name: v.companyName } : {}),
      ...(v.taxId ? { tax_id: v.taxId.toUpperCase().replace(/[\s.-]/g, "") } : {}),
      locale: "es",
    });
    const data = { docufirmaAccountId: account.id, enabled: true, enabledAt: new Date(), email: account.email ?? v.email, ...accountCacheFields(account) };
    await prisma.docuFirmaAccount.upsert({ where: { tenantId: ctx.tenant.id }, create: { tenantId: ctx.tenant.id, ...data }, update: data });
    revalidateTenant(tenantSlug);
    return { success: true as const };
  } catch (err) {
    return fail(err, "No se pudo activar la firma electrónica");
  }
}

export async function deactivateDocuFirma(tenantSlug: string, confirmWord: string) {
  try {
    const ctx = await requireActionContext(tenantSlug, { adminOnly: true, allowExpired: true });
    if ((confirmWord ?? "").trim().toUpperCase() !== DF.deactivateConfirmWord) return { error: `Escribe ${DF.deactivateConfirmWord} para confirmar.` } satisfies DocuFirmaActionError;
    const row = await getDocuFirmaRow(ctx.tenant.id);
    if (!row) return { success: true as const };
    if (row.docufirmaAccountId) {
      if (!isDocuFirmaConfigured()) return { error: DF.notConfiguredHelp, code: "not_configured" } satisfies DocuFirmaActionError;
      try {
        await getDocuFirma().partner.deleteAccount(row.docufirmaAccountId);
      } catch (err) {
        // Already gone on DocuFirma's side: just clean up locally.
        if (!(err instanceof DocuFirmaError && err.status === 404)) throw err;
      }
    }
    await prisma.$transaction([
      prisma.docuFirmaAccount.update({
        where: { tenantId: ctx.tenant.id },
        data: {
          enabled: false,
          enabledAt: null,
          docufirmaAccountId: null,
          planActive: false,
          planName: null,
          planStatus: null,
          planPeriodEnd: null,
          planCancelAtPeriodEnd: false,
          signaturesAvailable: null,
          signaturesReserved: null,
          smsAvailable: null,
          autoRecharge: undefined,
          syncedAt: null,
        },
      }),
      // Their envelopes no longer exist in DocuFirma.
      prisma.signatureRequest.updateMany({
        where: { tenantId: ctx.tenant.id, status: { in: ACTIVE_SIGNATURE_STATUSES } },
        data: { status: "canceled", canceledAt: new Date() },
      }),
    ]);
    revalidateTenant(tenantSlug);
    return { success: true as const };
  } catch (err) {
    return fail(err, "No se pudo desactivar la firma electrónica");
  }
}

/** GET /accounts/{id} → refreshes plan and balances. */
export async function refreshDocuFirmaAccount(tenantSlug: string) {
  try {
    const ctx = await requireActionContext(tenantSlug);
    await activeAccount(ctx.tenant.id);
    const row = await refreshAccountCache(ctx.tenant.id);
    revalidateTenant(tenantSlug);
    return { success: true as const, planActive: !!row?.planActive, signatures: row?.signaturesAvailable ?? null, sms: row?.smsAvailable ?? null };
  } catch (err) {
    return fail(err, "No se pudo actualizar la cuenta de DocuFirma");
  }
}

export async function getDocuFirmaPacks(tenantSlug: string) {
  try {
    await requireActionContext(tenantSlug);
    if (!isDocuFirmaConfigured()) return { error: DF.notConfiguredHelp, code: "not_configured" } satisfies DocuFirmaActionError;
    return { success: true as const, packs: await listPacks() };
  } catch (err) {
    return fail(err, "No se pudo cargar el catálogo de packs");
  }
}

// ---------------------------------------------------------------------------
// Payments (DocuFirma's Stripe: NotiCRM creates the sessions through the partner API)
// ---------------------------------------------------------------------------

const CheckoutSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("subscription") }),
  z.object({ type: z.literal("pack"), pack: z.string().regex(/^[A-Za-z0-9_.-]{1,60}$/) }),
]);

export async function startDocuFirmaCheckout(tenantSlug: string, input: z.input<typeof CheckoutSchema>, opts: { quoteId?: string } = {}) {
  try {
    const ctx = await requireActionContext(tenantSlug, { adminOnly: true, allowExpired: true });
    const row = await activeAccount(ctx.tenant.id);
    const parsed = CheckoutSchema.safeParse(input);
    if (!parsed.success) return { error: "Opción de compra no válida" } satisfies DocuFirmaActionError;
    let back = settingsPath(tenantSlug);
    if (opts.quoteId) {
      const q = await prisma.invoice.findFirst({ where: { id: opts.quoteId, tenantId: ctx.tenant.id }, select: { id: true } });
      if (q) back = `/${tenantSlug}/billing/${q.id}`;
    }
    // Embedded Checkout (shown in a NotiCRM modal) when DocuFirma supports it; servers that don't
    // ignore ui_mode/return_url and keep answering { url } for the hosted page (success_url/cancel_url).
    // return_url is only used when a payment method needs a full-page redirect (3DS, bank apps): it lands
    // back on the same page, whose ?checkout=success handling refreshes the account. Stripe fills in
    // {CHECKOUT_SESSION_ID}.
    const checkout = await getDocuFirma().partner.createCheckout(row.docufirmaAccountId, {
      ...parsed.data,
      ui_mode: "embedded",
      return_url: returnUrl(`${back}?checkout=success&session_id={CHECKOUT_SESSION_ID}`),
      success_url: returnUrl(`${back}?checkout=success`),
      cancel_url: returnUrl(`${back}?checkout=cancel`),
    });
    if (checkout.mode === "embedded") {
      return { success: true as const, mode: "embedded" as const, clientSecret: checkout.clientSecret, publishableKey: checkout.publishableKey };
    }
    return { success: true as const, mode: "redirect" as const, url: httpsUrl(checkout.url) };
  } catch (err) {
    return fail(err, "No se pudo iniciar el pago");
  }
}

export async function openDocuFirmaBillingPortal(tenantSlug: string) {
  try {
    const ctx = await requireActionContext(tenantSlug, { adminOnly: true, allowExpired: true });
    const row = await activeAccount(ctx.tenant.id);
    const { url } = await getDocuFirma().partner.createBillingPortal(row.docufirmaAccountId, { return_url: returnUrl(settingsPath(tenantSlug)) });
    return { success: true as const, url: httpsUrl(url) };
  } catch (err) {
    return fail(err, "No se pudo abrir el portal de facturación");
  }
}

const AutoRechargeSchema = z.object({
  kind: z.enum(["signatures", "sms"]),
  enabled: z.boolean(),
  threshold: z.number().int().min(0).max(1000),
  pack: z.string().min(1).max(60),
});

export async function saveDocuFirmaAutoRecharge(tenantSlug: string, input: z.input<typeof AutoRechargeSchema>) {
  try {
    const ctx = await requireActionContext(tenantSlug, { adminOnly: true, allowExpired: true });
    const row = await activeAccount(ctx.tenant.id);
    const parsed = AutoRechargeSchema.safeParse(input);
    if (!parsed.success) return { error: "El mínimo debe ser un número entre 0 y 1000 y hay que elegir un pack." } satisfies DocuFirmaActionError;
    const packs = await listPacks();
    if (!packs.some((p) => p.slug === parsed.data.pack && p.kind === parsed.data.kind)) return { error: "El pack no corresponde a este tipo de saldo." } satisfies DocuFirmaActionError;
    await getDocuFirma().partner.setAutoRecharge(row.docufirmaAccountId, parsed.data);
    await refreshAccountCache(ctx.tenant.id).catch(() => null);
    revalidateTenant(tenantSlug);
    return { success: true as const };
  } catch (err) {
    return fail(err, "No se pudo guardar la recarga automática");
  }
}

export async function saveDocuFirmaBehaviour(tenantSlug: string, input: { autoAcceptOnSigned: boolean; autoRejectOnDeclined: boolean }) {
  try {
    const ctx = await requireActionContext(tenantSlug, { adminOnly: true });
    await prisma.docuFirmaAccount.update({
      where: { tenantId: ctx.tenant.id },
      data: { autoAcceptOnSigned: !!input.autoAcceptOnSigned, autoRejectOnDeclined: !!input.autoRejectOnDeclined },
    });
    revalidateTenant(tenantSlug);
    return { success: true as const };
  } catch (err) {
    return fail(err, "No se pudieron guardar los ajustes");
  }
}

// ---------------------------------------------------------------------------
// Quotes → envelopes
// ---------------------------------------------------------------------------

/** Inline documents must stay under 3 MB; bigger PDFs go through the upload flow. */
const INLINE_MAX_BYTES = 3_000_000;

const SendSchema = z.object({
  firstName: z.string().trim().min(1, "Indica el nombre del firmante").max(80),
  lastName: z.string().trim().min(1, "Indica los apellidos del firmante").max(120),
  email: z.string().trim().email("Email del firmante no válido"),
  phone: z.string().trim().max(30).default(""),
  requireSms: z.boolean().default(false),
  inPerson: z.boolean().default(false),
  message: z.string().max(2000, "El mensaje es demasiado largo (máximo 2000 caracteres)").default(""),
  expiryDays: z.number().int().min(1).max(120).default(30),
  reminderDays: z.number().int().min(0).max(30).default(3),
});

async function createAndSend(api: ReturnType<ReturnType<typeof getDocuFirma>["account"]>, body: Omit<EnvelopeCreateInput, "documents" | "send">, pdf: Buffer, name: string): Promise<DocuFirmaEnvelope> {
  if (pdf.length <= INLINE_MAX_BYTES) {
    return api.createEnvelope({ ...body, documents: [{ name, content_base64: pdf.toString("base64") }], send: true });
  }
  // Large PDF: draft → signed upload URL (PUT) → complete → send.
  const draft = await api.createEnvelope({ ...body, send: false });
  try {
    const slot = await api.createUpload(draft.id, { name, size_bytes: pdf.length });
    const put = await fetch(httpsUrl(slot.uploadUrl), {
      method: slot.method,
      headers: { "Content-Type": "application/pdf", ...slot.headers },
      body: new Uint8Array(pdf),
      signal: AbortSignal.timeout(60_000),
    });
    if (!put.ok) throw new DocuFirmaError({ status: put.status, code: "upload_failed", message: "No se pudo subir el PDF a DocuFirma" });
    await api.completeUpload(draft.id, slot.id, { name });
    return await api.sendEnvelope(draft.id);
  } catch (err) {
    await api.deleteEnvelope(draft.id).catch(() => undefined);
    throw err;
  }
}

export async function sendQuoteForSignature(tenantSlug: string, quoteId: string, input: SendForSignatureInput) {
  try {
    const ctx = await requireActionContext(tenantSlug, { operation: "edit" });
    const tenantId = ctx.tenant.id;
    if (!isBillingInstalled(ctx.tenant)) return { error: "El módulo de Facturación no está instalado" } satisfies DocuFirmaActionError;
    const row = await activeAccount(tenantId);

    const parsed = SendSchema.safeParse(input);
    if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Revisa los datos del firmante" } satisfies DocuFirmaActionError;
    const v = parsed.data;
    const phone = v.phone ? normalizePhone(v.phone) : null;
    if (v.phone && !phone) return { error: `Teléfono no válido. ${DF.phoneHint}.` } satisfies DocuFirmaActionError;
    if (v.requireSms && !phone) return { error: "Para verificar con SMS indica el móvil del firmante." } satisfies DocuFirmaActionError;

    const inv = await loadPrintableDoc(tenantId, quoteId);
    if (!inv || inv.kind !== "QUOTE") return { error: "Presupuesto no encontrado" } satisfies DocuFirmaActionError;
    if (inv.status === "INVOICED") return { error: "Este presupuesto ya está facturado" } satisfies DocuFirmaActionError;
    if (inv.lines.length === 0) return { error: "Añade al menos un concepto al presupuesto antes de enviarlo a firmar." } satisfies DocuFirmaActionError;
    const active = await prisma.signatureRequest.findFirst({ where: { tenantId, invoiceId: inv.id, status: { in: ACTIVE_SIGNATURE_STATUSES } }, select: { id: true } });
    if (active) return { error: DF.activeRequestExists } satisfies DocuFirmaActionError;

    // Same data as the print view; drafts use the current issuer settings, which markQuoteSent freezes below.
    const filename = pdfFilename(inv);
    const number = inv.fullNumber ?? "borrador";
    const title = `Presupuesto ${number}${inv.clientName ? ` · ${inv.clientName}` : ""}`.slice(0, 200);
    const pdf = await renderDocumentPdf(await buildPrintData(inv), { title });

    const body = {
      title,
      message: v.message.trim() || undefined,
      locale: "es" as const,
      expiry_days: v.expiryDays,
      reminder_days: v.reminderDays,
      metadata: { quote_id: inv.id, quote_number: number.slice(0, 500), tenant_id: tenantId, source: "noticrm" },
      signers: [
        {
          first_name: v.firstName,
          last_name: v.lastName,
          email: v.email,
          ...(phone ? { phone } : {}),
          require_sms_otp: v.requireSms,
          delivery: v.inPerson ? ("in_person" as const) : ("email" as const),
        },
      ],
    };
    const check = EnvelopeCreateSchema.safeParse(body);
    if (!check.success) return { error: "Revisa los datos del firmante y el mensaje." } satisfies DocuFirmaActionError;

    const api = getDocuFirma().account(row.docufirmaAccountId);
    const env = await createAndSend(api, check.data, pdf, filename);

    // The envelope.sent webhook may have recorded it already: upsert by envelope id.
    const request = await prisma.signatureRequest.upsert({
      where: { envelopeId: env.id },
      create: {
        tenantId,
        invoiceId: inv.id,
        documentType: "QUOTE",
        docufirmaAccountId: row.docufirmaAccountId,
        envelopeId: env.id,
        title,
        createdById: ctx.userId,
        ...envelopeFields(env),
        lastEventAt: new Date(),
      },
      update: { createdById: ctx.userId, title },
    });
    await markQuoteSent(inv);
    await logDocActivity(inv, `envió el presupuesto ${number} a firmar a ${v.firstName} ${v.lastName} (${v.email}) con DocuFirma`, ctx.userId, request.id);
    // Reserved signatures changed: refresh the cached balance after answering.
    after(() => refreshAccountCache(tenantId).catch(() => undefined));

    let signingUrl: string | null = null;
    const signerId = env.signers[0]?.id;
    if (v.inPerson && signerId) {
      signingUrl = await api
        .signingUrl(env.id, signerId)
        .then((r) => (r.url && /^https:\/\//i.test(r.url) ? r.url : null))
        .catch(() => null);
    }
    revalidateTenant(tenantSlug);
    return { success: true as const, requestId: request.id, signingUrl };
  } catch (err) {
    return fail(err, "No se pudo enviar el presupuesto a firmar");
  }
}

async function loadRequest(tenantId: string, requestId: string) {
  const req = await prisma.signatureRequest.findFirst({ where: { id: requestId, tenantId } });
  if (!req) throw new ModuleError("Solicitud de firma no encontrada", "not_found");
  return req;
}

export async function remindSignature(tenantSlug: string, requestId: string) {
  try {
    const ctx = await requireActionContext(tenantSlug, { operation: "edit" });
    await activeAccount(ctx.tenant.id);
    const req = await loadRequest(ctx.tenant.id, requestId);
    if (!ACTIVE_SIGNATURE_STATUSES.includes(req.status)) return { error: docufirmaErrorMessage({ code: "not_active" }) } satisfies DocuFirmaActionError;
    try {
      await getDocuFirma().account(req.docufirmaAccountId).remind(req.envelopeId);
    } catch (err) {
      // 409 on remind = reminded less than an hour ago (or no longer active).
      if (err instanceof DocuFirmaError && err.status === 409 && !["not_active", "envelope_not_active"].includes(err.code))
        return { error: docufirmaErrorMessage({ code: "remind_too_soon" }), code: err.code } satisfies DocuFirmaActionError;
      throw err;
    }
    return { success: true as const };
  } catch (err) {
    return fail(err, "No se pudo enviar el recordatorio");
  }
}

export async function cancelSignature(tenantSlug: string, requestId: string) {
  try {
    const ctx = await requireActionContext(tenantSlug, { operation: "edit" });
    await activeAccount(ctx.tenant.id);
    const req = await loadRequest(ctx.tenant.id, requestId);
    if (!ACTIVE_SIGNATURE_STATUSES.includes(req.status)) return { error: docufirmaErrorMessage({ code: "not_cancelable" }) } satisfies DocuFirmaActionError;
    const env = await getDocuFirma().account(req.docufirmaAccountId).cancel(req.envelopeId);
    await applyEnvelopeUpdate(req, env, { actorId: ctx.userId });
    after(() => refreshAccountCache(ctx.tenant.id).catch(() => undefined));
    revalidateTenant(tenantSlug);
    return { success: true as const };
  } catch (err) {
    return fail(err, "No se pudo cancelar la solicitud de firma");
  }
}

export async function getSignatureEvents(tenantSlug: string, requestId: string) {
  try {
    const ctx = await requireActionContext(tenantSlug);
    await activeAccount(ctx.tenant.id);
    const req = await loadRequest(ctx.tenant.id, requestId);
    const events = await getDocuFirma().account(req.docufirmaAccountId).events(req.envelopeId);
    const signers = (Array.isArray(req.signers) ? req.signers : []) as unknown as SignerDTO[];
    return {
      success: true as const,
      events: events
        .map((e, i) => ({ key: `${i}`, label: eventLabel(e.type), at: e.at, who: e.signerName || e.signerEmail || null, description: e.description }))
        .sort((a, b) => (a.at ?? "").localeCompare(b.at ?? "")),
      signers: signers.map((s) => ({ name: s.name, email: s.email })),
    };
  } catch (err) {
    return fail(err, "No se pudo cargar el historial");
  }
}

export async function getInPersonSigningUrl(tenantSlug: string, requestId: string, signerId: string) {
  try {
    const ctx = await requireActionContext(tenantSlug, { operation: "edit" });
    await activeAccount(ctx.tenant.id);
    const req = await loadRequest(ctx.tenant.id, requestId);
    const signers = (Array.isArray(req.signers) ? req.signers : []) as unknown as SignerDTO[];
    if (!signers.some((s) => s.id === signerId)) return { error: "Firmante no encontrado" } satisfies DocuFirmaActionError;
    const { url } = await getDocuFirma().account(req.docufirmaAccountId).signingUrl(req.envelopeId, signerId);
    return { success: true as const, url: httpsUrl(url) };
  } catch (err) {
    return fail(err, "No se pudo obtener el enlace de firma");
  }
}

/** GET /envelopes/{id} → updates the status and, when completed, copies the signed files. */
export async function syncSignatureRequest(tenantSlug: string, requestId: string) {
  try {
    const ctx = await requireActionContext(tenantSlug);
    await activeAccount(ctx.tenant.id);
    let req = await loadRequest(ctx.tenant.id, requestId);
    const env = await getDocuFirma().account(req.docufirmaAccountId).getEnvelope(req.envelopeId);
    req = (await applyEnvelopeUpdate(req, env, { actorId: ctx.userId })).request;
    if (req.status === "completed" && !req.filesStoredAt) {
      const r = await storeSignedFiles(req.id);
      if (!r.ok && r.error !== "not_claimed") return { error: DF.filesError } satisfies DocuFirmaActionError;
    }
    revalidateTenant(tenantSlug);
    return { success: true as const, status: req.status };
  } catch (err) {
    return fail(err, "No se pudo actualizar el estado de la firma");
  }
}
