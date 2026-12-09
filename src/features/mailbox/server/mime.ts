import "server-only";

import { simpleParser, type AddressObject } from "mailparser";
import MailComposer from "nodemailer/lib/mail-composer";
import type { SyncedMessage } from "../match";

const addresses = (a: AddressObject | AddressObject[] | undefined) =>
  (Array.isArray(a) ? a : a ? [a] : []).flatMap((o) => o.value.map((v) => v.address ?? "")).filter(Boolean);

/** Parses a raw RFC 822 message. `fallbackId` is used when it has no Message-ID header. */
export async function parseRaw(raw: Buffer | string, fallbackId: string): Promise<SyncedMessage> {
  const m = await simpleParser(raw, { skipImageLinks: true, skipTextToHtml: true, skipTextLinks: true });
  return {
    messageId: (m.messageId ?? "").replace(/^<|>$/g, "").trim() || fallbackId,
    from: addresses(m.from)[0] ?? null,
    to: addresses(m.to),
    cc: addresses(m.cc),
    subject: (m.subject ?? "").trim() || "(sin asunto)",
    date: m.date ?? new Date(),
    text: (m.text ?? "").trim(),
  };
}

export type OutgoingMail = {
  from: { name?: string | null; address: string };
  to: string;
  subject: string;
  text: string;
  html: string;
  attachments?: { filename: string; content: Buffer; contentType?: string }[];
};

/** Builds the MIME message once (SMTP, Gmail and the IMAP "Sent" copy use the same bytes). */
export async function composeMime(m: OutgoingMail): Promise<{ raw: Buffer; messageId: string }> {
  const domain = m.from.address.split("@")[1] || "noticrm.com";
  const messageId = `${crypto.randomUUID()}@${domain}`;
  const composer = new MailComposer({
    from: m.from.name ? { name: m.from.name, address: m.from.address } : m.from.address,
    to: m.to,
    subject: m.subject,
    text: m.text,
    html: m.html,
    messageId: `<${messageId}>`,
    attachments: m.attachments?.map((a) => ({ filename: a.filename, content: a.content, contentType: a.contentType })),
  });
  const raw = await new Promise<Buffer>((resolve, reject) => composer.compile().build((err, buf) => (err ? reject(err) : resolve(buf))));
  return { raw, messageId };
}
