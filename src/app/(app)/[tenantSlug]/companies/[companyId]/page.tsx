import React from "react";
import { isAiReady } from "@/features/ai/providers/types";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { ownerScope, permissionsFor, requirePageContext } from "@/lib/tenant";
import { getActivities, getMembers, getNotes, getTasks } from "@/lib/queries";
import { personName } from "@/lib/crm";
import { CompanyRecord } from "@/features/companies/components/company-record";
import { isBillingInstalled, listSelect, toListItem } from "@/features/invoicing/server";
import { RecordBillingTab } from "@/features/invoicing/components/record-billing-tab";
import { getCompanyCategories } from "@/features/companies/categories-server";
import { neighbours } from "@/features/records/nav";
import { getLeadDocuments } from "@/features/leads/documents-server";
import { driveEnabled, driveStateFor } from "@/features/gdrive/server";
import { RecordDocuments } from "@/features/leads/components/lead-documents";
import { storageSummary } from "@/features/storage/server";

export default async function CompanyDetailPage({ params }: { params: Promise<{ tenantSlug: string; companyId: string }> }) {
  const { tenantSlug, companyId } = await params;
  const ctx = await requirePageContext(tenantSlug, "companies");

  const company = await prisma.company.findFirst({
    where: { id: companyId, tenantId: ctx.tenant.id, ...ownerScope(ctx) },
    include: {
      people: { orderBy: { createdAt: "desc" } },
      leads: { orderBy: { createdAt: "desc" } },
      categories: { select: { id: true } },
    },
  });
  if (!company) notFound();

  const [members, notes, tasks, activities, categories, order, documents] = await Promise.all([
    getMembers(ctx.tenant.id),
    getNotes(ctx.tenant.id, "COMPANY", company.id),
    getTasks(ctx.tenant.id, { relatedEntityType: "COMPANY", relatedEntityId: company.id }),
    getActivities(ctx.tenant.id, {
      OR: [
        { entityType: "COMPANY", entityId: company.id },
        { entityType: "PERSON", entityId: { in: company.people.map((p) => p.id) } },
        { entityType: "LEAD", entityId: { in: company.leads.map((l) => l.id) } },
      ],
    }),
    getCompanyCategories(ctx.tenant.id),
    // Same default order as the companies list, for the previous/next arrows.
    prisma.company.findMany({ where: { tenantId: ctx.tenant.id, ...ownerScope(ctx) }, orderBy: { createdAt: "desc" }, select: { id: true } }),
    // The company's own documents plus those of its opportunities (the ones this member can see).
    getLeadDocuments(ctx.tenant.id, { OR: [{ companyId: company.id }, { lead: { companyId: company.id, ...ownerScope(ctx) } }] }, { drive: driveEnabled(ctx) }),
  ]);
  const nav = neighbours(order.map((c) => c.id), company.id);
  const perms = permissionsFor(ctx.membership);
  const drive = await driveStateFor(ctx, { type: "COMPANY", id: company.id }, `/${tenantSlug}/companies/${company.id}`);
  const storage = await storageSummary(ctx.tenant);

  const { people, leads, categories: companyCategories, ...fields } = company;

  // Facturación module: invoices & quotes issued to this company.
  const billing = isBillingInstalled(ctx.tenant);
  const canCreate = permissionsFor(ctx.membership).canCreate;
  const billingDocs = billing
    ? (await prisma.invoice.findMany({ where: { tenantId: ctx.tenant.id, companyId: company.id }, select: listSelect, orderBy: { createdAt: "desc" } })).map(toListItem)
    : [];

  return (
    <CompanyRecord
      aiReady={isAiReady(ctx.tenant)}
      tenantSlug={tenantSlug}
      company={JSON.parse(JSON.stringify(fields))}
      people={people.map((p) => ({ id: p.id, name: personName(p), jobTitle: p.jobTitle, email: p.email }))}
      leads={leads.map((l) => ({ id: l.id, name: l.name, status: l.status, value: l.value, currency: l.currency }))}
      members={members}
      notes={notes}
      tasks={tasks}
      activities={activities}
      currentUserId={ctx.userId}
      permissions={permissionsFor(ctx.membership)}
      categories={categories}
      categoryIds={companyCategories.map((c) => c.id)}
      nav={nav}
      documents={documents}
      extraTabs={[
        ...(billing
          ? [
              {
                id: "billing",
                label: "Facturas",
                count: billingDocs.length,
                content: (
                  <RecordBillingTab
                    tenantSlug={tenantSlug}
                    docs={billingDocs}
                    empty="Esta empresa no tiene facturas ni presupuestos todavía."
                    actions={
                      canCreate
                        ? [
                            { href: `/${tenantSlug}/billing/new?kind=quote&companyId=${company.id}`, label: "Presupuesto" },
                            { href: `/${tenantSlug}/billing/new?kind=invoice&companyId=${company.id}`, label: "Factura", primary: true },
                          ]
                        : []
                    }
                  />
                ),
              },
            ]
          : []),
        {
          id: "documents",
          label: "Documentos",
          count: documents.length,
          content: (
            <RecordDocuments
              tenantSlug={tenantSlug}
              owner={{ type: "COMPANY", id: company.id }}
              documents={documents}
              canUpload={perms.canEdit}
              canDeleteAny={perms.canDelete}
              currentUserId={ctx.userId}
              emptyText="Esta empresa no tiene documentos todavía."
              drive={drive}
              storage={storage}
            />
          ),
        },
      ]}
    />
  );
}
