import React from "react";
import { prisma } from "@/lib/prisma";
import { ownerScope, permissionsFor, requirePageContext } from "@/lib/tenant";
import { personName } from "@/lib/crm";
import { LeadsClient } from "@/features/leads/components/leads-client";
import { hasPendingPerson, parsePendingContact, pendingContactName } from "@/features/leads/pending-contact";

export default async function LeadsPage({ params }: { params: Promise<{ tenantSlug: string }> }) {
  const { tenantSlug } = await params;
  const ctx = await requirePageContext(tenantSlug, "leads");
  const scope = ownerScope(ctx);

  const [leads, companies, people] = await Promise.all([
    prisma.lead.findMany({
      where: { tenantId: ctx.tenant.id, ...scope },
      orderBy: { createdAt: "desc" },
      include: {
        company: { select: { id: true, name: true, logoUrl: true } },
        person: { select: { name: true, lastName: true } },
        owner: { select: { name: true, email: true } },
      },
    }),
    prisma.company.findMany({ where: { tenantId: ctx.tenant.id, ...scope }, select: { id: true, name: true, logoUrl: true }, orderBy: { name: "asc" } }),
    prisma.person.findMany({
      where: { tenantId: ctx.tenant.id, ...scope },
      select: { id: true, name: true, lastName: true, companyId: true },
      orderBy: { name: "asc" },
    }),
  ]);

  // A web form submitter / company not saved yet still shows by name.
  const contactName = (l: (typeof leads)[number]) => {
    if (l.person) return personName(l.person);
    const pc = parsePendingContact(l.pendingContact);
    return pc && hasPendingPerson(pc) ? pendingContactName(pc) : null;
  };
  const rows = leads.map((l) => ({
    id: l.id,
    name: l.name,
    status: l.status,
    value: l.value,
    currency: l.currency,
    probability: l.probability,
    source: l.source,
    dueDate: l.dueDate?.toISOString() ?? null,
    companyId: l.company?.id ?? null,
    companyName: l.company?.name ?? parsePendingContact(l.pendingContact)?.company ?? null,
    companyLogoUrl: l.company?.logoUrl ?? null,
    personName: contactName(l),
    owner: l.owner?.name || l.owner?.email || null,
    hasNotes: Boolean(l.notes),
    createdAt: l.createdAt.toISOString(),
  }));

  return (
    <LeadsClient rows={rows} tenantSlug={tenantSlug} permissions={permissionsFor(ctx.membership)} companies={companies} people={people} />
  );
}
