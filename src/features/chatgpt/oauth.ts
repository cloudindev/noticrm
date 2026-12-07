import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { AI_APPS, isAppInstalled, type AiApp } from "./apps";

// OAuth 2.1 authorization server for the ChatGPT app (MCP at /api/mcp): dynamic client
// registration, authorization code + PKCE (S256 only), refresh token rotation. Every secret
// (codes, access and refresh tokens) is stored as a SHA-256 hash and compared in constant time.

export const CHATGPT_MODULE = "chatgpt";
export const OAUTH_SCOPE = "crm";
export const ACCESS_TTL_S = 60 * 60; // 1 hour
export const REFRESH_TTL_S = 60 * 60 * 24 * 60; // 60 days
const CODE_TTL_S = 5 * 60;

export const isChatGptInstalled = (tenant: { modules: string[] }) => isAppInstalled(tenant, "chatgpt");

const sha256 = (v: string) => createHash("sha256").update(v).digest("hex");
const secret = (prefix: string) => `${prefix}_${randomBytes(32).toString("base64url")}`;

/** The public origin of a request (www.noticrm.com in production). */
export function originOf(req: Request) {
  const h = req.headers;
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? new URL(req.url).host;
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto}://${host}`;
}

export const mcpUrl = (origin: string, app: AiApp = "chatgpt") => `${origin.replace(/\/+$/, "")}${AI_APPS[app].path}`;

export function authServerMetadata(origin: string) {
  return {
    issuer: origin,
    authorization_endpoint: `${origin}/oauth/authorize`,
    token_endpoint: `${origin}/api/oauth/token`,
    registration_endpoint: `${origin}/api/oauth/register`,
    revocation_endpoint: `${origin}/api/oauth/revoke`,
    response_types_supported: ["code"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    code_challenge_methods_supported: ["S256"],
    token_endpoint_auth_methods_supported: ["none"],
    scopes_supported: [OAUTH_SCOPE],
  };
}

export function protectedResourceMetadata(origin: string, app: AiApp = "chatgpt") {
  return {
    resource: mcpUrl(origin, app),
    authorization_servers: [origin],
    scopes_supported: [OAUTH_SCOPE],
    bearer_methods_supported: ["header"],
    resource_name: "NotiCRM",
  };
}

/** Redirect URIs must be https (or http on localhost, for local MCP inspectors) and carry no fragment. */
export function isValidRedirectUri(uri: string) {
  try {
    const u = new URL(uri);
    if (u.hash) return false;
    if (u.protocol === "https:") return true;
    return u.protocol === "http:" && (u.hostname === "localhost" || u.hostname === "127.0.0.1");
  } catch {
    return false;
  }
}

export async function registerClient(input: { name: string; redirectUris: string[] }) {
  const client = await prisma.oAuthClient.create({
    data: { clientId: `ncrm_client_${randomBytes(16).toString("base64url")}`, name: input.name.slice(0, 120), redirectUris: input.redirectUris },
  });
  return client;
}

export const findClient = (clientId: string) => prisma.oAuthClient.findUnique({ where: { clientId } });

/** PKCE S256: base64url(sha256(verifier)) === challenge. */
export function verifyPkce(verifier: string, challenge: string) {
  if (!/^[A-Za-z0-9\-._~]{43,128}$/.test(verifier)) return false;
  const computed = createHash("sha256").update(verifier).digest("base64url");
  const a = Buffer.from(computed);
  const b = Buffer.from(challenge);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function createAuthCode(input: { clientId: string; userId: string; tenantId: string; redirectUri: string; codeChallenge: string; resource: string | null; app: AiApp }) {
  const code = secret("ncrm_code");
  await prisma.oAuthCode.create({
    data: {
      codeHash: sha256(code),
      clientId: input.clientId,
      userId: input.userId,
      tenantId: input.tenantId,
      redirectUri: input.redirectUri,
      codeChallenge: input.codeChallenge,
      scope: OAUTH_SCOPE,
      resource: input.resource,
      app: input.app,
      expiresAt: new Date(Date.now() + CODE_TTL_S * 1000),
    },
  });
  return code;
}

async function issueTokens(data: { clientId: string; userId: string; tenantId: string; scope: string; app: string }) {
  const access = secret("ncrm_at");
  const refresh = secret("ncrm_rt");
  await prisma.oAuthToken.create({
    data: {
      ...data,
      accessHash: sha256(access),
      refreshHash: sha256(refresh),
      accessExpiresAt: new Date(Date.now() + ACCESS_TTL_S * 1000),
      refreshExpiresAt: new Date(Date.now() + REFRESH_TTL_S * 1000),
    },
  });
  return { access_token: access, token_type: "Bearer", expires_in: ACCESS_TTL_S, refresh_token: refresh, scope: data.scope };
}

export type TokenError = { error: "invalid_request" | "invalid_grant" | "invalid_client" | "unsupported_grant_type"; error_description: string };

/** authorization_code grant: single-use code, same client and redirect URI, PKCE verifier. */
export async function exchangeCode(input: { code: string; clientId: string; redirectUri: string; codeVerifier: string }): Promise<TokenError | Awaited<ReturnType<typeof issueTokens>>> {
  const row = await prisma.oAuthCode.findUnique({ where: { codeHash: sha256(input.code) } });
  if (!row || row.usedAt || row.expiresAt < new Date()) return { error: "invalid_grant", error_description: "El código no es válido o ha caducado" };
  // Single use: claim it before anything else.
  const claimed = await prisma.oAuthCode.updateMany({ where: { id: row.id, usedAt: null }, data: { usedAt: new Date() } });
  if (!claimed.count) return { error: "invalid_grant", error_description: "El código ya se ha usado" };
  if (row.clientId !== input.clientId) return { error: "invalid_grant", error_description: "El código no pertenece a este cliente" };
  if (row.redirectUri !== input.redirectUri) return { error: "invalid_grant", error_description: "redirect_uri no coincide" };
  if (!verifyPkce(input.codeVerifier, row.codeChallenge)) return { error: "invalid_grant", error_description: "code_verifier no válido" };
  return issueTokens({ clientId: row.clientId, userId: row.userId, tenantId: row.tenantId, scope: row.scope, app: row.app });
}

/** refresh_token grant with rotation: the old pair is revoked when a new one is issued. */
export async function refreshTokens(input: { refreshToken: string; clientId: string }): Promise<TokenError | Awaited<ReturnType<typeof issueTokens>>> {
  const row = await prisma.oAuthToken.findUnique({ where: { refreshHash: sha256(input.refreshToken) } });
  if (!row || row.revokedAt || !row.refreshExpiresAt || row.refreshExpiresAt < new Date()) return { error: "invalid_grant", error_description: "El token de renovación no es válido" };
  if (row.clientId !== input.clientId) return { error: "invalid_grant", error_description: "El token no pertenece a este cliente" };
  const revoked = await prisma.oAuthToken.updateMany({ where: { id: row.id, revokedAt: null }, data: { revokedAt: new Date() } });
  if (!revoked.count) return { error: "invalid_grant", error_description: "El token de renovación ya se ha usado" };
  return issueTokens({ clientId: row.clientId, userId: row.userId, tenantId: row.tenantId, scope: row.scope, app: row.app });
}

export async function revokeToken(token: string) {
  const h = sha256(token);
  await prisma.oAuthToken.updateMany({ where: { OR: [{ accessHash: h }, { refreshHash: h }], revokedAt: null }, data: { revokedAt: new Date() } });
}

/**
 * Resolves a bearer token to its user and workspace for one app's MCP endpoint. Fails if the token
 * expired or was revoked, belongs to another app, the user left the workspace, or the app was
 * uninstalled there.
 */
export async function authenticateBearer(header: string | null, app: AiApp = "chatgpt") {
  const m = header?.match(/^Bearer\s+(\S+)$/i);
  if (!m) return null;
  const row = await prisma.oAuthToken.findUnique({
    where: { accessHash: sha256(m[1]) },
    include: { user: { select: { id: true, name: true, email: true } }, tenant: true },
  });
  if (!row || row.revokedAt || row.accessExpiresAt < new Date()) return null;
  if (row.app !== app || !isAppInstalled(row.tenant, app)) return null;
  const membership = await prisma.membership.findFirst({ where: { userId: row.userId, tenantId: row.tenantId }, select: { id: true } });
  if (!membership) return null;
  // Throttled "last used" for the connections list.
  if (!row.lastUsedAt || Date.now() - row.lastUsedAt.getTime() > 5 * 60_000)
    await prisma.oAuthToken.update({ where: { id: row.id }, data: { lastUsedAt: new Date() } }).catch(() => {});
  return { tokenId: row.id, user: row.user, tenant: row.tenant };
}
