import React from "react";
import { prisma } from "@/lib/prisma";
import { ownerScope, permissionsFor, requirePageContext } from "@/lib/tenant";
import { CompaniesClient } from "@/features/companies/components/companies-client";
import { OPEN_STAGES } from "@/features/leads/constants";
import { getCompanyCategories } from "@/features/companies/categories-server";

export default async function CompaniesPage({ params }: { params: Promise<{ tenantSlug: string }> }) {
  const { tenantSlug } = await params;
  const ctx = await requirePageContext(tenantSlug, "companies");

  const [companies, categories] = await Promise.all([
    prisma.company.findMany({
      where: { tenantId: ctx.tenant.id, ...ownerScope(ctx) },
      orderBy: { createdAt: "desc" },
      include: {
        owner: { select: { name: true, email: true } },
        _count: { select: { people: true } },
        leads: { where: { status: { in: OPEN_STAGES } }, select: { value: true } },
        categories: { select: { id: true } },
      },
    }),
    getCompanyCategories(ctx.tenant.id),
  ]);

  const rows = companies.map((c) => ({
    id: c.id,
    name: c.name,
    logoUrl: c.logoUrl,
    entityType: c.entityType,
    description: c.notes,
    status: c.status,
    categoryIds: c.categories.map((x) => x.id),
    sector: c.sector,
    website: c.website,
    country: c.addressCountry,
    city: c.addressCity,
    foundationYear: c.foundationYear,
    employeeCount: c.employeeCount,
    owner: c.owner?.name || c.owner?.email || null,
    peopleCount: c._count.people,
    openLeads: c.leads.length,
    pipeline: c.leads.reduce((s, l) => s + (l.value ?? 0), 0),
    createdAt: c.createdAt.toISOString(),
  }));

  return <CompaniesClient rows={rows} tenantSlug={tenantSlug} permissions={permissionsFor(ctx.membership)} categories={categories} />;
}
