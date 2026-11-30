import React from "react";
import { prisma } from "@/lib/prisma";
import { ownerScope, permissionsFor, requirePageContext } from "@/lib/tenant";
import { personName } from "@/lib/crm";
import { PeopleClient } from "@/features/people/components/people-client";

export default async function PeoplePage({ params }: { params: Promise<{ tenantSlug: string }> }) {
  const { tenantSlug } = await params;
  const ctx = await requirePageContext(tenantSlug, "people");

  const [people, companies] = await Promise.all([
    prisma.person.findMany({
      where: { tenantId: ctx.tenant.id, ...ownerScope(ctx) },
      orderBy: { createdAt: "desc" },
      include: {
        company: { select: { id: true, name: true, logoUrl: true } },
        owner: { select: { name: true, email: true } },
        _count: { select: { leads: true } },
      },
    }),
    prisma.company.findMany({
      where: { tenantId: ctx.tenant.id, ...ownerScope(ctx) },
      select: { id: true, name: true, logoUrl: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const rows = people.map((p) => ({
    id: p.id,
    name: personName(p),
    email: p.email,
    phone: p.phone,
    jobTitle: p.jobTitle,
    city: p.city,
    companyId: p.company?.id ?? null,
    companyName: p.company?.name ?? null,
    companyLogoUrl: p.company?.logoUrl ?? null,
    owner: p.owner?.name || p.owner?.email || null,
    leads: p._count.leads,
    createdAt: p.createdAt.toISOString(),
  }));

  return <PeopleClient rows={rows} companies={companies} tenantSlug={tenantSlug} permissions={permissionsFor(ctx.membership)} />;
}
