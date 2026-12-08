import React from "react";
import { isAiReady } from "@/features/ai/providers/types";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { ownerScope, permissionsFor, requirePageContext } from "@/lib/tenant";
import { getActivities, getMembers, getNotes, getTasks } from "@/lib/queries";
import { personName } from "@/lib/crm";
import { LeadRecord } from "@/features/leads/components/lead-record";
import { neighbours } from "@/features/records/nav";
import { parsePendingContact } from "@/features/leads/pending-contact";
import { getLeadDocuments } from "@/features/leads/documents-server";
import { driveEnabled, driveStateFor } from "@/features/gdrive/server";
import { RecordDocuments } from "@/features/leads/components/lead-documents";
import { storageSummary } from "@/features/storage/server";
import { isBillingInstalled, listSelect, toListItem } from "@/features/invoicing/server";
import { RecordBillingTab } from "@/features/invoicing/components/record-billing-tab";
import Link from "next/link";
import { FileText } from "lucide-react";

export default async function LeadDetailPage({ params }: { params: Promise<{ tenantSlug: string; leadId: string }> }) {
  const { tenantSlug, leadId } = await params;
  const ctx = await requirePageContext(tenantSlug, "leads");

  const lead = await prisma.lead.findFirst({
    where: { id: leadId, tenantId: ctx.tenant.id, ...ownerScope(ctx) },
    include: {
      company: { include: { people: { orderBy: { createdAt: "asc" } } } },
      person: true,
      emails: { orderBy: { sentAt: "desc" }, take: 50 },
    },
  });
  if (!lead) notFound();

  const [members, notes, tasks, activities, order, documents] = await Promise.all([
    getMembers(ctx.tenant.id),
    getNotes(ctx.tenant.id, "LEAD", lead.id),
    getTasks(ctx.tenant.id, { relatedEntityType: "LEAD", relatedEntityId: lead.id }),
    getActivities(ctx.tenant.id, { entityType: "LEAD", entityId: lead.id }),
    // Same default order as the opportunities list, for the previous/next arrows.
    prisma.lead.findMany({ where: { tenantId: ctx.tenant.id, ...ownerScope(ctx) }, orderBy: { createdAt: "desc" }, select: { id: true } }),
    getLeadDocuments(ctx.tenant.id, { leadId }, { drive: driveEnabled(ctx) }),
  ]);
  const perms = permissionsFor(ctx.membership);
  const drive = await driveStateFor(ctx, { type: "LEAD", id: leadId }, `/${tenantSlug}/leads/${leadId}`);
  const storage = await storageSummary(ctx.tenant);

  const { company, person, emails, pendingContact, ...fields } = lead;

  // Facturación module: quotes & invoices linked to this opportunity.
  const billing = isBillingInstalled(ctx.tenant);
  const canCreate = permissionsFor(ctx.membership).canCreate;
  const billingDocs = billing
    ? (await prisma.invoice.findMany({ where: { tenantId: ctx.tenant.id, leadId: lead.id }, select: listSelect, orderBy: { createdAt: "desc" } })).map(toListItem)
    : [];
  const newQuoteHref = `/${tenantSlug}/billing/new?kind=quote&leadId=${lead.id}`;

  // Contacts: the primary person plus everyone at the linked company.
  const contacts = new Map<string, { id: string; name: string; jobTitle: string | null; email: string | null; phone: string | null; primary: boolean }>();
  if (person) contacts.set(person.id, { id: person.id, name: personName(person), jobTitle: person.jobTitle, email: person.email, phone: person.phone, primary: true });
  company?.people.forEach((p) => {
    if (!contacts.has(p.id)) contacts.set(p.id, { id: p.id, name: personName(p), jobTitle: p.jobTitle, email: p.email, phone: p.phone, primary: false });
  });

  return (
    <LeadRecord
      aiReady={isAiReady(ctx.tenant)}
      tenantSlug={tenantSlug}
      lead={JSON.parse(JSON.stringify(fields))}
      company={company ? { id: company.id, name: company.name, logoUrl: company.logoUrl, sector: company.sector, city: company.addressCity } : null}
      contacts={[...contacts.values()]}
      pendingContact={parsePendingContact(pendingContact)}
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
      nav={neighbours(order.map((x) => x.id), lead.id)}
      extraTabs={[
        ...(billing
          ? [
              {
                id: "billing",
                label: "Presupuestos y facturas",
                count: billingDocs.length,
                content: (
                  <RecordBillingTab
                    tenantSlug={tenantSlug}
                    docs={billingDocs}
                    empty="Esta oportunidad no tiene presupuestos ni facturas todavía."
                    actions={canCreate ? [{ href: newQuoteHref, label: "Nuevo presupuesto", primary: true }] : []}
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
              owner={{ type: "LEAD", id: lead.id }}
              emptyText="Esta oportunidad no tiene documentos todavía."
              drive={drive}
              storage={storage}
              documents={documents}
              canUpload={perms.canEdit}
              canDeleteAny={perms.canDelete}
              currentUserId={ctx.userId}
            />
          ),
        },
      ]}
      headerActions={
        billing && canCreate ? (
          <Link
            href={newQuoteHref}
            className="inline-flex h-7 items-center gap-1.5 rounded-[min(var(--radius-md),12px)] border border-border bg-background px-2.5 text-[0.8rem] font-medium hover:bg-muted"
          >
            <FileText size={14} /> Presupuesto
          </Link>
        ) : undefined
      }
      relationNames={{
        ...(company ? { [company.id]: company.name } : {}),
        ...(person ? { [person.id]: personName(person) } : {}),
      }}
    />
  );
}
