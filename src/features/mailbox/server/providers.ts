import "server-only";

import type { EmailAccount } from "@prisma/client";
import { ImapFlow } from "imapflow";
import Pop3Command from "node-pop3";
import nodemailer from "nodemailer";
import { decryptSecret } from "@/lib/secret-box";
import type { SyncedMessage } from "../match";
import { MailboxError } from "./host-guard";
import { composeMime, parseRaw, type OutgoingMail } from "./mime";
import { oauthAccessToken, SECRET_PURPOSE } from "./oauth";

// One adapter per mailbox type: read what's new since the last sync, and send as the member.

/** Messages read per sync run (older ones wait for the next run or are skipped on the first sync). */
export const MAX_PER_RUN = 150;
const MAX_RAW_BYTES = 5_000_000;
const TIMEOUT = 30_000;

export type SyncState = {
  imap?: Record<string, { uidValidity: string; lastUid: number }>;
  pop3?: { seen: string[] };
};

const password = (a: EmailAccount) => (a.passwordEnc ? decryptSecret(a.passwordEnc, SECRET_PURPOSE) : "");

// ---------------------------------------------------------------- IMAP / POP3 + SMTP

function imapClient(a: Pick<EmailAccount, "incomingHost" | "incomingPort" | "incomingSecure" | "username" | "email">, pass: string) {
  const client = new ImapFlow({
    host: a.incomingHost!,
    port: a.incomingPort ?? 993,
    secure: a.incomingSecure,
    auth: { user: a.username || a.email, pass },
    logger: false,
    connectionTimeout: 15_000,
    greetingTimeout: 15_000,
    socketTimeout: TIMEOUT,
  });
  // Socket errors arrive as events too: without a listener they would crash the process; the
  // pending command still rejects with the error, which the caller reports.
  client.on("error", (err: Error) => console.warn(`[mailbox] imap ${a.incomingHost}: ${err?.message ?? err}`));
  return client;
}

async function imapFetch(a: EmailAccount, since: Date, state: SyncState) {
  const client = imapClient(a, password(a));
  const out: SyncedMessage[] = [];
  const next: NonNullable<SyncState["imap"]> = { ...(state.imap ?? {}) };
  await client.connect();
  try {
    const boxes = await client.list();
    const sent = boxes.find((b) => b.specialUse === "\\Sent")?.path;
    for (const path of ["INBOX", ...(sent ? [sent] : [])]) {
      const lock = await client.getMailboxLock(path);
      try {
        const box = client.mailbox;
        if (!box) continue;
        const prev = next[path];
        const fresh = !prev || prev.uidValidity !== String(box.uidValidity);
        const found = (fresh ? await client.search({ since }, { uid: true }) : await client.search({ uid: `${prev.lastUid + 1}:*` }, { uid: true })) || [];
        const uids = found.filter((u) => fresh || u > prev.lastUid).sort((x, y) => x - y).slice(-MAX_PER_RUN);
        if (uids.length) {
          for await (const msg of client.fetch(uids, { uid: true, source: true }, { uid: true })) {
            if (!msg.source || msg.source.length > MAX_RAW_BYTES) continue;
            out.push(await parseRaw(msg.source, `imap-${a.id}-${path}-${msg.uid}`));
          }
        }
        next[path] = { uidValidity: String(box.uidValidity), lastUid: Math.max(fresh ? 0 : prev.lastUid, ...uids, 0) };
      } finally {
        lock.release();
      }
    }
  } finally {
    await client.logout().catch(() => {});
  }
  return { messages: out, state: { ...state, imap: next } };
}

async function pop3Fetch(a: EmailAccount, since: Date, state: SyncState) {
  const pop = new Pop3Command({
    user: a.username || a.email,
    password: password(a),
    host: a.incomingHost!,
    port: a.incomingPort ?? 995,
    tls: a.incomingSecure,
    timeout: TIMEOUT,
    maxMailSize: MAX_RAW_BYTES,
  });
  const out: SyncedMessage[] = [];
  try {
    const list = ((await pop.UIDL()) as string[][]).filter((r) => Array.isArray(r) && r.length >= 2);
    const seen = new Set(state.pop3?.seen ?? []);
    const first = !state.pop3;
    const pending = list.filter(([, uid]) => !seen.has(uid)).slice(-MAX_PER_RUN);
    for (const [num, uid] of pending) {
      const raw = (await pop.RETR(Number(num))) as string;
      const m = await parseRaw(raw, `pop3-${a.id}-${uid}`);
      // POP3 has no search: on the first sync, skip what's older than the import window.
      if (!first || m.date >= since) out.push(m);
    }
    // Only UIDLs still on the server are remembered, so the list never grows beyond the mailbox.
    return { messages: out, state: { ...state, pop3: { seen: list.map(([, uid]) => uid) } } };
  } finally {
    await pop.QUIT().catch(() => {});
  }
}

function smtpTransport(a: Pick<EmailAccount, "smtpHost" | "smtpPort" | "smtpSecure" | "username" | "email">, pass: string) {
  return nodemailer.createTransport({
    host: a.smtpHost!,
    port: a.smtpPort ?? 465,
    secure: a.smtpSecure,
    requireTLS: !a.smtpSecure,
    auth: { user: a.username || a.email, pass },
    connectionTimeout: 15_000,
    greetingTimeout: 15_000,
    socketTimeout: TIMEOUT,
  });
}

/** Checks the credentials before saving an IMAP/POP3 mailbox (login on both servers). */
export async function verifyPasswordMailbox(a: Pick<EmailAccount, "provider" | "incomingHost" | "incomingPort" | "incomingSecure" | "smtpHost" | "smtpPort" | "smtpSecure" | "username" | "email">, pass: string) {
  try {
    if (a.provider === "imap") {
      const c = imapClient(a, pass);
      await c.connect();
      await c.logout().catch(() => {});
    } else {
      const pop = new Pop3Command({ user: a.username || a.email, password: pass, host: a.incomingHost!, port: a.incomingPort ?? 995, tls: a.incomingSecure, timeout: TIMEOUT });
      await pop.UIDL();
      await pop.QUIT().catch(() => {});
    }
  } catch (err) {
    throw new MailboxError(`No se pudo entrar en el servidor de entrada (${a.provider.toUpperCase()}): ${describe(err)}`);
  }
  try {
    await smtpTransport(a, pass).verify();
  } catch (err) {
    throw new MailboxError(`No se pudo entrar en el servidor de salida (SMTP): ${describe(err)}`);
  }
}

function describe(err: unknown) {
  const e = err as { code?: string; responseText?: string; authenticationFailed?: boolean; message?: string };
  if (e?.authenticationFailed || /auth|credentials|login|535|password/i.test(`${e?.code} ${e?.responseText} ${e?.message}`)) return "usuario o contraseña incorrectos.";
  if (/ENOTFOUND|EAI_AGAIN/.test(`${e?.code} ${e?.message}`)) return "no se encuentra el servidor.";
  if (/ETIMEDOUT|ECONNREFUSED|ECONNRESET|timeout/i.test(`${e?.code} ${e?.message}`)) return "el servidor no responde (revisa el puerto y el cifrado).";
  return (e?.responseText || e?.message || "error desconocido").slice(0, 160);
}

// ---------------------------------------------------------------- Gmail

const GMAIL = "https://gmail.googleapis.com/gmail/v1/users/me";

async function google<T>(token: string, url: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(url, { ...init, headers: { ...(init.headers ?? {}), authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(TIMEOUT) });
  if (!res.ok) throw new MailboxError(res.status === 401 || res.status === 403 ? "Gmail rechazó el acceso: vuelve a conectar tu buzón." : `Gmail respondió ${res.status}.`);
  return (await res.json()) as T;
}

async function gmailFetch(a: EmailAccount, since: Date) {
  const token = await oauthAccessToken(a);
  const ids: string[] = [];
  let pageToken: string | undefined;
  do {
    const u = new URL(`${GMAIL}/messages`);
    u.searchParams.set("q", `after:${Math.floor(since.getTime() / 1000)} -in:chats`);
    u.searchParams.set("maxResults", "100");
    if (pageToken) u.searchParams.set("pageToken", pageToken);
    const page = await google<{ messages?: { id: string }[]; nextPageToken?: string }>(token, u.toString());
    ids.push(...(page.messages ?? []).map((m) => m.id));
    pageToken = page.nextPageToken;
  } while (pageToken && ids.length < MAX_PER_RUN);
  const out: SyncedMessage[] = [];
  for (const id of ids.slice(0, MAX_PER_RUN)) {
    const m = await google<{ raw: string; sizeEstimate?: number }>(token, `${GMAIL}/messages/${id}?format=raw`);
    if ((m.sizeEstimate ?? 0) > MAX_RAW_BYTES) continue;
    out.push(await parseRaw(Buffer.from(m.raw, "base64url"), `gmail-${id}`));
  }
  return { messages: out };
}

// ---------------------------------------------------------------- Microsoft 365 (Graph)

const GRAPH = "https://graph.microsoft.com/v1.0/me";
type GraphAddress = { emailAddress?: { address?: string; name?: string } };
type GraphMessage = {
  id: string;
  internetMessageId?: string;
  subject?: string;
  from?: GraphAddress;
  toRecipients?: GraphAddress[];
  ccRecipients?: GraphAddress[];
  receivedDateTime?: string;
  sentDateTime?: string;
  isDraft?: boolean;
  body?: { content?: string };
};

async function graph<T>(token: string, url: string, init: RequestInit = {}): Promise<T | null> {
  const res = await fetch(url, { ...init, headers: { "content-type": "application/json", ...(init.headers ?? {}), authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(TIMEOUT) });
  if (!res.ok) throw new MailboxError(res.status === 401 || res.status === 403 ? "Microsoft rechazó el acceso: vuelve a conectar tu buzón." : `Microsoft 365 respondió ${res.status}.`);
  return res.status === 202 || res.status === 204 ? null : ((await res.json()) as T);
}

const addr = (xs: GraphAddress[] | undefined) => (xs ?? []).map((x) => x.emailAddress?.address ?? "").filter(Boolean);

async function microsoftFetch(a: EmailAccount, since: Date) {
  const token = await oauthAccessToken(a);
  const u = new URL(`${GRAPH}/messages`);
  u.searchParams.set("$filter", `receivedDateTime ge ${since.toISOString()}`);
  u.searchParams.set("$orderby", "receivedDateTime desc");
  u.searchParams.set("$top", "50");
  u.searchParams.set("$select", "id,internetMessageId,subject,from,toRecipients,ccRecipients,receivedDateTime,sentDateTime,isDraft,body");
  const out: SyncedMessage[] = [];
  let url: string | undefined = u.toString();
  while (url && out.length < MAX_PER_RUN) {
    const page: { value: GraphMessage[]; "@odata.nextLink"?: string } | null = await graph(token, url, { headers: { prefer: 'outlook.body-content-type="text"' } });
    for (const m of page?.value ?? []) {
      if (m.isDraft) continue;
      out.push({
        messageId: (m.internetMessageId ?? "").replace(/^<|>$/g, "") || `graph-${m.id}`,
        from: m.from?.emailAddress?.address ?? null,
        to: addr(m.toRecipients),
        cc: addr(m.ccRecipients),
        subject: (m.subject ?? "").trim() || "(sin asunto)",
        date: new Date(m.sentDateTime ?? m.receivedDateTime ?? Date.now()),
        text: m.body?.content ?? "",
      });
    }
    url = page?.["@odata.nextLink"];
  }
  return { messages: out };
}

// ---------------------------------------------------------------- Public API

export async function fetchNewMessages(a: EmailAccount, since: Date, state: SyncState): Promise<{ messages: SyncedMessage[]; state: SyncState }> {
  switch (a.provider) {
    case "imap":
      return imapFetch(a, since, state);
    case "pop3":
      return pop3Fetch(a, since, state);
    case "gmail":
      return { ...(await gmailFetch(a, since)), state };
    case "microsoft":
      return { ...(await microsoftFetch(a, since)), state };
    default:
      throw new MailboxError("Tipo de buzón no soportado.");
  }
}

/** Sends from the member's own mailbox; returns the Message-ID (to recognise it when the Sent folder syncs). */
export async function sendFromMailbox(a: EmailAccount, mail: Omit<OutgoingMail, "from">): Promise<{ messageId: string }> {
  const from = { name: a.displayName, address: a.email };
  if (a.provider === "microsoft") {
    const token = await oauthAccessToken(a);
    const draft = await graph<{ id: string; internetMessageId?: string }>(token, `${GRAPH}/messages`, {
      method: "POST",
      body: JSON.stringify({
        subject: mail.subject,
        body: { contentType: "HTML", content: mail.html },
        toRecipients: [{ emailAddress: { address: mail.to } }],
        attachments: (mail.attachments ?? []).map((f) => ({ "@odata.type": "#microsoft.graph.fileAttachment", name: f.filename, contentType: f.contentType ?? "application/octet-stream", contentBytes: f.content.toString("base64") })),
      }),
    });
    if (!draft) throw new MailboxError("Microsoft 365 no creó el mensaje.");
    await graph(token, `${GRAPH}/messages/${encodeURIComponent(draft.id)}/send`, { method: "POST" });
    return { messageId: (draft.internetMessageId ?? "").replace(/^<|>$/g, "") || `graph-${draft.id}` };
  }

  const { raw, messageId } = await composeMime({ ...mail, from });
  if (a.provider === "gmail") {
    const token = await oauthAccessToken(a);
    await google(token, `${GMAIL}/messages/send`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ raw: raw.toString("base64url") }) });
    return { messageId };
  }

  const pass = password(a);
  try {
    await smtpTransport(a, pass).sendMail({ envelope: { from: a.email, to: [mail.to] }, raw });
  } catch (err) {
    throw new MailboxError(`El servidor SMTP rechazó el envío: ${describe(err)}`);
  }
  // IMAP servers don't store what SMTP sends: keep a copy in "Sent" (best effort).
  if (a.provider === "imap") {
    const client = imapClient(a, pass);
    try {
      await client.connect();
      const sent = (await client.list()).find((b) => b.specialUse === "\\Sent")?.path;
      if (sent) await client.append(sent, raw, ["\\Seen"]);
    } catch {
      // The email was sent; only the copy failed.
    } finally {
      await client.logout().catch(() => {});
    }
  }
  return { messageId };
}
