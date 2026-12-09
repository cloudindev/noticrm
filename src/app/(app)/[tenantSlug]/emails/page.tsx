import React from "react";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { canAccess, isAdmin, permissionsFor, requirePageContext } from "@/lib/tenant";
import { personName } from "@/lib/crm";
import { EmailsInbox, type InboxEmail } from "@/features/emails/components/emails-inbox";
import { isAiReady } from "@/features/ai/providers/types";
import { syncMailboxInBackground } from "@/features/mailbox/server/auto-sync";

export const metadata = { title: "Correos | NotiCRM" };

const LIMIT = 500;

export default async function EmailsPage({ params }: { params: Promise<{ tenantSlug: string }> }) {
  const { tenantSlug } = await params;
  const ctx = await requirePageContext(tenantSlug);
  const m = ctx.membership;
  // New emails with contacts land in the CRM without waiting for the daily sync.
  syncMailboxInBackground(ctx.tenant.id, ctx.userId);

  // Members restricted to their own records only see emails they wrote or that hang off records they own.
  const scoped = !isAdmin(m) && m.visibilityScope === "OWNED";
  const where: Prisma.EmailActivityWhereInput = {
    tenantId: ctx.tenant.id,
    ...(scoped
      ? {
          OR: [
            { authorId: ctx.userId },
            { person: { ownerId: ctx.userId } },
            { company: { ownerId: ctx.userId } },
            { lead: { ownerId: ctx.userId } },
          ],
        }
      : {}),
  };

  const [rows, total] = await Promise.all([
    prisma.emailActivity.findMany({
      where,
      orderBy: { sentAt: "desc" },
      take: LIMIT,
      include: {
        person: { select: { id: true, name: true, lastName: true } },
        company: { select: { id: true, name: true } },
        lead: { select: { id: true, name: true } },
        author: { select: { name: true, email: true } },
      },
    }),
    prisma.emailActivity.count({ where }),
  ]);

  const show = {
    PERSON: canAccess(m, "people"),
    COMPANY: canAccess(m, "companies"),
    LEAD: canAccess(m, "leads"),
  };

  const emails: InboxEmail[] = rows.map((e) => ({
    id: e.id,
    subject: e.subject,
    body: e.body,
    direction: e.direction,
    status: e.status,
    sentAt: e.sentAt.toISOString(),
    fromEmail: e.fromEmail,
    toEmail: e.toEmail,
    authorName: e.author?.name || e.author?.email || null,
    links: [
      ...(e.person && show.PERSON ? [{ type: "PERSON" as const, id: e.person.id, name: personName(e.person) }] : []),
      ...(e.company && show.COMPANY ? [{ type: "COMPANY" as const, id: e.company.id, name: e.company.name }] : []),
      ...(e.lead && show.LEAD ? [{ type: "LEAD" as const, id: e.lead.id, name: e.lead.name }] : []),
    ],
  }));

  return (
    <EmailsInbox
      tenantSlug={tenantSlug}
      emails={emails}
      total={total}
      limit={LIMIT}
      canDelete={permissionsFor(m).canDelete}
      canCreate={m.role !== "READ_ONLY"}
      aiReady={isAiReady(ctx.tenant)}
    />
  );
}
