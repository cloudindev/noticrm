import "server-only";

import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

// User-supplied IMAP/POP3/SMTP hosts: public internet only (no loopback, private, link-local or
// metadata addresses), so a mailbox form can't be used to probe NotiCRM's own network.

const HOST_RE = /^(?=.{1,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;

export function isPrivateAddress(ip: string): boolean {
  if (isIP(ip) === 6) {
    const v = ip.toLowerCase();
    if (v === "::1" || v === "::" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe80")) return true;
    const mapped = /::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(v)?.[1];
    return mapped ? isPrivateAddress(mapped) : false;
  }
  const [a, b] = ip.split(".").map(Number);
  return (
    a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 198 && (b === 18 || b === 19)) || a >= 224
  );
}

/** Throws a user-facing error unless `host` is a public DNS name that resolves to public addresses. */
export async function assertPublicHost(host: string) {
  const h = host.trim().toLowerCase();
  if (!HOST_RE.test(h)) throw new MailboxError(`«${host}» no es un servidor válido (usa un nombre, por ejemplo imap.tudominio.com).`);
  let addrs: { address: string }[];
  try {
    addrs = await lookup(h, { all: true });
  } catch {
    throw new MailboxError(`No se encuentra el servidor «${host}».`);
  }
  if (!addrs.length || addrs.some((a) => isPrivateAddress(a.address))) throw new MailboxError(`El servidor «${host}» no es accesible desde NotiCRM.`);
}

export class MailboxError extends Error {}
