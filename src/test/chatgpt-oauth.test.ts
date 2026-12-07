import { beforeEach, describe, expect, it, vi } from "vitest";
import { createHash } from "node:crypto";

const m = vi.hoisted(() => ({
  prisma: {
    oAuthCode: { findUnique: vi.fn(), updateMany: vi.fn(async () => ({ count: 1 })), create: vi.fn() },
    oAuthToken: { create: vi.fn(), findUnique: vi.fn(), updateMany: vi.fn(async () => ({ count: 1 })), update: vi.fn(async () => ({})) },
    membership: { findFirst: vi.fn() },
  },
}));
vi.mock("@/lib/prisma", () => ({ prisma: m.prisma }));

import { authenticateBearer, exchangeCode, isValidRedirectUri, refreshTokens, verifyPkce } from "@/features/chatgpt/oauth";
import { appFromResource } from "@/features/chatgpt/apps";

const sha = (v: string) => createHash("sha256").update(v).digest("hex");
const verifier = "a".repeat(43) + "-._~xyz";
const challenge = createHash("sha256").update(verifier).digest("base64url");
const code = { id: "c1", clientId: "cl", userId: "u1", tenantId: "t1", redirectUri: "https://chatgpt.com/cb", codeChallenge: challenge, scope: "crm", usedAt: null, expiresAt: new Date(Date.now() + 60_000) };

beforeEach(() => {
  vi.clearAllMocks();
  m.prisma.oAuthCode.updateMany.mockResolvedValue({ count: 1 });
  m.prisma.oAuthToken.updateMany.mockResolvedValue({ count: 1 });
});

describe("ChatGPT OAuth", () => {
  it("accepts https redirect URIs (and http on localhost) only", () => {
    expect(isValidRedirectUri("https://chatgpt.com/connector_platform_oauth_redirect")).toBe(true);
    expect(isValidRedirectUri("http://localhost:6274/oauth/callback")).toBe(true);
    expect(isValidRedirectUri("http://evil.com/cb")).toBe(false);
    expect(isValidRedirectUri("https://x.com/cb#frag")).toBe(false);
    expect(isValidRedirectUri("javascript:alert(1)")).toBe(false);
  });

  it("verifies PKCE S256", () => {
    expect(verifyPkce(verifier, challenge)).toBe(true);
    expect(verifyPkce("b".repeat(50), challenge)).toBe(false);
    expect(verifyPkce("short", challenge)).toBe(false);
  });

  it("exchanges a valid code once, for the same client, redirect URI and verifier", async () => {
    m.prisma.oAuthCode.findUnique.mockResolvedValue(code);
    const ok = await exchangeCode({ code: "the-code", clientId: "cl", redirectUri: code.redirectUri, codeVerifier: verifier });
    expect(ok).toMatchObject({ token_type: "Bearer", expires_in: 3600 });
    expect(m.prisma.oAuthCode.findUnique).toHaveBeenCalledWith({ where: { codeHash: sha("the-code") } });
    // Stored hashed, never in clear.
    const stored = m.prisma.oAuthToken.create.mock.calls[0][0].data;
    expect(stored.accessHash).toBe(sha((ok as { access_token: string }).access_token));
    expect(JSON.stringify(stored)).not.toContain((ok as { access_token: string }).access_token);

    m.prisma.oAuthCode.updateMany.mockResolvedValue({ count: 0 });
    expect(await exchangeCode({ code: "the-code", clientId: "cl", redirectUri: code.redirectUri, codeVerifier: verifier })).toMatchObject({ error: "invalid_grant" });
  });

  it("rejects a wrong client, redirect URI, verifier or an expired code", async () => {
    m.prisma.oAuthCode.findUnique.mockResolvedValue(code);
    expect(await exchangeCode({ code: "x", clientId: "other", redirectUri: code.redirectUri, codeVerifier: verifier })).toMatchObject({ error: "invalid_grant" });
    expect(await exchangeCode({ code: "x", clientId: "cl", redirectUri: "https://chatgpt.com/other", codeVerifier: verifier })).toMatchObject({ error: "invalid_grant" });
    expect(await exchangeCode({ code: "x", clientId: "cl", redirectUri: code.redirectUri, codeVerifier: "z".repeat(43) })).toMatchObject({ error: "invalid_grant" });
    m.prisma.oAuthCode.findUnique.mockResolvedValue({ ...code, expiresAt: new Date(Date.now() - 1) });
    expect(await exchangeCode({ code: "x", clientId: "cl", redirectUri: code.redirectUri, codeVerifier: verifier })).toMatchObject({ error: "invalid_grant" });
    expect(m.prisma.oAuthToken.create).not.toHaveBeenCalled();
  });

  it("rotates refresh tokens and refuses reuse", async () => {
    m.prisma.oAuthToken.findUnique.mockResolvedValue({ id: "tk", clientId: "cl", userId: "u1", tenantId: "t1", scope: "crm", revokedAt: null, refreshExpiresAt: new Date(Date.now() + 1e6) });
    expect(await refreshTokens({ refreshToken: "rt", clientId: "cl" })).toMatchObject({ token_type: "Bearer" });
    expect(m.prisma.oAuthToken.updateMany).toHaveBeenCalledWith({ where: { id: "tk", revokedAt: null }, data: { revokedAt: expect.any(Date) } });
    m.prisma.oAuthToken.updateMany.mockResolvedValue({ count: 0 });
    expect(await refreshTokens({ refreshToken: "rt", clientId: "cl" })).toMatchObject({ error: "invalid_grant" });
  });

  it("bearer tokens stop working when the app is uninstalled or the user leaves the workspace", async () => {
    const row = { id: "tk", app: "chatgpt", userId: "u1", tenantId: "t1", revokedAt: null, accessExpiresAt: new Date(Date.now() + 1e6), lastUsedAt: new Date(), user: { id: "u1", name: "Luis", email: "l@x.es" }, tenant: { id: "t1", slug: "acme", modules: ["chatgpt"] } };
    m.prisma.oAuthToken.findUnique.mockResolvedValue(row);
    m.prisma.membership.findFirst.mockResolvedValue({ id: "m1" });
    expect(await authenticateBearer("Bearer ncrm_at_x")).toMatchObject({ user: { id: "u1" }, tenant: { slug: "acme" } });
    expect(await authenticateBearer(null)).toBeNull();
    expect(await authenticateBearer("Basic abc")).toBeNull();
    m.prisma.membership.findFirst.mockResolvedValue(null);
    expect(await authenticateBearer("Bearer ncrm_at_x")).toBeNull();
    m.prisma.membership.findFirst.mockResolvedValue({ id: "m1" });
    m.prisma.oAuthToken.findUnique.mockResolvedValue({ ...row, tenant: { ...row.tenant, modules: [] } });
    expect(await authenticateBearer("Bearer ncrm_at_x")).toBeNull();
    m.prisma.oAuthToken.findUnique.mockResolvedValue({ ...row, revokedAt: new Date() });
    expect(await authenticateBearer("Bearer ncrm_at_x")).toBeNull();
  });

  it("a token only works on its own app's endpoint, while that app is installed", async () => {
    const row = { id: "tk", app: "claude", userId: "u1", tenantId: "t1", revokedAt: null, accessExpiresAt: new Date(Date.now() + 1e6), lastUsedAt: new Date(), user: { id: "u1", name: "L", email: "l@x.es" }, tenant: { id: "t1", slug: "acme", modules: ["chatgpt", "claude"] } };
    m.prisma.oAuthToken.findUnique.mockResolvedValue(row);
    m.prisma.membership.findFirst.mockResolvedValue({ id: "m1" });
    expect(await authenticateBearer("Bearer ncrm_at_x", "claude")).not.toBeNull();
    expect(await authenticateBearer("Bearer ncrm_at_x", "chatgpt")).toBeNull();
    m.prisma.oAuthToken.findUnique.mockResolvedValue({ ...row, tenant: { ...row.tenant, modules: ["chatgpt"] } });
    expect(await authenticateBearer("Bearer ncrm_at_x", "claude")).toBeNull();
  });

  it("tells which app an authorization is for", () => {
    expect(appFromResource("https://www.noticrm.com/api/mcp/claude", "x")).toBe("claude");
    expect(appFromResource("https://www.noticrm.com/api/mcp/gemini/", "x")).toBe("gemini");
    expect(appFromResource("https://www.noticrm.com/api/mcp", "Claude")).toBe("chatgpt");
    expect(appFromResource(null, "Claude")).toBe("claude");
    expect(appFromResource(null, "Gemini CLI MCP Client")).toBe("gemini");
    expect(appFromResource(undefined, "ChatGPT")).toBe("chatgpt");
  });
});
