"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowLeft, Building2, Inbox, Loader2, Mail, Plus, Reply, Search, Sparkles, Target, Trash2, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { entityPath, type EntityType } from "@/lib/crm-client";
import { EmailComposer } from "./email-composer";
import { ClientDate } from "./client-date";
import { deleteEmail } from "../actions";
import { draftEmailWithAi } from "@/features/ai/actions";

export type InboxEmail = {
  id: string;
  subject: string;
  body: string;
  direction: string;
  status: string;
  sentAt: string;
  fromEmail: string | null;
  toEmail: string | null;
  authorName: string | null;
  links: { type: EntityType; id: string; name: string }[];
};

type Filter = "all" | "sent" | "received" | "failed";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "Todos" },
  { id: "sent", label: "Enviados" },
  { id: "received", label: "Recibidos" },
  { id: "failed", label: "Fallidos" },
];

const matches = (e: InboxEmail, f: Filter) =>
  f === "all"
    ? true
    : f === "received"
      ? e.direction === "INBOUND"
      : f === "failed"
        ? e.status === "FAILED"
        : e.direction !== "INBOUND" && e.status !== "FAILED";

const LINK_ICON: Record<EntityType, React.ReactNode> = {
  PERSON: <User size={12} />,
  COMPANY: <Building2 size={12} />,
  LEAD: <Target size={12} />,
};

function StatusBadge({ e }: { e: InboxEmail }) {
  const [label, cls] =
    e.direction === "INBOUND"
      ? ["Recibido", "bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300"]
      : e.status === "SENT"
        ? ["Enviado", "bg-green-50 text-green-700 dark:bg-green-950/40 dark:text-green-300"]
        : e.status === "FAILED"
          ? ["Fallido", "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300"]
          : ["Registrado", "bg-muted text-muted-foreground"];
  return <span className={cn("text-[10px] font-semibold uppercase tracking-wide rounded px-1.5 py-0.5 shrink-0", cls)}>{label}</span>;
}

const longDate = (d: Date) => d.toLocaleString("es-ES", { dateStyle: "long", timeStyle: "short" });

function shortDate(d: Date) {
  const now = new Date();
  return d.toDateString() === now.toDateString()
    ? d.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleDateString("es-ES", { day: "numeric", month: "short", ...(d.getFullYear() !== now.getFullYear() ? { year: "numeric" } : {}) });
}

export function EmailsInbox({
  tenantSlug,
  emails,
  total,
  limit,
  canDelete,
  canCreate,
  aiReady = false,
}: {
  tenantSlug: string;
  emails: InboxEmail[];
  total: number;
  limit: number;
  canDelete: boolean;
  canCreate: boolean;
  /** The workspace has AI configured: offers "Responder con IA". */
  aiReady?: boolean;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [selectedId, setSelectedId] = useState<string | null>(emails[0]?.id ?? null);
  const [mobileDetail, setMobileDetail] = useState(false);
  const [composing, setComposing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  // Reply being written: recipient, links and (optionally) the AI's draft.
  const [reply, setReply] = useState<{
    id: string;
    to: string;
    personId: string | null;
    companyId: string | null;
    leadId: string | null;
    initial: { subject: string; body: string };
  } | null>(null);
  const [drafting, setDrafting] = useState(false);

  const startReply = async (e: InboxEmail, withAi: boolean) => {
    const link = (t: "PERSON" | "COMPANY" | "LEAD") => e.links.find((l) => l.type === t)?.id ?? null;
    const subject = /^re:/i.test(e.subject) ? e.subject : `Re: ${e.subject}`;
    const base = {
      id: e.id,
      to: (e.direction === "INBOUND" ? e.fromEmail : e.toEmail) ?? "",
      personId: link("PERSON"),
      companyId: link("COMPANY"),
      leadId: link("LEAD"),
    };
    if (!withAi) return setReply({ ...base, initial: { subject, body: "" } });
    setDrafting(true);
    const res = await draftEmailWithAi(tenantSlug, { replyToId: e.id });
    setDrafting(false);
    if ("error" in res) return toast.error(res.error);
    setReply({ ...base, initial: { subject: res.subject || subject, body: res.body } });
  };

  const counts = useMemo(
    () => Object.fromEntries(FILTERS.map((f) => [f.id, emails.filter((e) => matches(e, f.id)).length])) as Record<Filter, number>,
    [emails]
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return emails.filter(
      (e) =>
        matches(e, filter) &&
        (!q ||
          [e.subject, e.body, e.fromEmail, e.toEmail, e.authorName, ...e.links.map((l) => l.name)]
            .filter(Boolean)
            .some((v) => v!.toLowerCase().includes(q)))
    );
  }, [emails, query, filter]);

  // Falls back to the first visible email when filters hide the selected one.
  const selected = visible.find((e) => e.id === selectedId) ?? visible[0] ?? null;

  const remove = async (e: InboxEmail) => {
    if (!confirm(`¿Eliminar el email «${e.subject}» del historial?`)) return;
    setDeleting(true);
    const res = await deleteEmail(tenantSlug, e.id);
    setDeleting(false);
    if ("error" in res) return toast.error(res.error);
    toast.success("Email eliminado");
    setSelectedId(null);
    setMobileDetail(false);
    router.refresh();
  };

  return (
    <div className="flex flex-col h-full min-h-0">
      <header className="flex items-center justify-between gap-3 px-4 sm:px-6 h-14 border-b border-border/60 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Mail size={16} className="text-muted-foreground shrink-0" />
          <h1 className="text-sm font-semibold">Correos</h1>
          <span className="text-xs text-muted-foreground tabular-nums">{total}</span>
        </div>
        {canCreate && (
          <Button size="sm" onClick={() => setComposing(true)} className="gap-1.5 bg-[#2f6bff] hover:bg-[#1a55e8] text-white">
            <Plus size={14} /> Nuevo email
          </Button>
        )}
      </header>

      <div className="flex flex-1 min-h-0">
        {/* List */}
        <div className={cn("w-full md:w-[380px] lg:w-[420px] md:border-r border-border/60 flex flex-col min-h-0 shrink-0", mobileDetail && "hidden md:flex")}>
          <div className="p-3 space-y-2.5 border-b border-border/60">
            <div className="relative">
              <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar por asunto, contenido, email o registro…"
                aria-label="Buscar emails"
                className="w-full h-8 rounded-lg border border-border/70 bg-background pl-8 pr-2 text-[13px] outline-none focus:ring-2 focus:ring-ring/30"
              />
            </div>
            <div role="tablist" aria-label="Filtrar emails" className="flex gap-1 text-xs overflow-x-auto">
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  role="tab"
                  type="button"
                  aria-selected={filter === f.id}
                  onClick={() => setFilter(f.id)}
                  className={cn(
                    "rounded-md px-2 py-1 whitespace-nowrap transition-colors",
                    filter === f.id ? "bg-muted font-medium text-foreground" : "text-muted-foreground hover:bg-muted/50"
                  )}
                >
                  {f.label} <span className="tabular-nums opacity-70">{counts[f.id]}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto">
            {emails.length === 0 ? (
              <div className="flex flex-col items-center justify-center text-center px-6 py-16">
                <div className="h-11 w-11 rounded-xl border border-border/60 flex items-center justify-center mb-4">
                  <Inbox size={20} className="text-muted-foreground" />
                </div>
                <p className="text-sm font-medium">Todavía no hay emails</p>
                <p className="text-xs text-muted-foreground mt-1 max-w-xs">
                  Envía o registra emails desde aquí o desde la ficha de una persona u oportunidad y aparecerán en esta bandeja.
                </p>
              </div>
            ) : visible.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-10">Ningún email coincide con la búsqueda.</p>
            ) : (
              <ul className="divide-y divide-border/40">
                {visible.map((e) => (
                  <li key={e.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedId(e.id);
                        setMobileDetail(true);
                      }}
                      className={cn(
                        "w-full text-left px-4 py-3 transition-colors",
                        e.id === selected?.id ? "bg-[#2f6bff]/[0.06]" : "hover:bg-muted/40"
                      )}
                    >
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <span className="truncate flex-1">
                          {e.direction === "INBOUND" ? `De: ${e.fromEmail ?? "—"}` : `Para: ${e.toEmail ?? "—"}`}
                        </span>
                        <ClientDate iso={e.sentAt} format={shortDate} className="shrink-0 tabular-nums" />
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-[13px] font-medium truncate flex-1">{e.subject}</span>
                        <StatusBadge e={e} />
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">{e.body}</p>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {total > limit && (
              <p className="text-[11px] text-muted-foreground text-center py-3 border-t border-border/40">
                Mostrando los {limit} emails más recientes de {total}.
              </p>
            )}
          </div>

          <div className="border-t border-border/60 px-4 py-3 text-[11px] text-muted-foreground leading-relaxed">
            Conecta tu buzón (Gmail, Microsoft 365, IMAP o POP3) en{" "}
            <Link href={`/${tenantSlug}/settings/emails`} className="font-medium text-foreground hover:underline">
              Ajustes → Cuentas de email
            </Link>{" "}
            para enviar desde tu dirección y guardar aquí los emails con tus contactos.
          </div>
        </div>

        {/* Detail */}
        <div className={cn("flex-1 min-w-0 flex-col min-h-0", mobileDetail ? "flex" : "hidden md:flex")}>
          {selected ? (
            <article className="flex-1 overflow-y-auto">
              <div className="px-4 sm:px-8 py-5 border-b border-border/60">
                <button
                  type="button"
                  onClick={() => setMobileDetail(false)}
                  className="md:hidden mb-3 flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                >
                  <ArrowLeft size={14} /> Volver a la lista
                </button>
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-lg font-semibold leading-snug break-words">{selected.subject}</h2>
                  <div className="flex shrink-0 items-center gap-1.5">
                  {canCreate && (
                    <>
                      <Button variant="outline" size="sm" className="gap-1.5" onClick={() => startReply(selected, false)}>
                        <Reply size={14} /> Responder
                      </Button>
                      {aiReady && (
                        <Button size="sm" className="gap-1.5 bg-[#2f6bff] hover:bg-[#1a55e8] text-white" disabled={drafting} onClick={() => startReply(selected, true)}>
                          {drafting ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />} Responder con IA
                        </Button>
                      )}
                    </>
                  )}
                  {canDelete && (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => remove(selected)}
                      disabled={deleting}
                      aria-label="Eliminar email"
                      title="Eliminar email"
                      className="text-muted-foreground hover:text-red-600 shrink-0"
                    >
                      <Trash2 size={14} />
                    </Button>
                  )}
                  </div>
                </div>
                <dl className="mt-3 grid grid-cols-[64px_1fr] gap-x-3 gap-y-1 text-[13px]">
                  <dt className="text-muted-foreground">De</dt>
                  <dd className="truncate">{selected.fromEmail ?? "—"}</dd>
                  <dt className="text-muted-foreground">Para</dt>
                  <dd className="truncate">{selected.toEmail ?? "—"}</dd>
                  <dt className="text-muted-foreground">Fecha</dt>
                  <dd>
                    <ClientDate iso={selected.sentAt} format={longDate} />
                  </dd>
                  <dt className="text-muted-foreground">Estado</dt>
                  <dd className="flex items-center gap-2">
                    <StatusBadge e={selected} />
                    {selected.authorName && <span className="text-xs text-muted-foreground">por {selected.authorName}</span>}
                  </dd>
                </dl>
                {selected.links.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {selected.links.map((l) => (
                      <Link
                        key={`${l.type}:${l.id}`}
                        href={entityPath(tenantSlug, l.type, l.id)}
                        className="inline-flex items-center gap-1.5 rounded-md border border-border/60 px-2 py-1 text-xs hover:bg-muted/50 transition-colors"
                      >
                        <span className="text-muted-foreground">{LINK_ICON[l.type]}</span>
                        {l.name}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
              <div className="px-4 sm:px-8 py-6 text-sm leading-relaxed whitespace-pre-wrap break-words">{selected.body}</div>
            </article>
          ) : (
            <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground p-6 text-center">
              {emails.length === 0 ? "Cuando haya emails, aquí verás su contenido." : "Selecciona un email para verlo."}
            </div>
          )}
        </div>
      </div>

      <EmailComposer open={composing} onOpenChange={setComposing} tenantSlug={tenantSlug} onDone={() => router.refresh()} aiReady={aiReady} />
      <EmailComposer
        open={!!reply}
        onOpenChange={(o) => !o && setReply(null)}
        tenantSlug={tenantSlug}
        defaultTo={reply?.to}
        personId={reply?.personId}
        companyId={reply?.companyId}
        leadId={reply?.leadId}
        replyToId={reply?.id}
        initial={reply?.initial}
        aiReady={aiReady}
        onDone={() => router.refresh()}
      />
    </div>
  );
}
