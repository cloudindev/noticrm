import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  MemoryStore,
  RATE_LIMITS,
  UpstashStore,
  __resetRateLimitStateForTests,
  clientIpFrom,
  peekRateLimit,
  rateLimit,
  rateLimitAll,
  rateLimitKey,
  rateLimitMessage,
  resetRateLimit,
  type RateLimitRule,
} from "./rate-limit";

const RULE: RateLimitRule = { name: "test", limit: 3, windowMs: 60_000 };

describe("rate limiter (memory store)", () => {
  beforeEach(() => {
    vi.stubEnv("NODE_ENV", "production"); // factor 1: exact limits
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
    vi.stubEnv("KV_REST_API_URL", "");
    __resetRateLimitStateForTests();
  });
  afterEach(() => vi.unstubAllEnvs());

  it("allows up to the limit and blocks after it, with retryAfter", async () => {
    const t = 1_000_000;
    expect((await rateLimit(RULE, "a", t)).ok).toBe(true);
    expect((await rateLimit(RULE, "a", t + 1)).ok).toBe(true);
    const third = await rateLimit(RULE, "a", t + 2);
    expect(third).toMatchObject({ ok: true, count: 3, remaining: 0 });
    const fourth = await rateLimit(RULE, "a", t + 10_000);
    expect(fourth.ok).toBe(false);
    expect(fourth.retryAfterMs).toBe(50_000);
  });

  it("starts a fresh window once the previous one expires", async () => {
    const t = 2_000_000;
    for (let i = 0; i < 4; i++) await rateLimit(RULE, "b", t);
    expect((await rateLimit(RULE, "b", t + 59_999)).ok).toBe(false);
    expect(await rateLimit(RULE, "b", t + 60_000)).toMatchObject({ ok: true, count: 1 });
  });

  it("keeps counters separate per id and per rule", async () => {
    const t = 3_000_000;
    for (let i = 0; i < 3; i++) await rateLimit(RULE, "c", t);
    expect((await rateLimit(RULE, "c", t)).ok).toBe(false);
    expect((await rateLimit(RULE, "d", t)).ok).toBe(true);
    expect((await rateLimit({ ...RULE, name: "other" }, "c", t)).ok).toBe(true);
  });

  it("treats ids case-insensitively (emails) and never stores them raw", () => {
    expect(rateLimitKey(RULE, "Eva@Example.com ")).toBe(rateLimitKey(RULE, "eva@example.com"));
    expect(rateLimitKey(RULE, "eva@example.com")).not.toContain("eva");
  });

  it("peek does not consume; reset clears", async () => {
    const t = 4_000_000;
    for (let i = 0; i < 2; i++) await rateLimit(RULE, "e", t);
    expect((await peekRateLimit(RULE, "e", t)).ok).toBe(true);
    expect((await peekRateLimit(RULE, "e", t)).count).toBe(2);
    await rateLimit(RULE, "e", t);
    expect((await peekRateLimit(RULE, "e", t)).ok).toBe(false); // another hit would exceed
    await resetRateLimit(RULE, "e");
    expect(await peekRateLimit(RULE, "e", t)).toMatchObject({ ok: true, count: 0 });
  });

  it("rateLimitAll fails if any check is over and reports the longest wait", async () => {
    const t = 5_000_000;
    const short: RateLimitRule = { name: "short", limit: 1, windowMs: 10_000 };
    const long: RateLimitRule = { name: "long", limit: 1, windowMs: 90_000 };
    expect((await rateLimitAll([[short, "x"], [long, "x"]], t)).ok).toBe(true);
    const res = await rateLimitAll([[short, "x"], [long, "x"]], t);
    expect(res).toEqual({ ok: false, retryAfterMs: 90_000 });
  });

  it("is 5x more lenient outside production", async () => {
    vi.stubEnv("NODE_ENV", "development");
    const t = 6_000_000;
    for (let i = 0; i < 15; i++) expect((await rateLimit(RULE, "dev", t)).ok).toBe(true);
    expect((await rateLimit(RULE, "dev", t)).ok).toBe(false);
  });

  it("MemoryStore stays bounded (LRU eviction)", async () => {
    const store = new MemoryStore(3);
    for (const k of ["k1", "k2", "k3"]) await store.hit(k, 60_000, 0);
    await store.hit("k1", 60_000, 1); // k1 becomes most recent
    await store.hit("k4", 60_000, 2); // evicts k2 (least recent)
    expect(store.size).toBe(3);
    expect(await store.peek("k2", 3)).toBeNull();
    expect(await store.peek("k1", 3)).toMatchObject({ count: 2 });
  });

  it("catalogue rules are sane", () => {
    for (const r of Object.values(RATE_LIMITS)) {
      expect(r.limit).toBeGreaterThan(0);
      expect(r.windowMs).toBeGreaterThan(0);
    }
  });
});

describe("rate limiter (Upstash REST store)", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    __resetRateLimitStateForTests();
  });

  it("uses SET NX PX + INCR + PTTL in one pipeline", async () => {
    const fetchMock = vi.fn(async (_url: unknown, init?: RequestInit) => {
      expect(JSON.parse(String(init?.body))).toEqual([
        ["SET", "k", 0, "PX", 60_000, "NX"],
        ["INCR", "k"],
        ["PTTL", "k"],
      ]);
      return new Response(JSON.stringify([{ result: "OK" }, { result: 4 }, { result: 30_000 }]));
    });
    const store = new UpstashStore("https://redis.example/", "tok", fetchMock as unknown as typeof fetch);
    expect(await store.hit("k", 60_000, 1_000)).toEqual({ count: 4, resetAt: 31_000 });
    expect(fetchMock.mock.calls[0][0]).toBe("https://redis.example/pipeline");
    expect((fetchMock.mock.calls[0][1] as RequestInit).headers).toMatchObject({ Authorization: "Bearer tok" });
  });

  it("falls back to memory when Redis is unreachable (fail-open to the local limiter)", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://redis.example");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "tok");
    __resetRateLimitStateForTests();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    // The global fetch stub in src/test/setup.ts throws: simulates an outage.
    const t = 7_000_000;
    for (let i = 0; i < 3; i++) expect((await rateLimit(RULE, "f", t)).ok).toBe(true);
    expect((await rateLimit(RULE, "f", t)).ok).toBe(false);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
});

describe("helpers", () => {
  it("clientIpFrom prefers x-real-ip, then the first x-forwarded-for hop", () => {
    expect(clientIpFrom(new Headers({ "x-real-ip": "1.1.1.1", "x-forwarded-for": "2.2.2.2" }))).toBe("1.1.1.1");
    expect(clientIpFrom(new Headers({ "x-forwarded-for": "3.3.3.3, 10.0.0.1" }))).toBe("3.3.3.3");
    expect(clientIpFrom(new Headers())).toBe("unknown");
    expect(clientIpFrom(undefined)).toBe("unknown");
  });

  it("rateLimitMessage is generic", () => {
    expect(rateLimitMessage(0)).toBe("Demasiados intentos. Vuelve a intentarlo en un minuto.");
    expect(rateLimitMessage(10 * 60_000)).toBe("Demasiados intentos. Vuelve a intentarlo en 10 minutos.");
    expect(rateLimitMessage(5 * 3_600_000)).toBe("Demasiados intentos. Vuelve a intentarlo más tarde.");
  });
});
