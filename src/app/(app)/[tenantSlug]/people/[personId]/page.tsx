import React from "react";
import { isAiReady } from "@/features/ai/providers/types";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { ownerScope, permissionsFor, requirePageContext } from "@/lib/tenant";
import { getActivities, getMembers, getNotes, getTasks } from "@/lib/queries";
import { personName } from "@/lib/crm";
import { PersonRecord } from "@/features/people/components/person-record";
import { neighbours } from "@/features/records/nav";

export default async function PersonDetailPage({ params }: { params: Promise<{ tenantSlug: string; personId: string }> }) {
  const { tenantSlug, personId } = await params;
  const ctx = await requirePageContext(tenantSlug, "people");

  const person = await prisma.person.findFirst({
    where: { id: personId, tenantId: ctx.tenant.id, ...ownerScope(ctx) },
    include: {
      company: { select: { id: true, name: true } },
      leads: { orderBy: { createdAt: "desc" } },
      emails: { orderBy: { sentAt: "desc" }, take: 50 },
    },
  });
  if (!person) notFound();

  const [members, notes, tasks, activities, order] = await Promise.all([
    getMembers(ctx.tenant.id),
    getNotes(ctx.tenant.id, "PERSON", person.id),
    getTasks(ctx.tenant.id, { relatedEntityType: "PERSON", relatedEntityId: person.id }),
    getActivities(ctx.tenant.id, {
      OR: [
        { entityType: "PERSON", entityId: person.id },
        { entityType: "LEAD", entityId: { in: person.leads.map((l) => l.id) } },
      ],
    }),
    // Same default order as the people list, for the previous/next arrows.
    prisma.person.findMany({ where: { tenantId: ctx.tenant.id, ...ownerScope(ctx) }, orderBy: { createdAt: "desc" }, select: { id: true } }),
  ]);

  const { company, leads, emails, ...fields } = person;

  return (
    <PersonRecord
      aiReady={isAiReady(ctx.tenant)}
      tenantSlug={tenantSlug}
      person={JSON.parse(JSON.stringify(fields))}
      displayName={personName(person)}
      company={company}
      leads={leads.map((l) => ({ id: l.id, name: l.name, status: l.status, value: l.value, currency: l.currency }))}
      emails={emails.map((e) => ({
        id: e.id,
        subject: e.subject,
        body: e.body,
        direction: e.direction,
        status: e.status,
        sentAt: e.sentAt.toISOString(),
        toEmail: e.toEmail,
        fromEmail: e.fromEmail,
      }))}
      members={members}
      notes={notes}
      tasks={tasks}
      activities={activities}
      currentUserId={ctx.userId}
      permissions={permissionsFor(ctx.membership)}
      nav={neighbours(order.map((x) => x.id), person.id)}
    />
  );
}
