import { describe, expect, it, vi } from "vitest";
import { signatureHeader } from "@/lib/docufirma/webhook-signature";
import { handleWebhook, type ClaimResult, type WebhookEventStore, type WebhookHandlers } from "./webhook-handler";

const SECRET = "dfwh_test_secret";
const NOW_MS = 1_796_000_000_000;
const now = () => NOW_MS;
const t = Math.floor(NOW_MS / 1000);

/** In-memory processed-events table with the same semantics as the Prisma store. */
function memoryStore() {
  const rows = new Map<string, { processedAt: number | null; outcome?: string; error?: string }>();
  const store: WebhookEventStore = {
    async claim({ id }): Promise<ClaimResult> {
      const row = rows.get(id);
      if (!row) {
        rows.set(id, { processedAt: null });
        return "new";
      }
      return row.processedAt ? "duplicate" : "retry";
    },
    async complete(id, outcome) {
      rows.set(id, { processedAt: Date.now(), outcome });
    },
    async fail(id, error) {
      rows.set(id, { ...(rows.get(id) ?? { processedAt: null }), error });
    },
  };
  return { store, rows };
}

const envelope = (status: string) => ({
  id: "6c36f47e-86d5-4693-b4f5-c5da17f37621",
  object: "envelope",
  status,
  title: "Presupuesto P2026-0042",
  verification_code: "DF-7K2M-9QXA",
  signers: [{ id: "s1", object: "signer", first_name: "Pablo", last_name: "García", email: "pablo@cliente.com", status: status === "completed" ? "signed" : "sent" }],
  metadata: { quote_id: "q1", tenant_id: "tenant_1" },
});

const event = (over: Record<string, unknown> = {}) => ({
  id: "evt_1",
  object: "event",
  type: "envelope.completed",
  created_at: "2026-11-30T10:00:00Z",
  account: { id: "acc_1", external_id: "tenant_1" },
  data: { envelope: envelope("completed") },
  ...over,
});

function handlers(over: Partial<WebhookHandlers> = {}) {
  const h: WebhookHandlers = {
    resolveTenant: vi.fn(async (a) => (a.id === "acc_1" && a.external_id === "tenant_1" ? { tenantId: "tenant_1" } : a.external_id === "tenant_1" ? { mismatch: true as const } : null)),
    onEnvelope: vi.fn(async ({ envelope: env }) => ({ outcome: `status_${env.status}`, background: env.status === "completed" ? [async () => "download"] : [] })),
    onAccountUpdated: vi.fn(async () => undefined),
    ...over,
  };
  return h;
}

const deliver = (body: unknown, deps: { store: WebhookEventStore; handlers: WebhookHandlers; secret?: string | null; header?: string }) => {
  const raw = JSON.stringify(body);
  return handleWebhook(raw, deps.header ?? signatureHeader(SECRET, t, raw), {
    secret: deps.secret === undefined ? SECRET : deps.secret,
    store: deps.store,
    handlers: deps.handlers,
    now,
    log: () => undefined,
  });
};

describe("handleWebhook", () => {
  it("processes a signed envelope event and schedules the file download in background", async () => {
    const { store } = memoryStore();
    const h = handlers();
    const res = await deliver(event(), { store, handlers: h });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ received: true, outcome: "status_completed" });
    expect(h.onEnvelope).toHaveBeenCalledTimes(1);
    expect(vi.mocked(h.onEnvelope).mock.calls[0][0]).toMatchObject({ tenantId: "tenant_1", accountId: "acc_1", type: "envelope.completed" });
    expect(res.background).toHaveLength(1);
  });

  it("is idempotent by event id: a redelivery is acknowledged without reprocessing", async () => {
    const { store } = memoryStore();
    const h = handlers();
    const first = await deliver(event(), { store, handlers: h });
    const second = await deliver(event(), { store, handlers: h });
    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(second.body.outcome).toBe("duplicate");
    expect(second.background).toHaveLength(0);
    expect(h.onEnvelope).toHaveBeenCalledTimes(1);
  });

  it("answers 5xx when processing fails and processes the retry", async () => {
    const { store, rows } = memoryStore();
    let calls = 0;
    const h = handlers({
      onEnvelope: vi.fn(async () => {
        calls++;
        if (calls === 1) throw new Error("db down");
        return { outcome: "status_completed" };
      }),
    });
    const first = await deliver(event(), { store, handlers: h });
    expect(first.status).toBe(500);
    expect(rows.get("evt_1")?.error).toBe("db down");
    const retry = await deliver(event(), { store, handlers: h });
    expect(retry.status).toBe(200);
    expect(retry.body.outcome).toBe("status_completed");
    const third = await deliver(event(), { store, handlers: h });
    expect(third.body.outcome).toBe("duplicate");
    expect(calls).toBe(2);
  });

  it("rejects bad signatures with 400 before touching the store", async () => {
    const { store, rows } = memoryStore();
    const h = handlers();
    const res = await deliver(event(), { store, handlers: h, header: signatureHeader("dfwh_wrong", t, "{}") });
    expect(res.status).toBe(400);
    expect(rows.size).toBe(0);
    expect(h.onEnvelope).not.toHaveBeenCalled();
  });

  it("rejects expired signatures with 400", async () => {
    const { store } = memoryStore();
    const raw = JSON.stringify(event());
    const res = await handleWebhook(raw, signatureHeader(SECRET, t - 600, raw), { secret: SECRET, store, handlers: handlers(), now, log: () => undefined });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe("invalid_signature:expired");
  });

  it("answers 503 when the webhook secret is not configured", async () => {
    const { store } = memoryStore();
    const res = await deliver(event(), { store, handlers: handlers(), secret: null });
    expect(res.status).toBe(503);
  });

  it("rejects malformed events with 400", async () => {
    const { store } = memoryStore();
    const res = await deliver({ hello: "world" }, { store, handlers: handlers() });
    expect(res.status).toBe(400);
  });

  it("acknowledges ping events", async () => {
    const { store } = memoryStore();
    const res = await deliver({ id: "evt_ping", object: "event", type: "ping", created_at: "2026-11-30T10:00:00Z", data: {} }, { store, handlers: handlers() });
    expect(res.status).toBe(200);
    expect(res.body.outcome).toBe("pong");
  });

  it("ignores (200) events whose account does not match the tenant's stored account", async () => {
    const { store } = memoryStore();
    const h = handlers();
    const res = await deliver(event({ account: { id: "acc_other", external_id: "tenant_1" } }), { store, handlers: h });
    expect(res.status).toBe(200);
    expect(res.body.outcome).toBe("ignored_account_mismatch");
    expect(h.onEnvelope).not.toHaveBeenCalled();
  });

  it("ignores unknown accounts", async () => {
    const { store } = memoryStore();
    const res = await deliver(event({ account: { id: "acc_x", external_id: "tenant_x" } }), { store, handlers: handlers() });
    expect(res.body.outcome).toBe("ignored_unknown_account");
  });

  it("refreshes plan and balances on account.updated", async () => {
    const { store } = memoryStore();
    const h = handlers();
    const account = { id: "acc_1", object: "account", external_id: "tenant_1", plan: { name: "Pro", active: true, status: "active" }, signatures: { available: 25, reserved: 1 }, sms: { available: 100 } };
    const res = await deliver(event({ id: "evt_acc", type: "account.updated", data: { account, reason: "subscription" } }), { store, handlers: h });
    expect(res.body.outcome).toBe("account_updated");
    expect(vi.mocked(h.onAccountUpdated).mock.calls[0][0]).toMatchObject({ tenantId: "tenant_1", reason: "subscription", account: { signatures: { available: 25 } } });
  });
});
