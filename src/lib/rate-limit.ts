import "server-only";

import { createHash } from "node:crypto";

// Fixed-window rate limiter for abuse-prone actions (login, register, password reset, AI chat,
// CSV import, outgoing email…).
//
// Storage:
// - Default: in-memory, per server instance, bounded (LRU eviction). On Vercel each warm function
//   instance keeps its own counters, so the effective limit is `limit × live instances`; Fluid
//   compute reuses instances heavily, so this still stops single-source brute force and scripted
//   abuse, but not a distributed attack.
// - Distributed (optional, no DB / no schema change): set UPSTASH_REDIS_REST_URL +
//   UPSTASH_REDIS_REST_TOKEN (or the KV_REST_API_URL / KV_REST_API_TOKEN pair the Vercel
//   marketplace integration creates) and every instance shares the same counters through the
//   Upstash REST API. Any Redis error falls back to the in-memory store (fail-open to the local
//   limiter, never fail-closed: an outage must not lock everybody out).
//
// Keys are hashed before storage, so neither store ever holds raw emails or IPs.

export type RateLimitRule = {
  /** Namespace of the counter, e.g. "login:ip". */
  name: string;
  /** Maximum hits allowed per window. */
  limit: number;
  windowMs: number;
};

export type RateLimitResult = {
  ok: boolean;
  /** Hits recorded in the current window (after this one, for `rateLimit`). */
  count: number;
  remaining: number;
  /** Milliseconds until the window resets (0 when allowed). */
  retryAfterMs: number;
};

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

/** Central catalogue so every caller uses the same numbers. */
export const RATE_LIMITS = {
  // Credentials login: only failures are counted (see recordLoginFailure in src/lib/auth.ts).
  loginIpEmail: { name: "login:ip-email", limit: 8, windowMs: 15 * MIN },
  loginEmail: { name: "login:email", limit: 30, windowMs: HOUR },
  loginIp: { name: "login:ip", limit: 60, windowMs: 15 * MIN },
  register: { name: "register:ip", limit: 10, windowMs: HOUR },
  resetRequestIp: { name: "reset-request:ip", limit: 10, windowMs: HOUR },
  resetRequestEmail: { name: "reset-request:email", limit: 5, windowMs: HOUR },
  resetSubmitIp: { name: "reset-submit:ip", limit: 20, windowMs: HOUR },
  inviteAccept: { name: "invite-accept:user", limit: 20, windowMs: HOUR },
  passwordChange: { name: "password-change:user", limit: 10, windowMs: 15 * MIN },
  // Cost / spam abuse (to be wired by the owners of those actions, see the security report).
  aiChatUser: { name: "ai-chat:user", limit: 20, windowMs: MIN },
  aiChatUserDaily: { name: "ai-chat:user-day", limit: 400, windowMs: DAY },
  csvImport: { name: "csv-import:user", limit: 10, windowMs: HOUR },
  emailSendUser: { name: "email-send:user", limit: 30, windowMs: HOUR },
  emailSendTenant: { name: "email-send:tenant", limit: 200, windowMs: DAY },
  // Connecting a mailbox logs in to a user-given server: not a credential-testing proxy.
  mailboxConnectUser: { name: "mailbox-connect:user", limit: 8, windowMs: HOUR },
  mailboxSyncUser: { name: "mailbox-sync:user", limit: 30, windowMs: HOUR },
  inviteSendTenant: { name: "invite-send:tenant", limit: 50, windowMs: DAY },
  // Public web form endpoint (/api/inbound/cf7/{token}), keyed by endpoint id.
  webFormEndpoint: { name: "webform:endpoint", limit: 30, windowMs: MIN },
  webFormEndpointDaily: { name: "webform:endpoint-day", limit: 1000, windowMs: DAY },
  // ChatGPT app: OAuth endpoints (by IP) and MCP tool calls (by user).
  oauthRegisterIp: { name: "oauth-register:ip", limit: 20, windowMs: HOUR },
  oauthTokenIp: { name: "oauth-token:ip", limit: 60, windowMs: 15 * MIN },
  mcpUser: { name: "mcp:user", limit: 60, windowMs: MIN },
  mcpUserDaily: { name: "mcp:user-day", limit: 3000, windowMs: DAY },
  // Help center "¿Te ha resultado útil?" votes (public, by IP).
  helpFeedbackIp: { name: "help-feedback:ip", limit: 30, windowMs: HOUR },
  // Public contact form (/contacto), by IP.
  contactFormIp: { name: "contact-form:ip", limit: 5, windowMs: HOUR },
  contactFormIpDaily: { name: "contact-form:ip-day", limit: 20, windowMs: DAY },
} as const satisfies Record<string, RateLimitRule>;

/* --------------------------------------------------------------------------
 * Stores
 * ------------------------------------------------------------------------ */

type Window = { count: number; resetAt: number };

export interface RateLimitStore {
  hit(key: string, windowMs: number, now: number): Promise<Window>;
  peek(key: string, now: number): Promise<Window | null>;
  reset(key: string): Promise<void>;
}

/** Bounded in-memory store: Map insertion order doubles as LRU order. */
export class MemoryStore implements RateLimitStore {
  private map = new Map<string, Window>();
  constructor(private maxKeys = 10_000) {}

  get size() {
    return this.map.size;
  }

  private live(key: string, now: number) {
    const w = this.map.get(key);
    if (!w) return null;
    if (w.resetAt <= now) {
      this.map.delete(key);
      return null;
    }
    return w;
  }

  async hit(key: string, windowMs: number, now: number) {
    const current = this.live(key, now);
    const next = current ? { count: current.count + 1, resetAt: current.resetAt } : { count: 1, resetAt: now + windowMs };
    this.map.delete(key); // move to the most-recently-used end
    this.map.set(key, next);
    while (this.map.size > this.maxKeys) {
      const oldest = this.map.keys().next().value;
      if (oldest === undefined) break;
      this.map.delete(oldest);
    }
    return next;
  }

  async peek(key: string, now: number) {
    return this.live(key, now);
  }

  async reset(key: string) {
    this.map.delete(key);
  }

  clear() {
    this.map.clear();
  }
}

/** Upstash Redis over its REST API (plain fetch: no extra dependency). */
export class UpstashStore implements RateLimitStore {
  constructor(
    private url: string,
    private token: string,
    private fetchImpl: typeof fetch = (...args) => fetch(...args)
  ) {}

  private async pipeline(commands: (string | number)[][]): Promise<unknown[]> {
    const res = await this.fetchImpl(`${this.url.replace(/\/$/, "")}/pipeline`, {
      method: "POST",
      headers: { Authorization: `Bearer ${this.token}`, "Content-Type": "application/json" },
      body: JSON.stringify(commands),
      cache: "no-store",
      signal: AbortSignal.timeout(1_500),
    });
    if (!res.ok) throw new Error(`upstash ${res.status}`);
    const rows = (await res.json()) as { result?: unknown; error?: string }[];
    return rows.map((r) => {
      if (r.error) throw new Error(`upstash: ${r.error}`);
      return r.result;
    });
  }

  async hit(key: string, windowMs: number, now: number) {
    // SET NX PX starts the window once; INCR keeps the TTL.
    const [, count, ttl] = await this.pipeline([
      ["SET", key, 0, "PX", windowMs, "NX"],
      ["INCR", key],
      ["PTTL", key],
    ]);
    const ms = Number(ttl);
    return { count: Number(count), resetAt: now + (ms > 0 ? ms : windowMs) };
  }

  async peek(key: string, now: number) {
    const [count, ttl] = await this.pipeline([
      ["GET", key],
      ["PTTL", key],
    ]);
    if (count === null || count === undefined) return null;
    const ms = Number(ttl);
    return { count: Number(count), resetAt: now + (ms > 0 ? ms : 0) };
  }

  async reset(key: string) {
    await this.pipeline([["DEL", key]]);
  }
}

const memory = new MemoryStore();
let remote: RateLimitStore | null | undefined;

function remoteStore(): RateLimitStore | null {
  if (remote !== undefined) return remote;
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  remote = url && token ? new UpstashStore(url, token) : null;
  return remote;
}

let warned = 0;
async function withStore<T>(fn: (s: RateLimitStore) => Promise<T>): Promise<T> {
  const r = remoteStore();
  if (r) {
    try {
      return await fn(r);
    } catch (err) {
      // Log at most once a minute: never the key (it may derive from an email).
      if (Date.now() - warned > MIN) {
        warned = Date.now();
        console.warn(`[rate-limit] remote store unavailable, using memory: ${(err as Error)?.message ?? "error"}`);
      }
    }
  }
  return fn(memory);
}

/* --------------------------------------------------------------------------
 * API
 * ------------------------------------------------------------------------ */

/** Development gets roomier limits so local QA/e2e runs don't lock themselves out. */
const factor = () => (process.env.NODE_ENV === "production" ? 1 : 5);
const effectiveLimit = (rule: RateLimitRule) => rule.limit * factor();

export function rateLimitKey(rule: RateLimitRule, id: string) {
  const digest = createHash("sha256").update(id.trim().toLowerCase()).digest("base64url").slice(0, 32);
  return `rl:${rule.name}:${digest}`;
}

function result(rule: RateLimitRule, w: Window | null, now: number, consumed: boolean): RateLimitResult {
  const limit = effectiveLimit(rule);
  const count = w?.count ?? 0;
  const ok = consumed ? count <= limit : count < limit;
  return { ok, count, remaining: Math.max(0, limit - count), retryAfterMs: ok || !w ? 0 : Math.max(0, w.resetAt - now) };
}

/** Records one hit for `id` and says whether it is still within the limit. */
export async function rateLimit(rule: RateLimitRule, id: string, now = Date.now()): Promise<RateLimitResult> {
  const w = await withStore((s) => s.hit(rateLimitKey(rule, id), rule.windowMs, now));
  return result(rule, w, now, true);
}

/** Checks without consuming (ok = another hit would be allowed). */
export async function peekRateLimit(rule: RateLimitRule, id: string, now = Date.now()): Promise<RateLimitResult> {
  const w = await withStore((s) => s.peek(rateLimitKey(rule, id), now));
  return result(rule, w, now, false);
}

export async function resetRateLimit(rule: RateLimitRule, id: string) {
  await withStore((s) => s.reset(rateLimitKey(rule, id)));
}

/** Checks several (rule, id) pairs at once: consumes all of them, fails if any is over. */
export async function rateLimitAll(checks: [RateLimitRule, string][], now = Date.now()) {
  const results = await Promise.all(checks.map(([rule, id]) => rateLimit(rule, id, now)));
  const blocked = results.filter((r) => !r.ok);
  return {
    ok: blocked.length === 0,
    retryAfterMs: blocked.reduce((max, r) => Math.max(max, r.retryAfterMs), 0),
  };
}

/** Generic, user-facing message (never says which counter tripped). */
export function rateLimitMessage(retryAfterMs = 0) {
  const minutes = Math.ceil(retryAfterMs / MIN);
  const when = minutes <= 1 ? "en un minuto" : minutes < 120 ? `en ${minutes} minutos` : "más tarde";
  return `Demasiados intentos. Vuelve a intentarlo ${when}.`;
}

/**
 * Best-effort client IP. On Vercel `x-real-ip` / `x-forwarded-for` are set by the edge and
 * can't be spoofed by the client; behind another proxy, make sure it overwrites them.
 */
export function clientIpFrom(h: Headers | null | undefined): string {
  if (!h) return "unknown";
  const real = h.get("x-real-ip")?.trim();
  if (real) return real;
  const fwd = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  return fwd || "unknown";
}

/** Client IP inside a server action / server component. */
export async function clientIp(): Promise<string> {
  try {
    const { headers } = await import("next/headers");
    return clientIpFrom(await headers());
  } catch {
    return "unknown";
  }
}

/** Test hook. */
export function __resetRateLimitStateForTests() {
  memory.clear();
  remote = undefined;
}
