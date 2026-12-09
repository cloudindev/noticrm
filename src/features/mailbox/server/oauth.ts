import "server-only";

import { prisma } from "@/lib/prisma";
import { decryptSecret, encryptSecret } from "@/lib/secret-box";
import { MailboxError } from "./host-guard";

// OAuth (authorization code, offline) for Gmail and Microsoft 365 mailboxes. Tokens are encrypted
// at rest and refreshed on demand; NotiCRM never sees the member's password.

export type OAuthProvider = "gmail" | "microsoft";
export const SECRET_PURPOSE = "mailbox";

const P = {
  gmail: {
    authUrl: "https://accounts.google.com/o/oauth2/v2/auth",
    tokenUrl: "https://oauth2.googleapis.com/token",
    scope: "openid email https://www.googleapis.com/auth/gmail.readonly https://www.googleapis.com/auth/gmail.send",
    clientId: () => process.env.GOOGLE_CLIENT_ID ?? "",
    clientSecret: () => process.env.GOOGLE_CLIENT_SECRET ?? "",
    label: "Google",
  },
  microsoft: {
    authUrl: "https://login.microsoftonline.com/common/oauth2/v2.0/authorize",
    tokenUrl: "https://login.microsoftonline.com/common/oauth2/v2.0/token",
    scope: "openid email offline_access User.Read Mail.Read Mail.Send",
    clientId: () => process.env.MICROSOFT_CLIENT_ID ?? "",
    clientSecret: () => process.env.MICROSOFT_CLIENT_SECRET ?? "",
    label: "Microsoft",
  },
} as const;

export const isOAuthConfigured = (p: OAuthProvider) => Boolean(P[p].clientId() && P[p].clientSecret());
export const oauthRedirectUri = (origin: string, p: OAuthProvider) => `${origin.replace(/\/+$/, "")}/api/email/oauth/${p}/callback`;

export function oauthAuthorizationUrl(p: OAuthProvider, origin: string, state: string) {
  const u = new URL(P[p].authUrl);
  u.searchParams.set("client_id", P[p].clientId());
  u.searchParams.set("redirect_uri", oauthRedirectUri(origin, p));
  u.searchParams.set("response_type", "code");
  u.searchParams.set("scope", P[p].scope);
  u.searchParams.set("state", state);
  if (p === "gmail") {
    u.searchParams.set("access_type", "offline");
    u.searchParams.set("prompt", "consent");
  } else {
    u.searchParams.set("prompt", "select_account");
  }
  return u.toString();
}

type TokenResponse = { access_token: string; expires_in: number; refresh_token?: string; id_token?: string; scope?: string; error?: string; error_description?: string };

async function tokenRequest(p: OAuthProvider, params: Record<string, string>) {
  const res = await fetch(P[p].tokenUrl, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: P[p].clientId(), client_secret: P[p].clientSecret(), ...params }),
    signal: AbortSignal.timeout(15_000),
  }).catch(() => null);
  if (!res) throw new MailboxError(`No se pudo conectar con ${P[p].label}.`);
  const data = (await res.json().catch(() => ({}))) as TokenResponse;
  if (!res.ok || data.error) {
    throw new MailboxError(data.error === "invalid_grant" ? `La conexión con ${P[p].label} ha caducado: vuelve a conectar tu buzón.` : `${P[p].label} rechazó la autorización.`);
  }
  return data;
}

/** Email claim of the id_token (decoded only: it comes straight from the token endpoint over TLS). */
function emailFromIdToken(idToken?: string) {
  try {
    const c = JSON.parse(Buffer.from((idToken ?? "").split(".")[1] ?? "", "base64url").toString("utf8")) as { email?: string; preferred_username?: string; name?: string };
    return { email: c.email ?? c.preferred_username ?? null, name: c.name ?? null };
  } catch {
    return { email: null, name: null };
  }
}

/** Exchanges the callback code and stores the member's mailbox (replacing any previous one). */
export async function connectOAuthMailbox(input: { provider: OAuthProvider; code: string; origin: string; tenantId: string; userId: string }) {
  const t = await tokenRequest(input.provider, { grant_type: "authorization_code", code: input.code, redirect_uri: oauthRedirectUri(input.origin, input.provider) });
  if (input.provider === "gmail" && !(t.scope?.includes("gmail.readonly") && t.scope?.includes("gmail.send"))) {
    throw new MailboxError("No se concedieron los permisos de Gmail. Vuelve a conectar marcando leer y enviar emails.");
  }
  if (!t.refresh_token) throw new MailboxError("No se recibió un token de renovación. Vuelve a conectar tu buzón.");
  let { email, name } = emailFromIdToken(t.id_token);
  if (input.provider === "microsoft") {
    const me = (await fetch("https://graph.microsoft.com/v1.0/me?$select=mail,userPrincipalName,displayName", { headers: { authorization: `Bearer ${t.access_token}` }, signal: AbortSignal.timeout(15_000) })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null)) as { mail?: string; userPrincipalName?: string; displayName?: string } | null;
    email = me?.mail || email || me?.userPrincipalName || null;
    name = me?.displayName || name;
  }
  if (!email) throw new MailboxError("No se pudo leer la dirección de email de la cuenta.");
  const data = {
    provider: input.provider,
    email: email.toLowerCase(),
    displayName: name,
    refreshTokenEnc: encryptSecret(t.refresh_token, SECRET_PURPOSE),
    accessTokenEnc: encryptSecret(t.access_token, SECRET_PURPOSE),
    accessExpiresAt: new Date(Date.now() + (t.expires_in - 60) * 1000),
    incomingHost: null,
    incomingPort: null,
    smtpHost: null,
    smtpPort: null,
    username: null,
    passwordEnc: null,
    syncState: undefined,
    status: "active",
    lastError: null,
    lastSyncAt: null,
  };
  return prisma.emailAccount.upsert({
    where: { tenantId_userId: { tenantId: input.tenantId, userId: input.userId } },
    update: { ...data, syncState: {} },
    create: { tenantId: input.tenantId, userId: input.userId, ...data },
  });
}

/** A valid access token for an OAuth mailbox (refreshed and saved when needed). */
export async function oauthAccessToken(account: { id: string; provider: string; refreshTokenEnc: string | null; accessTokenEnc: string | null; accessExpiresAt: Date | null }) {
  const p = account.provider as OAuthProvider;
  if (account.accessTokenEnc && account.accessExpiresAt && account.accessExpiresAt > new Date()) return decryptSecret(account.accessTokenEnc, SECRET_PURPOSE);
  if (!account.refreshTokenEnc) throw new MailboxError("El buzón no está conectado.");
  const t = await tokenRequest(p, { grant_type: "refresh_token", refresh_token: decryptSecret(account.refreshTokenEnc, SECRET_PURPOSE) });
  await prisma.emailAccount.update({
    where: { id: account.id },
    data: {
      accessTokenEnc: encryptSecret(t.access_token, SECRET_PURPOSE),
      accessExpiresAt: new Date(Date.now() + (t.expires_in - 60) * 1000),
      // Microsoft rotates refresh tokens.
      ...(t.refresh_token ? { refreshTokenEnc: encryptSecret(t.refresh_token, SECRET_PURPOSE) } : {}),
    },
  });
  return t.access_token;
}
