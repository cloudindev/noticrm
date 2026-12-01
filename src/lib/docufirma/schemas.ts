// Zod schemas for the DocuFirma responses NotiCRM relies on.
// Based on https://docufirma.es/api/v1/openapi.json and the partner API contract.
// Schemas are deliberately lenient (nullish / catch) so that additive API changes never break us,
// while the fields we actually use are type-checked.
import { z } from "zod";

const str = z.string().nullish();
const int = z.number().int().nullish();
/** ISO date string or unix seconds → ISO string (or null). */
const dateish = z
  .union([z.string(), z.number()])
  .nullish()
  .transform((v) => {
    if (v === null || v === undefined || v === "") return null;
    const d = typeof v === "number" ? new Date(v * 1000) : new Date(v);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  });

// ---------------------------------------------------------------------------
// Partner API
// ---------------------------------------------------------------------------

export const AutoRechargeEntrySchema = z.object({
  enabled: z.boolean().catch(false),
  threshold: z.number().nullish(),
  pack: str,
});

export const AccountSchema = z.object({
  id: z.string().min(1),
  object: str,
  external_id: str,
  email: str,
  first_name: str,
  last_name: str,
  company_name: str,
  tax_id: str,
  locale: str,
  created_at: dateish,
  plan: z
    .object({
      name: str,
      active: z.boolean().catch(false),
      status: str,
      current_period_end: dateish,
      cancel_at_period_end: z.boolean().nullish(),
    })
    .nullish(),
  signatures: z.object({ available: int, reserved: int }).nullish(),
  sms: z.object({ available: int }).nullish(),
  auto_recharge: z
    .object({
      signatures: AutoRechargeEntrySchema.nullish(),
      sms: AutoRechargeEntrySchema.nullish(),
    })
    .nullish(),
});
export type DocuFirmaAccount = z.infer<typeof AccountSchema>;

export const AccountListSchema = z.object({
  object: str,
  data: z.array(AccountSchema),
  has_more: z.boolean().catch(false),
});

export const PackSchema = z.object({
  slug: z.string().min(1),
  kind: z.enum(["signatures", "sms"]),
  credits: z.number(),
  price_cents: z.number(),
  currency: z.string().default("eur"),
});
export type DocuFirmaPack = z.infer<typeof PackSchema>;

/** Unknown pack kinds are dropped instead of failing the whole list. */
export const PackListSchema = z
  .object({ data: z.array(z.unknown()) })
  .transform((v) => ({ data: v.data.flatMap((p) => { const r = PackSchema.safeParse(p); return r.success ? [r.data] : []; }) }));

export const UrlResponseSchema = z.object({ url: z.string().url() });

/** Stripe publishable key of DocuFirma's account (the only Stripe credential that may reach the browser). */
export const PUBLISHABLE_KEY_RE = /^pk_(live|test)_[A-Za-z0-9]+$/;

/**
 * POST /accounts/{id}/checkout. With `ui_mode: "embedded"` DocuFirma answers
 * `{ client_secret, publishable_key, session_id }` (Stripe Embedded Checkout shown inside NotiCRM);
 * a server that doesn't support it yet answers `{ url }` (hosted Checkout, redirect).
 * The embedded shape wins when both are present; an invalid publishable key falls back to `url`.
 */
export const CheckoutResponseSchema = z.union([
  z
    .object({ client_secret: z.string().min(1).max(500), publishable_key: z.string().regex(PUBLISHABLE_KEY_RE), session_id: z.string().min(1).max(500) })
    .transform((v) => ({ mode: "embedded" as const, clientSecret: v.client_secret, publishableKey: v.publishable_key, sessionId: v.session_id })),
  UrlResponseSchema.transform((v) => ({ mode: "redirect" as const, url: v.url })),
]);
export type DocuFirmaCheckout = z.infer<typeof CheckoutResponseSchema>;

export const WebhookConfigSchema = z.object({
  url: str,
  secret: str,
  enabled: z.boolean().nullish(),
  created_at: dateish,
});

// ---------------------------------------------------------------------------
// API v1 (on behalf of an account)
// ---------------------------------------------------------------------------

export const SIGNER_STATUSES = ["pending", "sent", "viewed", "signed", "declined"] as const;
export const ENVELOPE_STATUSES = ["draft", "sent", "viewed", "completed", "declined", "expired", "canceled"] as const;
export type EnvelopeStatus = (typeof ENVELOPE_STATUSES)[number];

export const SignerSchema = z.object({
  id: z.string(),
  first_name: str,
  last_name: str,
  email: str,
  order: int,
  status: z.string().catch("pending"),
  delivery: str,
  phone: str,
  require_sms_otp: z.boolean().nullish(),
  sent_at: dateish,
  viewed_at: dateish,
  signed_at: dateish,
  declined_at: dateish,
  decline_reason: str,
});
export type DocuFirmaSigner = z.infer<typeof SignerSchema>;

export const EnvelopeSchema = z.object({
  id: z.string().min(1),
  object: str,
  status: z.string(),
  title: str,
  message: str,
  locale: str,
  verification_code: str,
  created_at: dateish,
  sent_at: dateish,
  expires_at: dateish,
  completed_at: dateish,
  declined_at: dateish,
  expired_at: dateish,
  canceled_at: dateish,
  signers: z.array(SignerSchema).catch([]).default([]),
  metadata: z.record(z.string(), z.unknown()).nullish(),
});
export type DocuFirmaEnvelope = z.infer<typeof EnvelopeSchema>;

const FileItemSchema = z
  .object({
    type: z.string(),
    url: z.string().optional(),
    download_url: z.string().optional(),
    name: str,
    document_id: str,
    expires_at: dateish,
  })
  .transform((f) => ({ type: f.type, url: f.url ?? f.download_url ?? "", name: f.name ?? null, documentId: f.document_id ?? null }));

/** GET /envelopes/{id}/files — accepts `{ data: [...] }`, `{ files: [...] }` or a bare array. */
export const FilesSchema = z
  .union([z.object({ data: z.array(FileItemSchema) }), z.object({ files: z.array(FileItemSchema) }), z.array(FileItemSchema)])
  .transform((v) => (Array.isArray(v) ? v : "data" in v ? v.data : v.files).filter((f) => f.url));
export type DocuFirmaFile = z.infer<typeof FilesSchema>[number];

const EventItemSchema = z
  .object({
    id: str,
    type: z.string().optional(),
    event: z.string().optional(),
    created_at: dateish,
    occurred_at: dateish,
    signer_id: str,
    signer_email: str,
    description: str,
    message: str,
    ip: str,
    actor: z.unknown().optional(),
    signer: z.object({ email: str, first_name: str, last_name: str }).nullish(),
  })
  .transform((e) => ({
    id: e.id ?? null,
    type: e.type ?? e.event ?? "event",
    at: e.created_at ?? e.occurred_at ?? null,
    signerEmail: e.signer?.email ?? e.signer_email ?? null,
    signerName: e.signer ? [e.signer.first_name, e.signer.last_name].filter(Boolean).join(" ") || null : null,
    description: e.description ?? e.message ?? null,
    ip: e.ip ?? null,
  }));

/** GET /envelopes/{id}/events — `{ data: [...] }` or a bare array. */
export const EventsSchema = z
  .union([z.object({ data: z.array(EventItemSchema) }), z.array(EventItemSchema)])
  .transform((v) => (Array.isArray(v) ? v : v.data));
export type DocuFirmaEnvelopeEvent = z.infer<typeof EventsSchema>[number];

export const UploadSlotSchema = z
  .object({ id: z.string(), upload_url: z.string().optional(), url: z.string().optional(), method: str, headers: z.record(z.string(), z.string()).nullish() })
  .transform((u) => ({ id: u.id, uploadUrl: u.upload_url ?? u.url ?? "", method: u.method || "PUT", headers: u.headers ?? {} }));

export const SigningUrlSchema = z
  .object({ url: z.string().optional(), signing_url: z.string().optional() })
  .transform((v) => ({ url: v.url ?? v.signing_url ?? "" }));

// ---------------------------------------------------------------------------
// Webhook events
// ---------------------------------------------------------------------------

export const WebhookEventSchema = z.object({
  id: z.string().min(1),
  object: str,
  type: z.string().min(1),
  created_at: dateish,
  account: z.object({ id: z.string(), external_id: str }).nullish(),
  data: z.unknown().optional(),
});
export type DocuFirmaWebhookEvent = z.infer<typeof WebhookEventSchema>;

export const EnvelopeEventDataSchema = z.object({ envelope: EnvelopeSchema, signer_id: str });
export const AccountEventDataSchema = z.object({ account: AccountSchema, reason: str });

// ---------------------------------------------------------------------------
// Request bodies (what NotiCRM sends)
// ---------------------------------------------------------------------------

/** metadata: max 20 keys matching [A-Za-z0-9_.-]{1,40}, values ≤ 500 chars. */
export const MetadataSchema = z
  .record(z.string().regex(/^[A-Za-z0-9_.-]{1,40}$/), z.string().max(500))
  .refine((m) => Object.keys(m).length <= 20, "Máximo 20 claves de metadata");

export const PHONE_RE = /^\+[1-9]\d{6,14}$/;

export const SignerInputSchema = z
  .object({
    first_name: z.string().trim().min(1).max(80),
    last_name: z.string().trim().min(1).max(120),
    email: z.string().trim().email(),
    phone: z.string().trim().regex(PHONE_RE).optional(),
    require_sms_otp: z.boolean().optional(),
    delivery: z.enum(["email", "in_person"]).optional(),
  })
  .refine((s) => !s.require_sms_otp || !!s.phone, { message: "El SMS requiere teléfono", path: ["phone"] });

export const EnvelopeCreateSchema = z.object({
  title: z.string().trim().min(1).max(200),
  message: z.string().max(2000).optional(),
  locale: z.enum(["es", "en"]).optional(),
  sequential: z.boolean().optional(),
  expiry_days: z.number().int().min(1).max(120).optional(),
  reminder_days: z.number().int().min(0).max(30).optional(),
  metadata: MetadataSchema.optional(),
  signers: z.array(SignerInputSchema).min(1).max(10),
  documents: z.array(z.object({ name: z.string().min(1), content_base64: z.string().min(1) })).max(10).optional(),
  send: z.boolean().optional(),
});
export type EnvelopeCreateInput = z.infer<typeof EnvelopeCreateSchema>;
