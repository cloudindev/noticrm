import { beforeEach, describe, expect, it, vi } from "vitest";
import bcrypt from "bcryptjs";

// Captures the config handed to NextAuth so authorize() and the jwt callback can be tested directly.
const m = vi.hoisted(() => {
  // auth.config reads NODE_ENV when it is imported.
  vi.stubEnv("NODE_ENV", "production");
  class CredentialsSignin extends Error {
    code = "credentials";
  }
  return {
    config: null as null | Record<string, any>, // eslint-disable-line @typescript-eslint/no-explicit-any
    CredentialsSignin,
    prisma: {
      user: { findFirst: vi.fn(), findUnique: vi.fn() },
      membership: { findFirst: vi.fn() },
    },
  };
});

vi.mock("next-auth", () => ({
  default: (config: Record<string, unknown>) => {
    m.config = config;
    return { handlers: {}, signIn: vi.fn(), signOut: vi.fn(), auth: vi.fn() };
  },
  CredentialsSignin: m.CredentialsSignin,
}));
vi.mock("next-auth/providers/credentials", () => ({ default: (opts: Record<string, unknown>) => opts }));
vi.mock("@/lib/prisma", () => ({ prisma: m.prisma }));

const { passwordFingerprint } = await import("./auth");
const { __resetRateLimitStateForTests } = await import("./rate-limit");

const HASH = await bcrypt.hash("correct-horse", 4);
const USER = { id: "u1", email: "eva@acme.test", name: "Eva", passwordHash: HASH, memberships: [{ tenant: { slug: "acme" } }] };

/* eslint-disable @typescript-eslint/no-explicit-any */
const authorize = (email: string, password: string, ip = "9.9.9.9") =>
  (m.config!.providers[0] as any).authorize({ email, password }, new Request("http://x", { headers: { "x-real-ip": ip } }));
const jwt = (params: Record<string, unknown>) => m.config!.callbacks.jwt({ token: {}, ...params } as any);
/* eslint-enable @typescript-eslint/no-explicit-any */

beforeEach(() => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
  vi.stubEnv("KV_REST_API_URL", "");
  __resetRateLimitStateForTests();
  m.prisma.user.findFirst.mockReset();
  m.prisma.user.findUnique.mockReset();
  m.prisma.membership.findFirst.mockReset();
});

describe("credentials authorize", () => {
  it("signs in with the right password (email normalised) and attaches the password fingerprint", async () => {
    m.prisma.user.findFirst.mockResolvedValue(USER);
    const user = await authorize("  EVA@acme.test ", "correct-horse");
    expect(user).toMatchObject({ id: "u1", tenantSlug: "acme", pwv: passwordFingerprint(HASH) });
    expect(m.prisma.user.findFirst.mock.calls[0][0].where).toEqual({ email: { equals: "eva@acme.test", mode: "insensitive" } });
  });

  it("returns null for a wrong password and for an unknown email (bcrypt still runs)", async () => {
    m.prisma.user.findFirst.mockResolvedValue(USER);
    expect(await authorize("eva@acme.test", "wrong")).toBeNull();
    m.prisma.user.findFirst.mockResolvedValue(null);
    const compare = vi.spyOn(bcrypt, "compare");
    expect(await authorize("ghost@acme.test", "whatever")).toBeNull();
    expect(compare).toHaveBeenCalledTimes(1);
    compare.mockRestore();
  });

  it("locks an email+IP pair after 8 failures, without touching the database", async () => {
    m.prisma.user.findFirst.mockResolvedValue(USER);
    for (let i = 0; i < 8; i++) expect(await authorize("eva@acme.test", `bad-${i}`)).toBeNull();
    const calls = m.prisma.user.findFirst.mock.calls.length;
    await expect(authorize("eva@acme.test", "correct-horse")).rejects.toMatchObject({ code: "rate_limited" });
    expect(m.prisma.user.findFirst.mock.calls.length).toBe(calls);
    // Another IP can still sign in (per-email cap is higher).
    expect(await authorize("eva@acme.test", "correct-horse", "8.8.8.8")).toMatchObject({ id: "u1" });
  });

  it("a successful login clears the email+IP failure counter", async () => {
    m.prisma.user.findFirst.mockResolvedValue(USER);
    for (let i = 0; i < 7; i++) await authorize("eva@acme.test", "bad");
    expect(await authorize("eva@acme.test", "correct-horse")).toMatchObject({ id: "u1" });
    for (let i = 0; i < 7; i++) expect(await authorize("eva@acme.test", "bad")).toBeNull();
    expect(await authorize("eva@acme.test", "correct-horse")).toMatchObject({ id: "u1" });
  });

  it("rejects oversized input", async () => {
    expect(await authorize("eva@acme.test", "x".repeat(201))).toBeNull();
    expect(m.prisma.user.findFirst).not.toHaveBeenCalled();
  });
});

describe("jwt callback (session revocation)", () => {
  const fp = passwordFingerprint(HASH);

  it("stores the fingerprint at sign-in", async () => {
    const token = await jwt({ user: { id: "u1", email: "eva@acme.test", name: "Eva", tenantSlug: "acme", pwv: fp } });
    expect(token).toMatchObject({ id: "u1", pwv: fp, tenantSlug: "acme" });
  });

  it("keeps a session whose fingerprint still matches", async () => {
    m.prisma.user.findUnique.mockResolvedValue({ passwordHash: HASH });
    expect(await jwt({ token: { id: "u1", pwv: fp } })).toMatchObject({ id: "u1" });
  });

  it("kills sessions after a password change, for deleted users and for legacy tokens", async () => {
    m.prisma.user.findUnique.mockResolvedValue({ passwordHash: await bcrypt.hash("new-password", 4) });
    expect(await jwt({ token: { id: "u1", pwv: fp } })).toBeNull();
    m.prisma.user.findUnique.mockResolvedValue(null);
    expect(await jwt({ token: { id: "u2", pwv: fp } })).toBeNull();
    expect(await jwt({ token: { id: "u3" } })).toBeNull();
  });

  it("only accepts a client-requested tenantSlug the user is a member of", async () => {
    m.prisma.user.findUnique.mockResolvedValue({ passwordHash: HASH });
    m.prisma.membership.findFirst.mockResolvedValue(null);
    const denied = await jwt({ token: { id: "u1", pwv: fp, tenantSlug: "acme" }, trigger: "update", session: { tenantSlug: "victim" } });
    expect(denied.tenantSlug).toBe("acme");
    m.prisma.membership.findFirst.mockResolvedValue({ id: "m1" });
    const allowed = await jwt({ token: { id: "u1", pwv: fp, tenantSlug: "acme" }, trigger: "update", session: { tenantSlug: "other" } });
    expect(allowed.tenantSlug).toBe("other");
  });
});

describe("auth config hardening", () => {
  it("uses secure cookies and a bounded session in production", () => {
    expect(m.config!.useSecureCookies).toBe(true);
    expect(m.config!.session.maxAge).toBe(7 * 24 * 60 * 60);
  });
});
