"use client";

import React, { useState } from "react";
import { Building2, Globe, Mail, Phone, Plus, User } from "lucide-react";
import { RecordShell, RelatedList } from "@/features/records/components/record-shell";
import { EditableDescription, RecordAttributes } from "@/features/records/components/record-attributes";
import { RecordNotes } from "@/features/records/components/record-notes";
import { RecordTasks } from "@/features/records/components/record-tasks";
import { RecordTimeline } from "@/features/records/components/record-timeline";
import { EntityIcon } from "@/features/records/components/record-picker";
import { COMPANY_FIELDS, COMPANY_STATUS } from "@/features/records/fields";
import { stageColor, stageLabel, OPEN_STAGES } from "@/features/leads/constants";
import { formatMoney } from "@/lib/crm-client";
import type { ActivityDTO, MemberItem, NoteDTO, TaskDTO } from "@/lib/queries";
import type { Permissions } from "@/lib/tenant";
import { Button } from "@/components/ui/button";
import { PersonCreatorModal } from "@/features/people/components/person-creator-modal";
import { LeadCreatorModal } from "@/features/leads/components/lead-creator-modal";
import { categoryTree, type CategoryDTO } from "../categories";
import { CategoryChips, CompanyCategoriesValue } from "./company-categories";
import { valueBtnCls } from "@/features/records/components/record-attributes";
import { RecordNav } from "@/features/records/components/record-nav";
import type { RecordNeighbours } from "@/features/records/nav";
import { RecordDocuments } from "@/features/leads/components/lead-documents";
import type { LeadDocumentDTO } from "@/features/leads/documents";
import { cn } from "@/lib/utils";
import { EmailComposer } from "@/features/emails/components/email-composer";

type Company = Record<string, unknown> & { id: string; name: string; logoUrl: string | null; website: string | null };

interface Props {
  tenantSlug: string;
  company: Company;
  people: { id: string; name: string; jobTitle: string | null; email: string | null }[];
  leads: { id: string; name: string; status: string; value: number | null; currency: string }[];
  members: MemberItem[];
  notes: NoteDTO[];
  tasks: TaskDTO[];
  activities: ActivityDTO[];
  currentUserId: string;
  permissions: Permissions;
  extraTabs?: { id: string; label: string; count?: number; content: React.ReactNode }[];
  /** Workspace company types/subtypes and the ones this company has. */
  categories: CategoryDTO[];
  categoryIds: string[];
  /** Neighbours in the default list order, used when the user did not come from the list. */
  nav: RecordNeighbours;
  /** The workspace has AI configured: the email composer offers «Redactar con IA». */
  aiReady?: boolean;
  /** The company's documents plus its opportunities'. */
  documents: LeadDocumentDTO[];
}

export function CompanyRecord(p: Props) {
  const [values, setValues] = useState<Record<string, unknown>>(p.company);
  // Take fresh server data after a save revalidates the page (e.g. closedAt, probability, logo).
  const [syncedCompany, setSyncedCompany] = useState(p.company);
  if (p.company !== syncedCompany) {
    setSyncedCompany(p.company);
    setValues(p.company);
  }
  const [personOpen, setPersonOpen] = useState(false);
  const [leadOpen, setLeadOpen] = useState(false);
  const [emailOpen, setEmailOpen] = useState(false);
  const onChange = (field: string, value: unknown) => setValues((v) => ({ ...v, [field]: value }));

  const name = (values.name as string) || p.company.name;
  const openLeads = p.leads.filter((l) => OPEN_STAGES.includes(l.status as never));
  const wonValue = p.leads.filter((l) => l.status === "WON").reduce((s, l) => s + (l.value ?? 0), 0);
  const pipelineValue = openLeads.reduce((s, l) => s + (l.value ?? 0), 0);
  const status = COMPANY_STATUS.find((s) => s.value === values.status)?.label;
  const tree = categoryTree(p.categories);
  const attrProps = {
    tenantSlug: p.tenantSlug,
    entityType: "COMPANY" as const,
    recordId: p.company.id,
    fields: COMPANY_FIELDS,
    values,
    members: p.members,
    canEdit: p.permissions.canEdit,
    canCreate: p.permissions.canCreate,
    onChange,
  };

  const overview = (
    <div className="space-y-9">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Stat label="Oportunidades abiertas" value={String(openLeads.length)} />
        <Stat label="Pipeline abierto" value={formatMoney(pipelineValue)} />
        <Stat label="Ganado" value={formatMoney(wonValue)} />
        <Stat label="Contactos" value={String(p.people.length)} />
      </div>

      <div className="space-y-2">
        <h3 className="text-sm font-semibold">Descripción</h3>
        <EditableDescription {...attrProps} field="notes" placeholder="¿A qué se dedica esta empresa? Añade contexto útil para el equipo…" />
      </div>

      <RelatedList
        title="Contactos"
        empty="Esta empresa no tiene contactos todavía."
        action={
          p.permissions.canCreate && (
            <Button variant="ghost" size="sm" className="gap-1" onClick={() => setPersonOpen(true)}>
              <Plus size={14} /> Añadir
            </Button>
          )
        }
        items={p.people.map((x) => ({
          id: x.id,
          href: `/${p.tenantSlug}/people/${x.id}`,
          icon: <EntityIcon type="PERSON" size={11} />,
          title: x.name,
          subtitle: [x.jobTitle, x.email].filter(Boolean).join(" · "),
        }))}
      />

      <RelatedList
        title="Oportunidades"
        empty="Sin oportunidades con esta empresa."
        action={
          p.permissions.canCreate && (
            <Button variant="ghost" size="sm" className="gap-1" onClick={() => setLeadOpen(true)}>
              <Plus size={14} /> Nueva
            </Button>
          )
        }
        items={p.leads.map((l) => ({
          id: l.id,
          href: `/${p.tenantSlug}/leads/${l.id}`,
          icon: <EntityIcon type="LEAD" size={11} />,
          title: l.name,
          subtitle: null,
          right: (
            <div className="flex items-center gap-3 text-xs">
              <span className="text-muted-foreground">{formatMoney(l.value)}</span>
              <span className="inline-flex items-center gap-1.5 rounded-md border border-border/60 px-1.5 py-0.5">
                <span className={`h-1.5 w-1.5 rounded-full ${stageColor(l.status)}`} />
                {stageLabel(l.status)}
              </span>
            </div>
          ),
        }))}
      />

      <RecordDocuments
        compact
        tenantSlug={p.tenantSlug}
        owner={{ type: "COMPANY", id: p.company.id }}
        documents={p.documents}
        canUpload={p.permissions.canEdit}
        canDeleteAny={p.permissions.canDelete}
        currentUserId={p.currentUserId}
      />

      <div className="space-y-3">
        <h3 className="text-sm font-semibold">Actividad reciente</h3>
        <RecordTimeline activities={p.activities.slice(0, 6)} />
      </div>
    </div>
  );

  const website = values.website as string | null;
  return (
    <>
      <RecordShell
        tenantSlug={p.tenantSlug}
        entityType="COMPANY"
        recordId={p.company.id}
        title={name}
        subtitle={
          <span className="flex items-center flex-wrap gap-x-3 gap-y-1">
            {status && <span className="rounded-md bg-muted px-1.5 py-0.5 text-xs font-medium text-foreground">{status}</span>}
            <CategoryChips tree={tree} ids={p.categoryIds} />
            {website && (
              <a href={website} target="_blank" rel="noreferrer" className="flex items-center gap-1 hover:text-foreground">
                <Globe size={13} /> {website.replace(/^https?:\/\//, "")}
              </a>
            )}
            {values.email ? (
              <a href={`mailto:${values.email}`} className="flex items-center gap-1 hover:text-foreground">
                <Mail size={13} /> {String(values.email)}
              </a>
            ) : null}
            {values.phone ? (
              <a href={`tel:${values.phone}`} className="flex items-center gap-1 hover:text-foreground">
                <Phone size={13} /> {String(values.phone)}
              </a>
            ) : null}
          </span>
        }
        avatar={
          <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-border/60 bg-[#2f6bff]/10 text-[#2f6bff] overflow-hidden shrink-0">
            {p.company.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.company.logoUrl} alt="" className="h-full w-full object-cover" />
            ) : values.entityType === "INDIVIDUAL" ? (
              <User size={22} />
            ) : (
              <Building2 size={22} />
            )}
          </div>
        }
        actions={
          <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setEmailOpen(true)}>
            <Mail size={14} /> Email
          </Button>
        }
        titleAside={
          <RecordNav
            tenantSlug={p.tenantSlug}
            entityType="COMPANY"
            recordId={p.company.id}
            hrefFor={(id) => `/${p.tenantSlug}/companies/${id}`}
            fallback={p.nav}
            noun="empresa"
          />
        }
        backHref={`/${p.tenantSlug}/companies`}
        backLabel="Empresas"
        canDelete={p.permissions.canDelete}
        sidebar={
          <RecordAttributes
            {...attrProps}
            slots={[
              {
                key: "categories",
                after: "status",
                label: "Tipo",
                content: (
                  <CompanyCategoriesValue
                    tenantSlug={p.tenantSlug}
                    companyId={p.company.id}
                    categories={p.categories}
                    initialIds={p.categoryIds}
                    canEdit={p.permissions.canEdit}
                    manageHref={p.permissions.isAdmin ? `/${p.tenantSlug}/settings/company-types` : undefined}
                    className={cn(valueBtnCls, "whitespace-normal h-auto")}
                  />
                ),
              },
            ]}
          />
        }
        tabs={[
          { id: "overview", label: "Resumen", content: overview },
          { id: "activity", label: "Actividad", count: p.activities.length, content: <RecordTimeline activities={p.activities} /> },
          {
            id: "notes",
            label: "Notas",
            count: p.notes.length,
            content: (
              <RecordNotes
                tenantSlug={p.tenantSlug}
                entityType="COMPANY"
                entityId={p.company.id}
                recordName={name}
                notes={p.notes}
                currentUserId={p.currentUserId}
                isAdmin={p.permissions.isAdmin}
              />
            ),
          },
          {
            id: "tasks",
            label: "Tareas",
            count: p.tasks.filter((t) => !t.completed).length,
            content: (
              <RecordTasks
                tenantSlug={p.tenantSlug}
                entityType="COMPANY"
                entityId={p.company.id}
                recordName={name}
                tasks={p.tasks}
                members={p.members}
                currentUserId={p.currentUserId}
                canCreate={p.permissions.canCreate}
                canDelete={p.permissions.canDelete}
              />
            ),
          },
          ...(p.extraTabs ?? []),
        ]}
      />
      <PersonCreatorModal
        open={personOpen}
        onOpenChange={setPersonOpen}
        tenantSlug={p.tenantSlug}
        companies={[{ id: p.company.id, name, logoUrl: p.company.logoUrl }]}
        defaultCompanyId={p.company.id}
      />
      <LeadCreatorModal
        open={leadOpen}
        onOpenChange={setLeadOpen}
        tenantSlug={p.tenantSlug}
        companies={[{ id: p.company.id, name, logoUrl: p.company.logoUrl }]}
        people={p.people.map((x) => ({ id: x.id, name: x.name, lastName: null, companyId: p.company.id }))}
        defaultCompanyId={p.company.id}
        canCreate={p.permissions.canCreate}
      />
      <EmailComposer
        open={emailOpen}
        onOpenChange={setEmailOpen}
        tenantSlug={p.tenantSlug}
        defaultTo={(values.email as string) ?? p.people.find((x) => x.email)?.email ?? ""}
        companyId={p.company.id}
        aiReady={p.aiReady}
      />
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="border border-border/60 rounded-xl p-3.5 bg-background">
      <div className="text-[11px] font-medium text-muted-foreground mb-3">{label}</div>
      <div className="text-[15px] font-semibold">{value}</div>
    </div>
  );
}
