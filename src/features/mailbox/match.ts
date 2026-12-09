/**
 * Mailbox sync, pure part: which messages belong in the CRM and to whom.
 * Only emails exchanged with known contacts (or companies, by their website's domain) are imported.
 */

export type SyncedMessage = {
  /** RFC Message-ID (without <>), or a provider id when missing. */
  messageId: string;
  from: string | null;
  to: string[];
  cc: string[];
  subject: string;
  date: Date;
  text: string;
};

/** Webmail and ISP domains: sharing one never makes two people colleagues. */
export const PUBLIC_DOMAINS = new Set([
  "gmail.com", "googlemail.com", "hotmail.com", "hotmail.es", "outlook.com", "outlook.es", "live.com", "live.es", "msn.com",
  "yahoo.com", "yahoo.es", "ymail.com", "icloud.com", "me.com", "mac.com", "aol.com", "gmx.com", "gmx.es", "proton.me",
  "protonmail.com", "zoho.com", "mail.com", "telefonica.net", "movistar.es", "orange.es", "vodafone.es", "terra.es",
]);

export const normEmail = (e: string | null | undefined) => (e ?? "").trim().toLowerCase();
export const domainOf = (email: string) => normEmail(email).split("@")[1] ?? "";

/** "https://www.acme.es/contacto" → "acme.es". */
export function websiteDomain(website: string | null | undefined): string | null {
  if (!website) return null;
  try {
    const host = new URL(/^https?:\/\//i.test(website) ? website : `https://${website}`).hostname.toLowerCase();
    return host.replace(/^www\./, "") || null;
  } catch {
    return null;
  }
}

/** Direction from the mailbox owner's point of view, and the other side's addresses. */
export function counterparts(m: SyncedMessage, ownAddresses: Set<string>) {
  const from = normEmail(m.from);
  const outbound = ownAddresses.has(from);
  const others = (outbound ? [...m.to, ...m.cc] : [from]).map(normEmail).filter((a) => a && !ownAddresses.has(a));
  return { direction: outbound ? ("OUTBOUND" as const) : ("INBOUND" as const), addresses: [...new Set(others)] };
}

export type ContactIndex = {
  people: Map<string, { id: string; companyId: string | null }>;
  companiesByDomain: Map<string, string>;
};

/** The person (and company) a message is about: first known contact, else a company by email domain. */
export function linkFor(addresses: string[], idx: ContactIndex): { personId: string | null; companyId: string | null; address: string } | null {
  for (const a of addresses) {
    const p = idx.people.get(a);
    if (p) return { personId: p.id, companyId: p.companyId, address: a };
  }
  for (const a of addresses) {
    const d = domainOf(a);
    if (!d || PUBLIC_DOMAINS.has(d)) continue;
    const companyId = idx.companiesByDomain.get(d);
    if (companyId) return { personId: null, companyId, address: a };
  }
  return null;
}

/** Plain-text body for the CRM: quoted replies trimmed, size capped. */
export function cleanBody(text: string): string {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const cut = lines.findIndex((l, i) => i > 0 && (/^(El|On) .{4,200}(escribió|wrote):\s*$/.test(l.trim()) || /^-{2,}\s*(Mensaje original|Original Message)/i.test(l.trim()) || /^>/.test(l)));
  const body = (cut > 0 ? lines.slice(0, cut) : lines).join("\n").replace(/\n{3,}/g, "\n\n").trim();
  return body.slice(0, 20_000) || "(sin texto)";
}
