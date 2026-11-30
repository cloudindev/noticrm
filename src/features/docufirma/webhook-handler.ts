import { AccountEventDataSchema, EnvelopeEventDataSchema, WebhookEventSchema, type DocuFirmaAccount, type DocuFirmaEnvelope, type DocuFirmaWebhookEvent } from "@/lib/docufirma/schemas";
import { verifyWebhookSignature } from "@/lib/docufirma/webhook-signature";

// DocuFirma webhook processing, independent from Next/Prisma so it can be unit-tested.
// The route handler (src/app/api/docufirma/webhook/route.ts) wires the Prisma-backed deps.

export type ClaimResult = "new" | "retry" | "duplicate";

/** Processed-events table (idempotency by event id; DocuFirma retries failed deliveries). */
export type WebhookEventStore = {
  claim(event: { id: string; type: string; accountId: string | null }): Promise<ClaimResult>;
  complete(id: string, outcome: string, tenantId: string | null): Promise<void>;
  fail(id: string, error: string): Promise<void>;
};

export type BackgroundTask = () => Promise<unknown>;

export type WebhookHandlers = {
  /** external_id → tenant, checking the stored docufirma_account_id matches account.id. */
  resolveTenant(account: { id: string; external_id?: string | null }): Promise<{ tenantId: string } | { mismatch: true } | null>;
  onEnvelope(input: { tenantId: string; accountId: string; type: string; envelope: DocuFirmaEnvelope; signerId: string | null; eventAt: Date | null }): Promise<{ outcome: string; background?: BackgroundTask[] }>;
  onAccountUpdated(input: { tenantId: string; account: DocuFirmaAccount; reason: string | null }): Promise<void>;
};

export type WebhookResult = { status: number; body: { received: boolean; outcome?: string; error?: string }; background: BackgroundTask[] };

const ENVELOPE_EVENTS = new Set(["envelope.sent", "envelope.signed", "envelope.completed", "envelope.declined", "envelope.expired", "envelope.canceled", "envelope.viewed"]);

const json = (status: number, body: WebhookResult["body"], background: BackgroundTask[] = []): WebhookResult => ({ status, body, background });

/** Verifies, parses and dispatches one delivery. Never throws: returns the HTTP answer. */
export async function handleWebhook(
  rawBody: string,
  signatureHeader: string | null,
  deps: { secret: string | null; store: WebhookEventStore; handlers: WebhookHandlers; now?: () => number; log?: (msg: string) => void }
): Promise<WebhookResult> {
  const log = deps.log ?? ((m: string) => console.warn(m));
  if (!deps.secret) return json(503, { received: false, error: "not_configured" });

  const check = verifyWebhookSignature(rawBody, signatureHeader, deps.secret, deps.now ? Math.floor(deps.now() / 1000) : undefined);
  if (!check.ok) return json(400, { received: false, error: `invalid_signature:${check.reason}` });

  let event: DocuFirmaWebhookEvent;
  try {
    const parsed = WebhookEventSchema.safeParse(JSON.parse(rawBody));
    if (!parsed.success) return json(400, { received: false, error: "invalid_event" });
    event = parsed.data;
  } catch {
    return json(400, { received: false, error: "invalid_json" });
  }

  let claim: ClaimResult;
  try {
    claim = await deps.store.claim({ id: event.id, type: event.type, accountId: event.account?.id ?? null });
  } catch (err) {
    log(`[docufirma] webhook ${event.id}: could not record event (${(err as Error)?.message ?? "error"})`);
    return json(500, { received: false, error: "store_unavailable" });
  }
  if (claim === "duplicate") return json(200, { received: true, outcome: "duplicate" });

  try {
    const { outcome, tenantId, background } = await dispatch(event, deps.handlers, log);
    await deps.store.complete(event.id, outcome, tenantId);
    return json(200, { received: true, outcome }, background);
  } catch (err) {
    const message = err instanceof Error ? err.message.slice(0, 300) : "error";
    log(`[docufirma] webhook ${event.id} (${event.type}) failed: ${message}`);
    await deps.store.fail(event.id, message).catch(() => undefined);
    // 5xx so DocuFirma retries the delivery.
    return json(500, { received: false, error: "processing_failed" });
  }
}

async function dispatch(event: DocuFirmaWebhookEvent, h: WebhookHandlers, log: (m: string) => void): Promise<{ outcome: string; tenantId: string | null; background: BackgroundTask[] }> {
  if (event.type === "ping") return { outcome: "pong", tenantId: null, background: [] };

  if (!event.account?.id) return { outcome: "ignored_no_account", tenantId: null, background: [] };
  const resolved = await h.resolveTenant(event.account);
  if (!resolved) return { outcome: "ignored_unknown_account", tenantId: null, background: [] };
  if ("mismatch" in resolved) {
    log(`[docufirma] webhook ${event.id}: account ${event.account.id} does not match the tenant's stored account`);
    return { outcome: "ignored_account_mismatch", tenantId: null, background: [] };
  }
  const { tenantId } = resolved;

  if (ENVELOPE_EVENTS.has(event.type)) {
    const data = EnvelopeEventDataSchema.safeParse(event.data);
    if (!data.success) return { outcome: "ignored_invalid_data", tenantId, background: [] };
    const r = await h.onEnvelope({
      tenantId,
      accountId: event.account.id,
      type: event.type,
      envelope: data.data.envelope,
      signerId: data.data.signer_id ?? null,
      eventAt: event.created_at ? new Date(event.created_at) : null,
    });
    return { outcome: r.outcome, tenantId, background: r.background ?? [] };
  }

  if (event.type === "account.updated") {
    const data = AccountEventDataSchema.safeParse(event.data);
    if (!data.success) return { outcome: "ignored_invalid_data", tenantId, background: [] };
    await h.onAccountUpdated({ tenantId, account: data.data.account, reason: data.data.reason ?? null });
    return { outcome: "account_updated", tenantId, background: [] };
  }

  return { outcome: "ignored_type", tenantId, background: [] };
}
