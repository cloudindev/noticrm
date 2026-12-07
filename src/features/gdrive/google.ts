import "server-only";
import { prisma } from "@/lib/prisma";
import { decryptSecret, encryptSecret } from "@/lib/secret-box";
import { GDRIVE_SCOPE } from "./config";

// Google OAuth (authorization code, offline) and the few Drive v3 calls the module needs.

const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const REVOKE_URL = "https://oauth2.googleapis.com/revoke";
const DRIVE = "https://www.googleapis.com/drive/v3";
const UPLOAD = "https://www.googleapis.com/upload/drive/v3";
export const FILE_FIELDS = "id,name,mimeType,webViewLink,iconLink,size,trashed";

export class GoogleDriveError extends Error {}

export const driveRedirectUri = (origin: string) => `${origin.replace(/\/+$/, "")}/api/google/drive/callback`;

export function authorizationUrl(origin: string, state: string) {
  const u = new URL(AUTH_URL);
  u.searchParams.set("client_id", process.env.GOOGLE_CLIENT_ID ?? "");
  u.searchParams.set("redirect_uri", driveRedirectUri(origin));
  u.searchParams.set("response_type", "code");
  u.searchParams.set("scope", `openid email ${GDRIVE_SCOPE}`);
  u.searchParams.set("access_type", "offline");
  u.searchParams.set("prompt", "consent");
  u.searchParams.set("include_granted_scopes", "true");
  u.searchParams.set("state", state);
  return u.toString();
}

type TokenResponse = { access_token: string; expires_in: number; refresh_token?: string; id_token?: string; scope?: string; error?: string; error_description?: string };

async function tokenRequest(params: Record<string, string>) {
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID ?? "", client_secret: process.env.GOOGLE_CLIENT_SECRET ?? "", ...params }),
    signal: AbortSignal.timeout(15_000),
  }).catch(() => null);
  if (!res) throw new GoogleDriveError("No se pudo conectar con Google.");
  const data = (await res.json().catch(() => ({}))) as TokenResponse;
  if (!res.ok || data.error) throw new GoogleDriveError(data.error === "invalid_grant" ? "La conexión con Google ha caducado: vuelve a conectar Google Drive." : "Google rechazó la autorización.");
  return data;
}

/** The email in Google's id_token (decoded only: it comes straight from Google's token endpoint over TLS). */
function emailFromIdToken(idToken?: string) {
  try {
    const payload = JSON.parse(Buffer.from((idToken ?? "").split(".")[1] ?? "", "base64url").toString("utf8")) as { email?: string };
    return payload.email ?? null;
  } catch {
    return null;
  }
}

/** Exchanges the callback code and stores the (encrypted) refresh token for this member. */
export async function connectWithCode(input: { code: string; origin: string; tenantId: string; userId: string }) {
  const t = await tokenRequest({ grant_type: "authorization_code", code: input.code, redirect_uri: driveRedirectUri(input.origin) });
  if (!t.scope?.includes(GDRIVE_SCOPE)) throw new GoogleDriveError("No se concedió acceso a Google Drive. Vuelve a intentarlo marcando el permiso de Drive.");
  if (!t.refresh_token) throw new GoogleDriveError("Google no devolvió un token de renovación. Vuelve a conectar.");
  const data = {
    googleEmail: emailFromIdToken(t.id_token),
    refreshTokenEnc: encryptSecret(t.refresh_token, "gdrive"),
    accessToken: encryptSecret(t.access_token, "gdrive"),
    accessExpiresAt: new Date(Date.now() + (t.expires_in - 60) * 1000),
  };
  await prisma.googleDriveConnection.upsert({
    where: { tenantId_userId: { tenantId: input.tenantId, userId: input.userId } },
    update: data,
    create: { tenantId: input.tenantId, userId: input.userId, ...data },
  });
}

/** A valid access token for this member (refreshed when needed), or null if not connected. */
export async function accessTokenFor(tenantId: string, userId: string) {
  const c = await prisma.googleDriveConnection.findUnique({ where: { tenantId_userId: { tenantId, userId } } });
  if (!c) return null;
  if (c.accessToken && c.accessExpiresAt && c.accessExpiresAt > new Date()) return decryptSecret(c.accessToken, "gdrive");
  const t = await tokenRequest({ grant_type: "refresh_token", refresh_token: decryptSecret(c.refreshTokenEnc, "gdrive") });
  await prisma.googleDriveConnection.update({
    where: { id: c.id },
    data: { accessToken: encryptSecret(t.access_token, "gdrive"), accessExpiresAt: new Date(Date.now() + (t.expires_in - 60) * 1000) },
  });
  return t.access_token;
}

export async function revokeConnection(tenantId: string, userId: string) {
  const c = await prisma.googleDriveConnection.findUnique({ where: { tenantId_userId: { tenantId, userId } } });
  if (!c) return;
  try {
    await fetch(REVOKE_URL, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ token: decryptSecret(c.refreshTokenEnc, "gdrive") }), signal: AbortSignal.timeout(10_000) });
  } catch {
    // Best effort: the row is deleted anyway.
  }
  await prisma.googleDriveConnection.delete({ where: { id: c.id } });
}

export type DriveFileMeta = { id: string; name: string; mimeType: string; webViewLink: string; iconLink?: string; size?: string; trashed?: boolean };

async function driveFetch<T>(token: string, url: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(url, { ...init, headers: { ...(init.headers ?? {}), authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(60_000) }).catch(() => null);
  if (!res) throw new GoogleDriveError("No se pudo conectar con Google Drive.");
  if (res.status === 401) throw new GoogleDriveError("La conexión con Google Drive ha caducado: vuelve a conectarla.");
  if (res.status === 403 || res.status === 404) throw new GoogleDriveError("No tienes acceso a ese archivo de Google Drive.");
  if (!res.ok) throw new GoogleDriveError(`Google Drive respondió con un error (${res.status}).`);
  return (await res.json()) as T;
}

/** Reads a file's metadata with the member's token (proves they can access it). */
export const getFile = (token: string, id: string) => driveFetch<DriveFileMeta>(token, `${DRIVE}/files/${encodeURIComponent(id)}?fields=${FILE_FIELDS}&supportsAllDrives=true`);

export const createFolder = (token: string, name: string) =>
  driveFetch<DriveFileMeta>(token, `${DRIVE}/files?fields=${FILE_FIELDS}&supportsAllDrives=true`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name, mimeType: "application/vnd.google-apps.folder" }),
  });

/** Multipart upload into a folder. */
export async function uploadFile(token: string, input: { name: string; mimeType: string; body: Buffer; folderId: string }) {
  const boundary = `noticrm${Date.now().toString(36)}`;
  const meta = JSON.stringify({ name: input.name, parents: [input.folderId] });
  const body = Buffer.concat([
    Buffer.from(`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${boundary}\r\nContent-Type: ${input.mimeType}\r\n\r\n`),
    input.body,
    Buffer.from(`\r\n--${boundary}--`),
  ]);
  return driveFetch<DriveFileMeta>(token, `${UPLOAD}/files?uploadType=multipart&fields=${FILE_FIELDS}&supportsAllDrives=true`, {
    method: "POST",
    headers: { "content-type": `multipart/related; boundary=${boundary}` },
    body: new Uint8Array(body),
  });
}
