import "server-only";

import { Prisma, type EmailAccount } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/crm";
import { cleanBody, counterparts, linkFor, normEmail, websiteDomain, type ContactIndex, type SyncedMessage } from "../match";
import { MailboxError } from "./host-guard";
import { fetchNewMessages, type SyncState } from "./providers";

/** First sync imports the last 30 days; later runs look back one day past the last sync (ids dedupe). */
const FIRST_WINDOW_MS = 30 * 24 * 3600_000;
const OVERLAP_MS = 24 * 3600_000;
/** A sync older than this is considered stuck and can be taken over. */
const LOCK_MS = 3 * 60_000;
/** Pages that trigger a background sync do it at most this often. */
export const AUTO_SYNC_EVERY_MS = 3 * 60_000;

export type SyncResult = { imported: number; scanned: number; busy?: boolean } | { error: string };

async function contactIndex(tenantId: string, addresses: string[]): Promise<ContactIndex> {
  const [people, companies] = await Promise.all([
    addresses.length
      ? prisma.person.findMany({ where: { tenantId, OR: addresses.map((a) => ({ email: { equals: a, mode: "insensitive" as const } })) }, select: { id: true, email: true, companyId: true } })
      : [],
    prisma.company.findMany({ where: { tenantId, website: { not: null } }, select: { id: true, website: true } }),
  ]);
  const idx: ContactIndex = { people: new Map(), companiesByDomain: new Map() };
  for (const p of people) if (p.email) idx.people.set(normEmail(p.email), { id: p.id, companyId: p.companyId });
  for (const c of companies) {
    const d = websiteDomain(c.website);
    if (d && !idx.companiesByDomain.has(d)) idx.companiesByDomain.set(d, c.id);
  }
  return idx;
}

/** Imports the messages exchanged with known contacts. Returns how many were added. */
export async function importMessages(account: Pick<EmailAccount, "id" | "tenantId" | "userId" | "email">, messages: SyncedMessage[], opts: { logActivities: boolean }) {
  const own = new Set([normEmail(account.email)]);
  const prepared = messages.map((m) => ({ m, ...counterparts(m, own) }));
  const idx = await contactIndex(account.tenantId, [...new Set(prepared.flatMap((p) => p.addresses))]);
  let imported = 0;
  for (const { m, direction, addresses } of prepared.sort((a, b) => a.m.date.getTime() - b.m.date.getTime())) {
    const link = linkFor(addresses, idx);
    if (!link) continue;
    // Already in NotiCRM: same Message-ID (synced by another member, or sent from here).
    if (await prisma.emailActivity.findFirst({ where: { tenantId: account.tenantId, messageId: m.messageId }, select: { id: true } })) continue;
    // Sent from NotiCRM before the Message-ID was known (Microsoft) or by an older version: same email, same minute range.
    if (direction === "OUTBOUND") {
      const twin = await prisma.emailActivity.findFirst({
        where: {
          tenantId: account.tenantId,
          messageId: null,
          direction: "OUTBOUND",
          authorId: account.userId,
          toEmail: { equals: link.address, mode: "insensitive" },
          subject: m.subject,
          sentAt: { gte: new Date(m.date.getTime() - 10 * 60_000), lte: new Date(m.date.getTime() + 10 * 60_000) },
        },
        select: { id: true },
      });
      if (twin) {
        await prisma.emailActivity.update({ where: { id: twin.id }, data: { messageId: m.messageId, accountId: account.id } }).catch(() => {});
        continue;
      }
    }
    try {
      await prisma.emailActivity.create({
        data: {
          tenantId: account.tenantId,
          personId: link.personId,
          companyId: link.companyId,
          authorId: account.userId,
          accountId: account.id,
          messageId: m.messageId,
          direction,
          status: direction === "OUTBOUND" ? "SENT" : "RECEIVED",
          fromEmail: normEmail(m.from) || null,
          toEmail: direction === "OUTBOUND" ? link.address : normEmail(account.email),
          subject: m.subject.slice(0, 300),
          body: cleanBody(m.text),
          sentAt: m.date,
        },
      });
    } catch (err) {
      // A concurrent sync of a colleague's mailbox imported it first.
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") continue;
      throw err;
    }
    imported++;
    if (opts.logActivities) {
      const summary = direction === "OUTBOUND" ? `envió el email «${m.subject}»` : `recibió el email «${m.subject}»`;
      for (const [type, id] of [["PERSON", link.personId], ["COMPANY", link.companyId]] as const) {
        if (id) await logActivity({ tenantId: account.tenantId, entityType: type, entityId: id, type: "EMAIL_LOGGED", actorId: account.userId, summary, data: { preview: cleanBody(m.text).slice(0, 140) } });
      }
    }
  }
  return imported;
}

/** Syncs one mailbox (skipped when another sync of it is running). Never throws. */
export async function syncAccount(accountId: string): Promise<SyncResult> {
  const now = new Date();
  const claimed = await prisma.emailAccount.updateMany({
    where: { id: accountId, OR: [{ syncingAt: null }, { syncingAt: { lt: new Date(now.getTime() - LOCK_MS) } }] },
    data: { syncingAt: now },
  });
  if (!claimed.count) return { imported: 0, scanned: 0, busy: true };
  const account = await prisma.emailAccount.findUnique({ where: { id: accountId } });
  if (!account) return { error: "Buzón no encontrado" };
  try {
    const first = !account.lastSyncAt;
    const since = first ? new Date(now.getTime() - FIRST_WINDOW_MS) : new Date(account.lastSyncAt!.getTime() - OVERLAP_MS);
    const { messages, state } = await fetchNewMessages(account, since, (account.syncState ?? {}) as SyncState);
    // The first import fills the history quietly; afterwards each new email shows in the activity feed.
    const imported = await importMessages(account, messages, { logActivities: !first });
    await prisma.emailAccount.update({
      where: { id: account.id },
      data: { syncState: state as Prisma.InputJsonValue, lastSyncAt: now, status: "active", lastError: null, syncingAt: null },
    });
    return { imported, scanned: messages.length };
  } catch (err) {
    const message = err instanceof MailboxError ? err.message : `No se pudo sincronizar: ${((err as Error)?.message ?? "error").slice(0, 200)}`;
    if (!(err instanceof MailboxError)) console.warn(`[mailbox] sync ${account.id} (${account.provider}) failed: ${(err as Error)?.message ?? err}`);
    await prisma.emailAccount.update({ where: { id: account.id }, data: { status: "error", lastError: message, syncingAt: null } }).catch(() => {});
    return { error: message };
  }
}

/** Whether a page view should kick off a background sync of this member's mailbox. */
export async function accountDueForSync(tenantId: string, userId: string) {
  const a = await prisma.emailAccount.findUnique({ where: { tenantId_userId: { tenantId, userId } }, select: { id: true, lastSyncAt: true, syncingAt: true, status: true, updatedAt: true } });
  if (!a || a.syncingAt) return null;
  // A failing mailbox (expired token, wrong password) is retried every 15 minutes, not on every page.
  if (a.status === "error" && Date.now() - a.updatedAt.getTime() < 15 * 60_000) return null;
  return !a.lastSyncAt || Date.now() - a.lastSyncAt.getTime() > AUTO_SYNC_EVERY_MS ? a.id : null;
}

/** What the settings page shows about the member's mailbox (null when none is connected). */
export async function mailboxSummary(tenantId: string, userId: string) {
  const a = await prisma.emailAccount.findUnique({ where: { tenantId_userId: { tenantId, userId } } });
  if (!a) return null;
  return {
    provider: a.provider as "gmail" | "microsoft" | "imap" | "pop3",
    email: a.email,
    status: a.status,
    lastError: a.lastError,
    lastSyncAt: a.lastSyncAt?.toISOString() ?? null,
    syncing: Boolean(a.syncingAt && Date.now() - a.syncingAt.getTime() < LOCK_MS),
    imported: await prisma.emailActivity.count({ where: { tenantId, accountId: a.id } }),
  };
}
