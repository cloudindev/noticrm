"use client";

import React, { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Building2, Check, Clock, Mail, Phone, Plus, Target, Trophy, UserPlus, XCircle } from "lucide-react";
import { RecordShell } from "@/features/records/components/record-shell";
import { EditableDescription, RecordAttributes } from "@/features/records/components/record-attributes";
import { RecordNotes } from "@/features/records/components/record-notes";
import { RecordTasks } from "@/features/records/components/record-tasks";
import { RecordTimeline } from "@/features/records/components/record-timeline";
import { LEAD_FIELDS } from "@/features/records/fields";
import { updateRecordField } from "@/features/records/actions";
import { LEAD_STAGES, OPEN_STAGES, stageColor, stageLabel } from "../constants";
import { formatDay, formatMoney } from "@/lib/crm-client";
import { ClientOnly } from "@/features/records/components/client-only";
import { initialsOf } from "@/lib/initials";
import type { ActivityDTO, MemberItem, NoteDTO, TaskDTO } from "@/lib/queries";
import type { Permissions } from "@/lib/tenant";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { EmailComposer, EmailList, type EmailDTO } from "@/features/emails/components/email-composer";
import { RecordNav } from "@/features/records/components/record-nav";
import type { RecordNeighbours } from "@/features/records/nav";
import { hasPendingPerson, pendingContactName, type PendingContact } from "../pending-contact";
import { savePendingContactNow } from "../actions";

interface Props {
  tenantSlug: string;
  lead: Record<string, unknown> & { id: string; name: string };
  company: { id: string; name: string; logoUrl: string | null; sector: string | null; city: string | null } | null;
  contacts: { id: string; name: string; jobTitle: string | null; email: string | null; phone: string | null; primary: boolean }[];
  /** Web form submitter / company not saved yet (they are when the opportunity is won). */
  pendingContact: PendingContact | null;
  emails: EmailDTO[];
  members: MemberItem[];
  notes: NoteDTO[];
  tasks: TaskDTO[];
  activities: ActivityDTO[];
  currentUserId: string;
  permissions: Permissions;
  relationNames: Record<string, string>;
  extraTabs?: { id: string; label: string; count?: number; content: React.ReactNode }[];
  headerActions?: React.ReactNode;
  /** Neighbours in the default list order, used when the user did not come from the list. */
  nav: RecordNeighbours;
  /** The workspace has AI configured: the email composer offers «Redactar con IA». */
  aiReady?: boolean;
}

export function LeadRecord(p: Props) {
  const [values, setValues] = useState<Record<string, unknown>>(p.lead);
  // Take fresh server data after a save revalidates the page (e.g. closedAt, probability, logo).
  const [syncedLead, setSyncedLead] = useState(p.lead);
  if (p.lead !== syncedLead) {
    setSyncedLead(p.lead);
    setValues(p.lead);
  }
  const [emailOpen, setEmailOpen] = useState(false);
  const [savingContact, setSavingContact] = useState(false);
  const saveContact = async () => {
    setSavingContact(true);
    const res = await savePendingContactNow(p.tenantSlug, p.lead.id);
    setSavingContact(false);
    if ("error" in res) return toast.error(res.error);
    toast.success("Guardado en el CRM");
  };
  const onChange = (field: string, value: unknown) => setValues((v) => ({ ...v, [field]: value }));
  // What the web form brought that isn't in the CRM yet.
  const pendingPerson = p.pendingContact && hasPendingPerson(p.pendingContact) && !p.contacts.some((c) => c.primary) ? p.pendingContact : null;
  const pendingCompany = !p.company ? (p.pendingContact?.company ?? null) : null;
  const saveButton = p.permissions.canCreate && (
    <Button variant="outline" size="sm" className="gap-1.5 shrink-0" disabled={savingContact} onClick={saveContact}>
      <UserPlus size={13} /> Guardar ya
    </Button>
  );
  const name = (values.name as string) || p.lead.name;
  const stage = String(values.status);
  const value = (values.value as number | null) ?? null;
  const probability = (values.probability as number | null) ?? null;

  const setStage = async (next: string, extra?: { lostReason?: string }) => {
    if (!p.permissions.canEdit) return;
    const prev = values;
    setValues((v) => ({ ...v, status: next }));
    const res = await updateRecordField(p.tenantSlug, "LEAD", p.lead.id, "status", next);
    if ("error" in res) {
      setValues(prev);
      return toast.error(res.error);
    }
    const probabilityByStage = LEAD_STAGES.find((s) => s.id === next)?.probability ?? null;
    setValues((v) => ({ ...v, status: next, probability: probabilityByStage }));
    if (extra?.lostReason) {
      await updateRecordField(p.tenantSlug, "LEAD", p.lead.id, "lostReason", extra.lostReason);
      setValues((v) => ({ ...v, lostReason: extra.lostReason }));
    }
    toast.success(`Oportunidad movida a ${stageLabel(next)}`);
  };

  const markLost = () => {
    const reason = prompt("¿Por qué se ha perdido esta oportunidad? (opcional)");
    if (reason === null) return;
    setStage("LOST", { lostReason: reason.trim() || undefined });
  };

  const attrProps = {
    tenantSlug: p.tenantSlug,
    entityType: "LEAD" as const,
    recordId: p.lead.id,
    fields: LEAD_FIELDS,
    values,
    members: p.members,
    canEdit: p.permissions.canEdit,
    canCreate: p.permissions.canCreate,
    onChange,
    relationNames: p.relationNames,
  };

  const openIdx = OPEN_STAGES.indexOf(stage as never);
  const closed = stage === "WON" || stage === "LOST";

  const overview = (
    <div className="space-y-9">
      {/* Pipeline */}
      <div className="rounded-xl border border-border/60 p-5">
        <div className="flex items-center justify-between mb-5 gap-3 flex-wrap">
          <h3 className="text-sm font-semibold">Fase del pipeline</h3>
          {p.permissions.canEdit && (
            <div className="flex gap-2">
              {!closed && openIdx < OPEN_STAGES.length - 1 && (
                <Button variant="outline" size="sm" onClick={() => setStage(OPEN_STAGES[openIdx + 1])}>
                  Avanzar a {stageLabel(OPEN_STAGES[openIdx + 1])}
                </Button>
              )}
              {stage !== "WON" && (
                <Button size="sm" className="gap-1.5 bg-green-600 hover:bg-green-700 text-white" onClick={() => setStage("WON")}>
                  <Trophy size={14} /> Ganada
                </Button>
              )}
              {stage !== "LOST" && (
                <Button size="sm" variant="outline" className="gap-1.5 text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-400" onClick={markLost}>
                  <XCircle size={14} /> Perdida
                </Button>
              )}
              {closed && (
                <Button size="sm" variant="ghost" onClick={() => setStage("NEGOTIATION")}>
                  Reabrir
                </Button>
              )}
            </div>
          )}
        </div>
        <div className="flex items-start">
          {OPEN_STAGES.map((s, idx) => {
            const reached = stage === "WON" || (openIdx >= 0 && idx <= openIdx);
            const current = s === stage;
            return (
              <button
                key={s}
                type="button"
                disabled={!p.permissions.canEdit}
                onClick={() => setStage(s)}
                className="flex-1 flex flex-col items-center gap-2 group relative"
              >
                {idx > 0 && (
                  <span className={cn("absolute top-[12px] right-1/2 w-full h-0.5 -z-0", reached ? "bg-[#2f6bff]" : "bg-border")} />
                )}
                <span
                  className={cn(
                    "relative z-10 h-6 w-6 rounded-full border-2 flex items-center justify-center bg-background transition-all",
                    reached ? "border-[#2f6bff]" : "border-border group-hover:border-[#2f6bff]/50",
                    reached && !current && "bg-[#2f6bff]",
                    current && "ring-4 ring-[#2f6bff]/15"
                  )}
                >
                  {reached && !current && <Check size={12} className="text-white" strokeWidth={3} />}
                </span>
                <span className={cn("text-[11px] font-medium text-center", reached ? "text-[#2f6bff]" : "text-muted-foreground")}>
                  {stageLabel(s)}
                </span>
              </button>
            );
          })}
        </div>
        {closed && (
          <div
            className={cn(
              "mt-5 rounded-lg px-3 py-2 text-sm flex items-center gap-2",
              stage === "WON" ? "bg-green-50 dark:bg-green-500/15 text-green-700 dark:text-green-400" : "bg-zinc-100 dark:bg-zinc-500/15 text-zinc-700 dark:text-zinc-400"
            )}
          >
            {stage === "WON" ? <Trophy size={15} /> : <XCircle size={15} />}
            {stage === "WON" ? "Oportunidad ganada" : "Oportunidad perdida"}
            {values.closedAt ? <ClientOnly>{` el ${format(new Date(String(values.closedAt)), "d MMM yyyy", { locale: es })}`}</ClientOnly> : ""}
            {stage === "LOST" && values.lostReason ? ` · ${String(values.lostReason)}` : ""}
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Stat label="Valor" value={formatMoney(value)} />
        <Stat label="Probabilidad" value={probability !== null ? `${probability}%` : "—"} />
        <Stat label="Valor ponderado" value={value !== null && probability !== null ? formatMoney((value * probability) / 100) : "—"} />
        <Stat
          label="Cierre previsto"
          value={values.dueDate ? formatDay(String(values.dueDate)) : "Sin fecha"}
        />
      </div>

      <div className="space-y-2">
        <h3 className="text-sm font-semibold">Descripción</h3>
        <EditableDescription {...attrProps} field="notes" placeholder="Necesidades del cliente, próximos pasos, competencia…" />
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <div className="space-y-3">
          <h3 className="text-sm font-semibold">Empresa</h3>
          {pendingCompany ? (
            <div className="flex items-center gap-3 rounded-xl border border-dashed border-amber-400/60 bg-amber-50/40 dark:bg-amber-500/5 p-3">
              <div className="h-10 w-10 shrink-0 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-400 flex items-center justify-center">
                <Building2 size={18} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium truncate">
                  {pendingCompany}
                  <span className="ml-2 inline-flex items-center gap-1 text-[10px] uppercase font-semibold text-amber-700 dark:text-amber-400">
                    <Clock size={10} /> Sin guardar
                  </span>
                </div>
                <div className="text-[11px] text-muted-foreground mt-0.5">Se guardará como empresa al ganar la oportunidad.</div>
              </div>
              {!pendingPerson && saveButton}
            </div>
          ) : p.company ? (
            <Link
              href={`/${p.tenantSlug}/companies/${p.company.id}`}
              className="flex items-center gap-3 rounded-xl border border-border/60 p-3 hover:bg-muted/30"
            >
              <div className="h-10 w-10 rounded-lg bg-[#2f6bff]/10 text-[#2f6bff] flex items-center justify-center overflow-hidden">
                {p.company.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.company.logoUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  <Building2 size={18} />
                )}
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold truncate">{p.company.name}</div>
                <div className="text-xs text-muted-foreground truncate">
                  {[p.company.sector, p.company.city].filter(Boolean).join(" · ") || "Ver empresa"}
                </div>
              </div>
            </Link>
          ) : (
            <p className="text-sm text-muted-foreground border border-dashed rounded-xl p-4 text-center">
              Asigna una empresa desde el panel de la derecha.
            </p>
          )}
        </div>
        <div className="space-y-3">
          <h3 className="text-sm font-semibold">Contactos</h3>
          {pendingPerson && (
            <div className="flex items-center gap-3 rounded-xl border border-dashed border-amber-400/60 bg-amber-50/40 dark:bg-amber-500/5 p-3">
              <div className="h-8 w-8 shrink-0 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-400 text-xs font-semibold flex items-center justify-center">
                {initialsOf(pendingContactName(pendingPerson))}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium truncate">
                  {pendingContactName(pendingPerson)}
                  <span className="ml-2 inline-flex items-center gap-1 text-[10px] uppercase font-semibold text-amber-700 dark:text-amber-400">
                    <Clock size={10} /> Sin guardar
                  </span>
                </div>
                <div className="text-xs text-muted-foreground flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                  {pendingPerson.jobTitle}
                  {pendingPerson.email && (
                    <a href={`mailto:${pendingPerson.email}`} className="flex min-w-0 max-w-full items-center gap-1 hover:text-foreground">
                      <Mail size={11} className="shrink-0" /> <span className="truncate">{pendingPerson.email}</span>
                    </a>
                  )}
                  {pendingPerson.phone && (
                    <a href={`tel:${pendingPerson.phone}`} className="flex min-w-0 max-w-full items-center gap-1 hover:text-foreground">
                      <Phone size={11} className="shrink-0" /> <span className="truncate">{pendingPerson.phone}</span>
                    </a>
                  )}
                </div>
                <div className="text-[11px] text-muted-foreground mt-0.5">Llegó por el formulario web. Se guardará como contacto al ganar la oportunidad.</div>
              </div>
              {saveButton}
            </div>
          )}
          {p.contacts.length === 0 ? (
            !pendingPerson && 
<p className="text-sm text-muted-foreground border border-dashed rounded-xl p-4 text-center">Sin contactos vinculados.</p>
          ) : (
            <div className="space-y-2">
              {p.contacts.map((c) => (
                <Link
                  key={c.id}
                  href={`/${p.tenantSlug}/people/${c.id}`}
                  className={cn(
                    "flex items-center gap-3 rounded-xl border p-3 hover:bg-muted/30",
                    c.primary ? "border-[#2f6bff]/40" : "border-border/60"
                  )}
                >
                  <div className="h-8 w-8 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 text-xs font-semibold flex items-center justify-center">
                    {initialsOf(c.name)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium truncate">
                      {c.name}
                      {c.primary && <span className="ml-2 text-[10px] uppercase font-semibold text-[#2f6bff]">Principal</span>}
                    </div>
                    <div className="text-xs text-muted-foreground truncate flex items-center gap-2">
                      {c.jobTitle}
                      {c.email && (
                        <span className="flex items-center gap-1">
                          <Mail size={11} /> {c.email}
                        </span>
                      )}
                      {c.phone && (
                        <span className="flex items-center gap-1">
                          <Phone size={11} /> {c.phone}
                        </span>
                      )}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="space-y-3">
        <h3 className="text-sm font-semibold">Actividad reciente</h3>
        <RecordTimeline activities={p.activities.slice(0, 6)} />
      </div>
    </div>
  );

  const primary = p.contacts.find((c) => c.primary) ?? p.contacts[0];

  return (
    <>
      <RecordShell
        tenantSlug={p.tenantSlug}
        entityType="LEAD"
        recordId={p.lead.id}
        title={name}
        subtitle={
          <span className="flex items-center flex-wrap gap-x-3 gap-y-1">
            <span className="inline-flex items-center gap-1.5 rounded-md border border-border/60 px-1.5 py-0.5 text-xs font-medium text-foreground">
              <span className={cn("h-1.5 w-1.5 rounded-full", stageColor(stage))} />
              {stageLabel(stage)}
            </span>
            <span>{formatMoney(value)}</span>
            {p.company && <span>· {p.company.name}</span>}
          </span>
        }
        avatar={
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#f26522]/10 text-[#f26522] shrink-0">
            <Target size={22} />
          </div>
        }
        actions={
          <>
            {p.headerActions}
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setEmailOpen(true)}>
              <Mail size={14} /> Email
            </Button>
          </>
        }
        titleAside={
          <RecordNav
            tenantSlug={p.tenantSlug}
            entityType="LEAD"
            recordId={p.lead.id}
            hrefFor={(id) => `/${p.tenantSlug}/leads/${id}`}
            fallback={p.nav}
            noun="oportunidad"
          />
        }
        backHref={`/${p.tenantSlug}/leads`}
        backLabel="Oportunidades"
        canDelete={p.permissions.canDelete}
        sidebar={<RecordAttributes {...attrProps} />}
        tabs={[
          { id: "overview", label: "Resumen", content: overview },
          ...(p.extraTabs ?? []),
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
                entityType="LEAD"
                entityId={p.lead.id}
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
                entityType="LEAD"
                entityId={p.lead.id}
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
      <EmailComposer
        open={emailOpen}
        onOpenChange={setEmailOpen}
        tenantSlug={p.tenantSlug}
        defaultTo={primary?.email ?? p.pendingContact?.email ?? ""}
        personId={primary?.id ?? null}
        companyId={p.company?.id ?? null}
        leadId={p.lead.id}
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
