"use server";

import { after } from "next/server";
import { prisma } from "@/lib/prisma";
import { actionError, requireActionContext } from "@/lib/tenant";
import { revalidateTenant } from "@/lib/crm";
import { EMAIL_RE } from "@/lib/crm";
import { encryptSecret, decryptSecret } from "@/lib/secret-box";
import { RATE_LIMITS, rateLimit, rateLimitMessage } from "@/lib/rate-limit";
import { assertPublicHost, MailboxError } from "./server/host-guard";
import { verifyPasswordMailbox } from "./server/providers";
import { SECRET_PURPOSE } from "./server/oauth";
import { syncAccount } from "./server/sync";

export type PasswordMailboxInput = {
  protocol: "imap" | "pop3";
  email: string;
  username?: string;
  password: string;
  incomingHost: string;
  incomingPort: number;
  incomingSecure: boolean;
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
};

const port = (n: unknown) => {
  const v = Number(n);
  if (!Number.isInteger(v) || v < 1 || v > 65535) throw new MailboxError("Puerto no válido.");
  return v;
};

const fail = (err: unknown, fallback: string) => (err instanceof MailboxError ? { error: err.message } : actionError(err, fallback));

/** Connects the member's mailbox by IMAP or POP3 + SMTP after logging in to both servers. */
export async function connectPasswordMailbox(tenantSlug: string, input: PasswordMailboxInput) {
  try {
    const ctx = await requireActionContext(tenantSlug, { write: true, personal: true });
    const limited = await rateLimit(RATE_LIMITS.mailboxConnectUser, ctx.userId);
    if (!limited.ok) return { error: rateLimitMessage(limited.retryAfterMs) };
    const protocol = input.protocol === "pop3" ? "pop3" : "imap";
    const email = String(input.email ?? "").trim().toLowerCase();
    if (!EMAIL_RE.test(email)) return { error: "Email no válido" };
    const pass = String(input.password ?? "");
    if (!pass || pass.length > 500) return { error: "Introduce la contraseña del buzón" };
    const username = String(input.username ?? "").trim().slice(0, 200) || null;
    const incomingHost = String(input.incomingHost ?? "").trim().toLowerCase();
    const smtpHost = String(input.smtpHost ?? "").trim().toLowerCase();
    await assertPublicHost(incomingHost);
    await assertPublicHost(smtpHost);
    const cfg = {
      provider: protocol,
      email,
      username,
      incomingHost,
      incomingPort: port(input.incomingPort),
      incomingSecure: Boolean(input.incomingSecure),
      smtpHost,
      smtpPort: port(input.smtpPort),
      smtpSecure: Boolean(input.smtpSecure),
    };
    await verifyPasswordMailbox(cfg, pass);
    const data = {
      ...cfg,
      displayName: ctx.userName,
      passwordEnc: encryptSecret(pass, SECRET_PURPOSE),
      refreshTokenEnc: null,
      accessTokenEnc: null,
      accessExpiresAt: null,
      syncState: {},
      status: "active",
      lastError: null,
      lastSyncAt: null,
      syncingAt: null,
    };
    const account = await prisma.emailAccount.upsert({
      where: { tenantId_userId: { tenantId: ctx.tenant.id, userId: ctx.userId } },
      update: data,
      create: { tenantId: ctx.tenant.id, userId: ctx.userId, ...data },
    });
    // First import (last 30 days) after the response.
    after(() => syncAccount(account.id));
    revalidateTenant(tenantSlug);
    return { success: true as const };
  } catch (err) {
    return fail(err, "No se pudo conectar el buzón");
  }
}

/** Disconnects the member's mailbox. Imported emails stay in the CRM. */
export async function disconnectMailbox(tenantSlug: string) {
  try {
    const ctx = await requireActionContext(tenantSlug, { write: true, personal: true });
    const a = await prisma.emailAccount.findUnique({ where: { tenantId_userId: { tenantId: ctx.tenant.id, userId: ctx.userId } } });
    if (!a) return { success: true as const };
    // Google: revoke the grant too (Microsoft grants are removed from the account's app settings).
    if (a.provider === "gmail" && a.refreshTokenEnc) {
      await fetch("https://oauth2.googleapis.com/revoke", {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ token: decryptSecret(a.refreshTokenEnc, SECRET_PURPOSE) }),
        signal: AbortSignal.timeout(10_000),
      }).catch(() => {});
    }
    await prisma.emailAccount.delete({ where: { id: a.id } });
    revalidateTenant(tenantSlug);
    return { success: true as const };
  } catch (err) {
    return fail(err, "No se pudo desconectar el buzón");
  }
}

/** "Sincronizar ahora": imports what's new in the member's mailbox. */
export async function syncMailboxNow(tenantSlug: string) {
  try {
    const ctx = await requireActionContext(tenantSlug, { write: true, personal: true });
    const a = await prisma.emailAccount.findUnique({ where: { tenantId_userId: { tenantId: ctx.tenant.id, userId: ctx.userId } }, select: { id: true } });
    if (!a) return { error: "No tienes ningún buzón conectado" };
    const limited = await rateLimit(RATE_LIMITS.mailboxSyncUser, ctx.userId);
    if (!limited.ok) return { error: rateLimitMessage(limited.retryAfterMs) };
    const res = await syncAccount(a.id);
    revalidateTenant(tenantSlug);
    return "error" in res ? res : { success: true as const, ...res };
  } catch (err) {
    return fail(err, "No se pudo sincronizar el buzón");
  }
}
