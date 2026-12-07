"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Building2, ExternalLink, Mail, Phone, Plus } from "lucide-react";
import { RecordShell, RelatedList } from "@/features/records/components/record-shell";
import { EditableDescription, RecordAttributes } from "@/features/records/components/record-attributes";
import { RecordNotes } from "@/features/records/components/record-notes";
import { RecordTasks } from "@/features/records/components/record-tasks";
import { RecordTimeline } from "@/features/records/components/record-timeline";
import { EntityIcon } from "@/features/records/components/record-picker";
import { PERSON_FIELDS } from "@/features/records/fields";
import { stageColor, stageLabel } from "@/features/leads/constants";
import { formatMoney } from "@/lib/crm-client";
import type { ActivityDTO, MemberItem, NoteDTO, TaskDTO } from "@/lib/queries";
import { initialsOf } from "@/lib/initials";
import type { Permissions } from "@/lib/tenant";
import { Button } from "@/components/ui/button";
import { LeadCreatorModal } from "@/features/leads/components/lead-creator-modal";
import { EmailComposer, EmailList, type EmailDTO } from "@/features/emails/components/email-composer";
import { RecordNav } from "@/features/records/components/record-nav";
import type { RecordNeighbours } from "@/features/records/nav";

interface Props {
  tenantSlug: string;
  person: Record<string, unknown> & { id: string; name: string };
  displayName: string;
  company: { id: string; name: string } | null;
  leads: { id: string; name: string; status: string; value: number | null; currency: string }[];
  emails: EmailDTO[];
  members: MemberItem[];
  notes: NoteDTO[];
  tasks: TaskDTO[];
  activities: ActivityDTO[];
  currentUserId: string;
  permissions: Permissions;
  /** Neighbours in the default list order, used when the user did not come from the list. */
  nav: RecordNeighbours;
  /** The workspace has AI configured: the email composer offers «Redactar con IA». */
  aiReady?: boolean;
}

export function PersonRecord(p: Props) {
  const [values, setValues] = useState<Record<string, unknown>>(p.person);
  // Take fresh server data after a save revalidates the page (e.g. closedAt, probability, logo).
  const [syncedPerson, setSyncedPerson] = useState(p.person);
  if (p.person !== syncedPerson) {
    setSyncedPerson(p.person);
    setValues(p.person);
  }
  const [leadOpen, setLeadOpen] = useState(false);
  const [emailOpen, setEmailOpen] = useState(false);
  const onChange = (field: string, value: unknown) => setValues((v) => ({ ...v, [field]: value }));
  const name = `${values.name ?? ""} ${values.lastName ?? ""}`.trim() || p.displayName;

  const attrProps = {
    tenantSlug: p.tenantSlug,
    entityType: "PERSON" as const,
    recordId: p.person.id,
    fields: PERSON_FIELDS,
    values,
    members: p.members,
    canEdit: p.permissions.canEdit,
    canCreate: p.permissions.canCreate,
    onChange,
    relationNames: p.company ? { [p.company.id]: p.company.name } : {},
  };

  const overview = (
    <div className="space-y-9">
      <div className="space-y-2">
        <h3 className="text-sm font-semibold">Descripción</h3>
        <EditableDescription {...attrProps} field="notes" placeholder="Contexto sobre esta persona, preferencias, cómo la conociste…" />
      </div>

      <RelatedList
        title="Oportunidades"
        empty="Esta persona no participa en ninguna oportunidad."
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

      <div className="space-y-3">
        <h3 className="text-sm font-semibold">Actividad reciente</h3>
        <RecordTimeline activities={p.activities.slice(0, 6)} />
      </div>
    </div>
  );

  return (
    <>
      <RecordShell
        tenantSlug={p.tenantSlug}
        entityType="PERSON"
        recordId={p.person.id}
        title={name}
        subtitle={
          <span className="flex items-center gap-3 flex-wrap">
            {values.jobTitle ? <span>{String(values.jobTitle)}</span> : null}
            {p.company && (
              <Link href={`/${p.tenantSlug}/companies/${p.company.id}`} className="flex items-center gap-1 hover:text-foreground">
                <Building2 size={13} /> {p.company.name}
              </Link>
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
            {values.linkedinUrl ? (
              <a href={String(values.linkedinUrl)} target="_blank" rel="noreferrer" className="flex items-center gap-1 hover:text-foreground">
                <ExternalLink size={13} /> LinkedIn
              </a>
            ) : null}
          </span>
        }
        avatar={
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-700 font-semibold shrink-0">
            {initialsOf(name)}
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
            entityType="PERSON"
            recordId={p.person.id}
            hrefFor={(id) => `/${p.tenantSlug}/people/${id}`}
            fallback={p.nav}
            noun="persona"
          />
        }
        backHref={`/${p.tenantSlug}/people`}
        backLabel="Personas"
        canDelete={p.permissions.canDelete}
        sidebar={<RecordAttributes {...attrProps} />}
        tabs={[
          { id: "overview", label: "Resumen", content: overview },
          { id: "activity", label: "Actividad", count: p.activities.length, content: <RecordTimeline activities={p.activities} /> },
          {
            id: "emails",
            label: "Emails",
            count: p.emails.length,
            content: (
              <div className="space-y-4">
                <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setEmailOpen(true)}>
                  <Plus size={14} /> Nuevo email
                </Button>
                <EmailList emails={p.emails} />
              </div>
            ),
          },
          {
            id: "notes",
            label: "Notas",
            count: p.notes.length,
            content: (
              <RecordNotes
                tenantSlug={p.tenantSlug}
                entityType="PERSON"
                entityId={p.person.id}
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
                entityType="PERSON"
                entityId={p.person.id}
                recordName={name}
                tasks={p.tasks}
                members={p.members}
                currentUserId={p.currentUserId}
                canCreate={p.permissions.canCreate}
                canDelete={p.permissions.canDelete}
              />
            ),
          },
        ]}
      />
      <LeadCreatorModal
        open={leadOpen}
        onOpenChange={setLeadOpen}
        tenantSlug={p.tenantSlug}
        companies={p.company ? [{ id: p.company.id, name: p.company.name }] : []}
        people={[{ id: p.person.id, name: String(values.name ?? ""), lastName: (values.lastName as string) ?? null, companyId: p.company?.id ?? null }]}
        defaultCompanyId={p.company?.id}
        defaultPersonId={p.person.id}
        canCreate={p.permissions.canCreate}
      />
      <EmailComposer
        open={emailOpen}
        onOpenChange={setEmailOpen}
        tenantSlug={p.tenantSlug}
        defaultTo={(values.email as string) ?? ""}
        personId={p.person.id}
        companyId={p.company?.id ?? null}
        aiReady={p.aiReady}
      />
    </>
  );
}
