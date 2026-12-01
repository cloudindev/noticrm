import "server-only";

import type { z } from "zod";
import { docufirmaConfig } from "./config";
import { DocuFirmaError, errorFromResponse } from "./errors";
import {
  AccountListSchema,
  AccountSchema,
  CheckoutResponseSchema,
  EnvelopeSchema,
  EventsSchema,
  FilesSchema,
  PackListSchema,
  SigningUrlSchema,
  UploadSlotSchema,
  UrlResponseSchema,
  WebhookConfigSchema,
  type EnvelopeCreateInput,
} from "./schemas";

// Typed DocuFirma client (server-only). Adds the partner headers, parses errors into
// DocuFirmaError { status, code, message, details, requestId } and never caches.
// Logs carry method, path, status, code and X-Request-Id only: never keys, secrets or PDF content.

export type ClientConfig = {
  apiUrl: string;
  partnerKey: string;
  /** Injected in tests; defaults to the global fetch. */
  fetch?: typeof fetch;
  timeoutMs?: number;
  /** Silences error logs (tests). */
  quiet?: boolean;
};

type RequestOpts = {
  account?: string;
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined | null>;
  timeoutMs?: number;
};

const DEFAULT_TIMEOUT_MS = 15_000;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function createDocuFirmaClient(cfg: ClientConfig) {
  const doFetch = cfg.fetch ?? ((...args: Parameters<typeof fetch>) => fetch(...args));
  const base = cfg.apiUrl.replace(/\/+$/, "");

  async function request<S extends z.ZodTypeAny>(
    api: "partner" | "v1",
    method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
    path: string,
    schema: S | null,
    opts: RequestOpts = {},
    attempt = 0
  ): Promise<{ data: z.infer<S>; status: number; requestId: string | null }> {
    const prefix = api === "partner" ? "/api/partner/v1" : "/api/v1";
    const url = new URL(`${base}${prefix}${path}`);
    for (const [k, v] of Object.entries(opts.query ?? {})) if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, String(v));

    const headers: Record<string, string> = {
      Authorization: `Bearer ${cfg.partnerKey}`,
      Accept: "application/json",
    };
    if (opts.body !== undefined) headers["Content-Type"] = "application/json";
    if (opts.account) headers["DocuFirma-Account"] = opts.account;

    let res: Response;
    try {
      res = await doFetch(url, {
        method,
        headers,
        body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
        cache: "no-store",
        signal: AbortSignal.timeout(opts.timeoutMs ?? cfg.timeoutMs ?? DEFAULT_TIMEOUT_MS),
      });
    } catch (err) {
      const timeout = err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError");
      const e = new DocuFirmaError({ status: 0, code: timeout ? "timeout" : "network_error", message: timeout ? "Timeout" : "Network error" });
      if (!cfg.quiet) console.warn(`[docufirma] ${method} ${prefix}${path} → ${e.code}`);
      throw e;
    }

    const requestId = res.headers.get("x-request-id");
    const text = await res.text();

    if (!res.ok) {
      const e = errorFromResponse(res.status, text, res.headers);
      // One polite retry for reads that hit the rate limit with a short Retry-After.
      if (res.status === 429 && method === "GET" && attempt === 0 && (e.retryAfter ?? 99) <= 3) {
        await sleep((e.retryAfter ?? 1) * 1000);
        return request(api, method, path, schema, opts, attempt + 1);
      }
      if (!cfg.quiet) console.warn(`[docufirma] ${method} ${prefix}${path} → ${res.status} ${e.code} (request ${requestId ?? "-"})`);
      throw e;
    }

    if (!schema) return { data: null as z.infer<S>, status: res.status, requestId };
    let json: unknown = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = undefined;
    }
    const parsed = schema.safeParse(json);
    if (!parsed.success) {
      if (!cfg.quiet) console.warn(`[docufirma] ${method} ${prefix}${path} → unexpected response shape (request ${requestId ?? "-"})`);
      throw new DocuFirmaError({ status: 502, code: "invalid_response", message: "Unexpected response from DocuFirma", requestId });
    }
    return { data: parsed.data, status: res.status, requestId };
  }

  const enc = encodeURIComponent;

  const partner = {
    /** 201 when created, 200 when that external_id already existed (idempotent). 409 email_in_use. */
    async createAccount(body: {
      external_id: string;
      email: string;
      first_name: string;
      last_name: string;
      company_name?: string;
      tax_id?: string;
      locale?: "es" | "en";
    }) {
      const r = await request("partner", "POST", "/accounts", AccountSchema, { body });
      return { account: r.data, created: r.status === 201 };
    },
    async listAccounts(query: { external_id?: string; limit?: number; starting_after?: string } = {}) {
      return (await request("partner", "GET", "/accounts", AccountListSchema, { query })).data;
    },
    async getAccount(id: string) {
      return (await request("partner", "GET", `/accounts/${enc(id)}`, AccountSchema)).data;
    },
    async updateAccount(id: string, body: { first_name?: string; last_name?: string; company_name?: string; tax_id?: string; locale?: "es" | "en" }) {
      return (await request("partner", "PATCH", `/accounts/${enc(id)}`, AccountSchema, { body })).data;
    },
    /** Deletes the DocuFirma account completely (envelopes and files included). */
    async deleteAccount(id: string) {
      await request("partner", "DELETE", `/accounts/${enc(id)}`, null);
    },
    /**
     * Stripe Checkout in DocuFirma's account. Send `ui_mode: "embedded"` + `return_url` to get
     * `{ mode: "embedded", clientSecret, publishableKey, sessionId }`; servers without embedded support
     * ignore those fields and still use success_url/cancel_url → `{ mode: "redirect", url }`.
     */
    async createCheckout(
      id: string,
      body: ({ type: "subscription" } | { type: "pack"; pack: string }) & {
        success_url: string;
        cancel_url: string;
        ui_mode?: "embedded";
        return_url?: string;
      }
    ) {
      return (await request("partner", "POST", `/accounts/${enc(id)}/checkout`, CheckoutResponseSchema, { body })).data;
    },
    async createBillingPortal(id: string, body: { return_url: string }) {
      return (await request("partner", "POST", `/accounts/${enc(id)}/billing-portal`, UrlResponseSchema, { body })).data;
    },
    async setAutoRecharge(id: string, body: { kind: "signatures" | "sms"; enabled: boolean; threshold: number; pack: string }) {
      return (await request("partner", "PUT", `/accounts/${enc(id)}/auto-recharge`, null, { body })).data;
    },
    async listPacks() {
      return (await request("partner", "GET", "/packs", PackListSchema)).data.data;
    },
    async getWebhook() {
      return (await request("partner", "GET", "/webhook", WebhookConfigSchema)).data;
    },
    /** The first time it returns `secret` (dfwh_…): show it once, never log it. */
    async putWebhook(body: { url: string }) {
      return (await request("partner", "PUT", "/webhook", WebhookConfigSchema, { body })).data;
    },
    async deleteWebhook() {
      await request("partner", "DELETE", "/webhook", null);
    },
    async rotateWebhookSecret() {
      return (await request("partner", "POST", "/webhook/rotate-secret", WebhookConfigSchema)).data;
    },
    async testWebhook() {
      await request("partner", "POST", "/webhook/test", null);
    },
  };

  /** API v1 calls on behalf of one DocuFirma account (DocuFirma-Account header). */
  function account(accountId: string) {
    const o = { account: accountId };
    return {
      async get() {
        return (await request("v1", "GET", "/account", AccountSchema.partial({ id: true }), o)).data;
      },
      async createEnvelope(body: EnvelopeCreateInput) {
        // Inline documents can weigh up to 3 MB (≈4 MB of base64): give the upload more time.
        return (await request("v1", "POST", "/envelopes", EnvelopeSchema, { ...o, body, timeoutMs: 45_000 })).data;
      },
      async getEnvelope(id: string) {
        return (await request("v1", "GET", `/envelopes/${enc(id)}`, EnvelopeSchema, o)).data;
      },
      async sendEnvelope(id: string) {
        return (await request("v1", "POST", `/envelopes/${enc(id)}/send`, EnvelopeSchema, o)).data;
      },
      async deleteEnvelope(id: string) {
        await request("v1", "DELETE", `/envelopes/${enc(id)}`, null, o);
      },
      async createUpload(id: string, body: { name: string; size_bytes: number }) {
        return (await request("v1", "POST", `/envelopes/${enc(id)}/uploads`, UploadSlotSchema, { ...o, body })).data;
      },
      async completeUpload(id: string, uploadId: string, body: { name: string }) {
        await request("v1", "POST", `/envelopes/${enc(id)}/uploads/${enc(uploadId)}/complete`, null, { ...o, body, timeoutMs: 45_000 });
      },
      async remind(id: string) {
        await request("v1", "POST", `/envelopes/${enc(id)}/remind`, null, o);
      },
      async cancel(id: string) {
        return (await request("v1", "POST", `/envelopes/${enc(id)}/cancel`, EnvelopeSchema, o)).data;
      },
      async files(id: string) {
        return (await request("v1", "GET", `/envelopes/${enc(id)}/files`, FilesSchema, o)).data;
      },
      async events(id: string) {
        return (await request("v1", "GET", `/envelopes/${enc(id)}/events`, EventsSchema, o)).data;
      },
      async signingUrl(id: string, signerId: string) {
        return (await request("v1", "POST", `/envelopes/${enc(id)}/signers/${enc(signerId)}/signing-url`, SigningUrlSchema, o)).data;
      },
    };
  }

  return { partner, account };
}

export type DocuFirmaClient = ReturnType<typeof createDocuFirmaClient>;

/** Client built from the environment. Throws DocuFirmaError("not_configured") when the partner key is missing. */
export function getDocuFirma(): DocuFirmaClient {
  const { apiUrl, partnerKey } = docufirmaConfig();
  if (!partnerKey) throw new DocuFirmaError({ status: 0, code: "not_configured", message: "DOCUFIRMA_PARTNER_KEY is not set" });
  return createDocuFirmaClient({ apiUrl, partnerKey });
}
