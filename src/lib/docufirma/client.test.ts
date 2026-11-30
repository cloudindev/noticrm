import { describe, expect, it, vi } from "vitest";
import { createDocuFirmaClient } from "./client";
import { DocuFirmaError } from "./errors";

const KEY = "df_partner_test_key";
const BASE = "https://docufirma.test";

type Call = { url: string; init: RequestInit };

function mockFetch(responses: Array<{ status: number; body?: unknown; headers?: Record<string, string> } | Error>) {
  const calls: Call[] = [];
  const fn = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    const next = responses.shift();
    if (!next) throw new Error("unexpected fetch");
    if (next instanceof Error) throw next;
    return new Response(next.body === undefined ? null : typeof next.body === "string" ? next.body : JSON.stringify(next.body), {
      status: next.status,
      headers: { "content-type": "application/json", ...(next.headers ?? {}) },
    });
  });
  return { fn: fn as unknown as typeof fetch, calls };
}

const client = (f: typeof fetch) => createDocuFirmaClient({ apiUrl: `${BASE}/`, partnerKey: KEY, fetch: f, quiet: true });

const account = {
  id: "acc_1",
  object: "account",
  external_id: "tenant_1",
  email: "admin@acme.com",
  first_name: "Ana",
  last_name: "López",
  plan: { name: "Pro", active: false, status: null, current_period_end: null, cancel_at_period_end: false },
  signatures: { available: 5, reserved: 0 },
  sms: { available: 0 },
  auto_recharge: { signatures: { enabled: false, threshold: 0, pack: null }, sms: { enabled: false, threshold: 0, pack: null } },
};

describe("DocuFirma client", () => {
  it("calls the partner API with the bearer key, JSON body and no-store cache", async () => {
    const { fn, calls } = mockFetch([{ status: 201, body: account }]);
    const res = await client(fn).partner.createAccount({ external_id: "tenant_1", email: "admin@acme.com", first_name: "Ana", last_name: "López", locale: "es" });
    expect(res.created).toBe(true);
    expect(res.account.id).toBe("acc_1");
    expect(calls[0].url).toBe(`${BASE}/api/partner/v1/accounts`);
    const headers = calls[0].init.headers as Record<string, string>;
    expect(headers.Authorization).toBe(`Bearer ${KEY}`);
    expect(headers["Content-Type"]).toBe("application/json");
    expect(headers["DocuFirma-Account"]).toBeUndefined();
    expect(calls[0].init.method).toBe("POST");
    expect(calls[0].init.cache).toBe("no-store");
    expect(JSON.parse(String(calls[0].init.body))).toMatchObject({ external_id: "tenant_1" });
  });

  it("reports an existing account (200) as not created (idempotent)", async () => {
    const { fn } = mockFetch([{ status: 200, body: account }]);
    const res = await client(fn).partner.createAccount({ external_id: "tenant_1", email: "a@b.com", first_name: "A", last_name: "B" });
    expect(res.created).toBe(false);
  });

  it("sends the DocuFirma-Account header on API v1 calls", async () => {
    const env = { id: "env_1", object: "envelope", status: "sent", title: "P", verification_code: "DF-1", signers: [] };
    const { fn, calls } = mockFetch([{ status: 200, body: env }]);
    const res = await client(fn).account("acc_1").getEnvelope("env_1");
    expect(res.status).toBe("sent");
    expect(calls[0].url).toBe(`${BASE}/api/v1/envelopes/env_1`);
    expect((calls[0].init.headers as Record<string, string>)["DocuFirma-Account"]).toBe("acc_1");
  });

  it("parses API errors into DocuFirmaError with code, details and request id", async () => {
    const { fn } = mockFetch([
      {
        status: 402,
        body: { error: { code: "insufficient_credits", message: "Not enough signatures to send this envelope.", details: { needed: 3, available: 1 } } },
        headers: { "x-request-id": "req_123" },
      },
    ]);
    const err = await client(fn)
      .account("acc_1")
      .createEnvelope({ title: "P", signers: [{ first_name: "A", last_name: "B", email: "a@b.com" }], send: true })
      .catch((e) => e);
    expect(err).toBeInstanceOf(DocuFirmaError);
    expect(err).toMatchObject({ status: 402, code: "insufficient_credits", requestId: "req_123", details: { needed: 3, available: 1 } });
  });

  it("maps 409 email_in_use on account creation", async () => {
    const { fn } = mockFetch([{ status: 409, body: { error: { code: "email_in_use", message: "Email already has an account" } } }]);
    const err = await client(fn)
      .partner.createAccount({ external_id: "t", email: "a@b.com", first_name: "A", last_name: "B" })
      .catch((e) => e);
    expect(err).toMatchObject({ status: 409, code: "email_in_use" });
  });

  it("falls back to a status-derived code for non-JSON errors", async () => {
    const { fn } = mockFetch([{ status: 503, body: "<html>Service Unavailable</html>" }]);
    const err = await client(fn).partner.listPacks().catch((e) => e);
    expect(err).toMatchObject({ status: 503, code: "server_error" });
  });

  it("retries a GET once when rate limited with a short Retry-After", async () => {
    vi.useFakeTimers();
    try {
      const { fn, calls } = mockFetch([
        { status: 429, body: { error: { code: "rate_limited", message: "Too many" } }, headers: { "retry-after": "1" } },
        { status: 200, body: { data: [{ slug: "pack-25", kind: "signatures", credits: 25, price_cents: 1500, currency: "eur" }] } },
      ]);
      const p = client(fn).partner.listPacks();
      await vi.advanceTimersByTimeAsync(1000);
      const packs = await p;
      expect(calls).toHaveLength(2);
      expect(packs[0]).toMatchObject({ slug: "pack-25", kind: "signatures" });
    } finally {
      vi.useRealTimers();
    }
  });

  it("does not retry writes on 429", async () => {
    const { fn, calls } = mockFetch([{ status: 429, body: { error: { code: "rate_limited", message: "Too many" } }, headers: { "retry-after": "1" } }]);
    const err = await client(fn).partner.testWebhook().catch((e) => e);
    expect(err).toMatchObject({ status: 429, code: "rate_limited", retryAfter: 1 });
    expect(calls).toHaveLength(1);
  });

  it("drops unknown pack kinds instead of failing the catalogue", async () => {
    const { fn } = mockFetch([
      {
        status: 200,
        body: {
          data: [
            { slug: "sms-100", kind: "sms", credits: 100, price_cents: 900, currency: "eur" },
            { slug: "x", kind: "whatsapp", credits: 1, price_cents: 1, currency: "eur" },
          ],
        },
      },
    ]);
    expect(await client(fn).partner.listPacks()).toEqual([{ slug: "sms-100", kind: "sms", credits: 100, price_cents: 900, currency: "eur" }]);
  });

  it("turns unexpected response shapes into invalid_response", async () => {
    const { fn } = mockFetch([{ status: 200, body: { nope: true } }]);
    const err = await client(fn).partner.getAccount("acc_1").catch((e) => e);
    expect(err).toMatchObject({ status: 502, code: "invalid_response" });
  });

  it("turns aborted requests into timeout and network failures into network_error", async () => {
    const timeout = Object.assign(new Error("The operation was aborted due to timeout"), { name: "TimeoutError" });
    const a = mockFetch([timeout]);
    expect(await client(a.fn).partner.getAccount("acc_1").catch((e) => e)).toMatchObject({ code: "timeout", status: 0 });
    const b = mockFetch([new TypeError("fetch failed")]);
    expect(await client(b.fn).partner.getAccount("acc_1").catch((e) => e)).toMatchObject({ code: "network_error", status: 0 });
  });

  it("normalizes the files listing and keeps only entries with a URL", async () => {
    const { fn } = mockFetch([
      {
        status: 200,
        body: {
          data: [
            { type: "signed", url: "https://files.test/signed.pdf", name: "p.pdf" },
            { type: "evidence", download_url: "https://files.test/evidence.pdf" },
            { type: "timestamp" },
          ],
        },
      },
    ]);
    const files = await client(fn).account("acc_1").files("env_1");
    expect(files.map((f) => [f.type, f.url])).toEqual([
      ["signed", "https://files.test/signed.pdf"],
      ["evidence", "https://files.test/evidence.pdf"],
    ]);
  });

  it("encodes path segments", async () => {
    const { fn, calls } = mockFetch([{ status: 200, body: account }]);
    await client(fn).partner.getAccount("acc/../x");
    expect(calls[0].url).toBe(`${BASE}/api/partner/v1/accounts/acc%2F..%2Fx`);
  });
});
