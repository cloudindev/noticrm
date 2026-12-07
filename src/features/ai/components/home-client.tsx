"use client";

import React, { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ArrowUp, CheckCircle2, Loader2, MessageSquare, Plus, Send, Sparkles, Trash2, XCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { compactMoney, entityPath } from "@/lib/crm-client";
import type { ActivityDTO, TaskDTO } from "@/lib/queries";
import { RecordTimeline } from "@/features/records/components/record-timeline";
import { DueLabel } from "@/features/tasks/components/due-label";
import { updateTaskStatus } from "@/features/tasks/actions";
import { PROVIDERS } from "../providers/types";
import { confirmAiActions, deleteChat, getChat, sendChatMessage, type AiMessageMeta } from "../actions";
import { Markdown } from "./markdown";

type Msg = { id?: string; role: "user" | "assistant"; content: string; meta?: AiMessageMeta };

interface Props {
  /** Optional block under the greeting (e.g. the onboarding checklist). */
  gettingStarted?: React.ReactNode;
  tenantSlug: string;
  firstName: string;
  aiReady: boolean;
  aiProvider: "gemini" | "openai" | "anthropic";
  canConfigureAi: boolean;
  chats: { id: string; title: string }[];
  tasks: TaskDTO[];
  activities: ActivityDTO[];
  access: { leads: boolean; tasks: boolean; companies: boolean; reports: boolean };
  /** Record names for the activity feed, keyed by "TYPE:id". */
  recordNames: Record<string, string>;
  kpis: { openCount: number; openValue: number; wonCount: number; wonValue: number; tasksDue: number; newCompanies: number };
}

const SUGGESTIONS = [
  "¿Qué tareas tengo para hoy?",
  "Resume el estado del pipeline",
  "¿Qué oportunidades cierran este mes?",
  "¿Con qué clientes debería hablar esta semana?",
];

const noopSubscribe = () => () => {};

function greeting() {
  const h = new Date().getHours();
  return h < 6 ? "Buenas noches" : h < 13 ? "Buenos días" : h < 21 ? "Buenas tardes" : "Buenas noches";
}

export function HomeClient(p: Props) {
  const router = useRouter();
  const [chats, setChats] = useState(p.chats);
  const [chatId, setChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [tasks, setTasks] = useState(p.tasks);
  // Resync the optimistic task list when the server sends a new one.
  const [syncedTasks, setSyncedTasks] = useState(p.tasks);
  if (p.tasks !== syncedTasks) {
    setSyncedTasks(p.tasks);
    setTasks(p.tasks);
  }
  // Time-of-day greeting only on the client (server time/timezone differs → hydration mismatch).
  const hello = useSyncExternalStore(noopSubscribe, greeting, () => "Hola");
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => endRef.current?.scrollIntoView({ behavior: "smooth" }), [messages, busy]);

  const send = async (text: string) => {
    const q = text.trim();
    if (!q || busy) return;
    setInput("");
    setMessages((m) => [...m, { role: "user", content: q }]);
    setBusy(true);
    const res = await sendChatMessage(p.tenantSlug, chatId, q);
    setBusy(false);
    if ("error" in res) {
      toast.error(res.error);
      setMessages((m) => [...m, { role: "assistant", content: `⚠️ ${res.error}` }]);
      return;
    }
    if (!chatId) {
      setChatId(res.chatId);
      setChats((c) => [{ id: res.chatId, title: q.slice(0, 80) }, ...c.filter((x) => x.id !== res.chatId)]);
    }
    setMessages((m) => [...m, { id: res.messageId, role: "assistant", content: res.answer, meta: res.meta }]);
    // The assistant changed data: refresh the tasks, KPIs and activity around the chat.
    if (res.meta.changes?.length) router.refresh();
  };

  const [confirming, setConfirming] = useState<string | null>(null);
  const resolvePending = async (messageId: string, confirm: boolean) => {
    setConfirming(messageId);
    const res = await confirmAiActions(p.tenantSlug, messageId, confirm);
    setConfirming(null);
    if ("error" in res) return toast.error(res.error);
    setMessages((ms) => ms.map((x) => (x.id === messageId ? { ...x, meta: res.meta } : x)));
    if (confirm) {
      const failed = Array.isArray(res.meta.resolved) ? res.meta.resolved.filter((r) => !r.ok).length : 0;
      if (failed) toast.error(`${failed} no se ${failed === 1 ? "pudo" : "pudieron"} eliminar`);
      else toast.success("Hecho");
      router.refresh();
    }
  };

  const openChat = async (id: string) => {
    const res = await getChat(p.tenantSlug, id);
    if ("error" in res) return toast.error(res.error);
    setChatId(id);
    setMessages(res.chat.messages);
  };

  const removeChat = async (id: string) => {
    const res = await deleteChat(p.tenantSlug, id);
    if ("error" in res) return toast.error(res.error);
    setChats((c) => c.filter((x) => x.id !== id));
    if (chatId === id) {
      setChatId(null);
      setMessages([]);
    }
  };

  const toggleTask = async (t: TaskDTO) => {
    setTasks((ts) => ts.filter((x) => x.id !== t.id));
    const res = await updateTaskStatus(p.tenantSlug, t.id, true);
    if ("error" in res) {
      toast.error(res.error);
      setTasks((ts) => [t, ...ts]);
    } else toast.success("Tarea completada");
  };

  const providerLabel = PROVIDERS.find((x) => x.id === p.aiProvider)?.label ?? "IA";

  return (
    <div className="flex flex-col xl:flex-row xl:items-start gap-8 w-full max-w-[1400px] mx-auto p-6 md:p-8">
      <div className="flex-1 min-w-0 flex flex-col gap-6">
        <header>
          <h1 className="text-2xl font-semibold tracking-tight">
            {hello}, {p.firstName}.
          </h1>
          <p className="text-sm text-muted-foreground mt-1">Esto es lo que está pasando en tu CRM.</p>
        </header>

        {p.gettingStarted}

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Kpi
            label="Pipeline abierto"
            value={compactMoney(p.kpis.openValue)}
            hint={`${p.kpis.openCount} ${p.kpis.openCount === 1 ? "oportunidad" : "oportunidades"}`}
            href={p.access.leads ? `/${p.tenantSlug}/leads` : undefined}
          />
          <Kpi
            label="Ganado este mes"
            value={compactMoney(p.kpis.wonValue)}
            hint={`${p.kpis.wonCount} ${p.kpis.wonCount === 1 ? "cerrada" : "cerradas"}`}
            href={p.access.reports ? `/${p.tenantSlug}/reports` : p.access.leads ? `/${p.tenantSlug}/leads` : undefined}
          />
          <Kpi
            label="Tareas vencidas"
            value={String(p.kpis.tasksDue)}
            hint="asignadas a ti"
            href={p.access.tasks ? `/${p.tenantSlug}/tasks` : undefined}
            accent={p.kpis.tasksDue > 0}
          />
          <Kpi
            label="Empresas nuevas"
            value={String(p.kpis.newCompanies)}
            hint="este mes"
            href={p.access.companies ? `/${p.tenantSlug}/companies` : undefined}
          />
        </div>

        {/* Assistant */}
        <div className="relative flex flex-col rounded-2xl border border-border/70 bg-background h-[clamp(460px,calc(100vh-260px),720px)] overflow-hidden">
          <div className="flex items-center justify-between px-5 h-12 border-b border-border/60">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Sparkles size={15} className="text-[#2f6bff]" /> Asistente
              {p.aiReady && <span className="text-xs font-normal text-muted-foreground">· {providerLabel}</span>}
            </div>
            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setChatId(null);
                  setMessages([]);
                }}
                className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1"
              >
                <Plus size={13} /> Nueva conversación
              </button>
            )}
          </div>

          {!p.aiReady ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
              <div className="h-12 w-12 rounded-xl bg-[#2f6bff]/10 text-[#2f6bff] flex items-center justify-center mb-4">
                <Sparkles size={22} />
              </div>
              <h3 className="font-semibold">Conecta tu IA</h3>
              <p className="text-sm text-muted-foreground mt-1 max-w-sm">
                Usa Claude, ChatGPT o Gemini con tu propia clave para preguntar a tu CRM en lenguaje natural.
              </p>
              {p.canConfigureAi ? (
                <Link href={`/${p.tenantSlug}/settings/ai`} className="mt-4 text-sm font-medium text-[#2f6bff] hover:underline">
                  Configurar IA →
                </Link>
              ) : (
                <p className="mt-4 text-xs text-muted-foreground">Pide a un administrador que la configure.</p>
              )}
            </div>
          ) : (
            <>
              <div className="flex-1 min-h-0 overflow-y-auto px-5 py-5 space-y-5">
                {messages.length === 0 && (
                  <div className="h-full flex flex-col items-center justify-center text-center py-10">
                    <p className="text-sm text-muted-foreground mb-4">Pregunta lo que quieras sobre tus clientes, oportunidades y tareas.</p>
                    <div className="flex flex-wrap justify-center gap-2 max-w-lg">
                      {SUGGESTIONS.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => send(s)}
                          className="rounded-full border border-border/70 px-3 py-1.5 text-xs hover:bg-muted/60"
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {messages.map((m, i) => (
                  <div key={i} className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}>
                    <div
                      className={cn(
                        "max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed",
                        m.role === "user" ? "bg-[#2f6bff] text-white rounded-br-md" : "bg-muted/60 rounded-bl-md"
                      )}
                    >
                      {m.role === "assistant" ? <Markdown text={m.content} /> : <span className="whitespace-pre-wrap">{m.content}</span>}
                      {m.role === "assistant" && m.meta && (
                        <AssistantEffects
                          meta={m.meta}
                          busy={confirming === m.id}
                          onResolve={m.id ? (confirm) => resolvePending(m.id!, confirm) : undefined}
                        />
                      )}
                    </div>
                  </div>
                ))}
                {busy && (
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Loader2 size={14} className="animate-spin" /> Consultando tu CRM…
                  </div>
                )}
                <div ref={endRef} />
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  send(input);
                }}
                className="m-3 mt-0 flex items-end gap-2 rounded-xl border border-border/70 bg-background p-2 focus-within:ring-2 focus-within:ring-[#2f6bff]/15"
              >
                <textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      send(input);
                    }
                  }}
                  rows={2}
                  placeholder="Pregunta cualquier cosa sobre tus datos…"
                  className="flex-1 resize-none bg-transparent px-2 py-1 text-sm outline-none"
                />
                <button
                  type="submit"
                  disabled={busy || !input.trim()}
                  className="h-8 w-8 rounded-lg bg-[#2f6bff] text-white flex items-center justify-center disabled:opacity-40"
                  aria-label="Enviar"
                >
                  <ArrowUp size={16} />
                </button>
              </form>
            </>
          )}
        </div>
      </div>

      <aside className="w-full xl:w-[340px] shrink-0 space-y-8">
        {p.access.tasks && (
        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold">Mis tareas</h2>
            <Link href={`/${p.tenantSlug}/tasks`} className="text-xs text-muted-foreground hover:text-foreground">
              Ver todas
            </Link>
          </div>
          {tasks.length === 0 ? (
            <p className="text-sm text-muted-foreground rounded-xl border border-dashed p-4 text-center">Nada pendiente. 🎉</p>
          ) : (
            <div className="rounded-xl border border-border/60 divide-y divide-border/50">
              {tasks.map((t) => {
                return (
                  <div key={t.id} className="flex items-start gap-3 px-3.5 py-2.5">
                    <Checkbox checked={false} onCheckedChange={() => toggleTask(t)} className="rounded-full h-4 w-4 mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] font-medium leading-snug">{t.title}</div>
                      <div className="text-[11px] flex items-center gap-2 mt-0.5">
                        <DueLabel dueDate={t.dueDate} className="shrink-0" />
                        {t.record && (
                          <Link href={entityPath(p.tenantSlug, t.record.type, t.record.id)} className="text-muted-foreground hover:text-foreground truncate">
                            {t.record.name}
                          </Link>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
        )}

        {p.aiReady && chats.length > 0 && (
          <section>
            <h2 className="text-sm font-semibold mb-3">Conversaciones</h2>
            <div className="space-y-1">
              {chats.map((c) => (
                <div
                  key={c.id}
                  className={cn("group flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[13px]", chatId === c.id ? "bg-muted" : "hover:bg-muted/50")}
                >
                  <MessageSquare size={13} className="text-muted-foreground shrink-0" />
                  <button type="button" onClick={() => openChat(c.id)} className="truncate flex-1 text-left">
                    {c.title}
                  </button>
                  <button
                    type="button"
                    onClick={() => removeChat(c.id)}
                    aria-label="Borrar conversación"
                    className="sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 text-muted-foreground hover:text-red-600"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        <section>
          <h2 className="text-sm font-semibold mb-4">Actividad reciente</h2>
          <RecordTimeline
            activities={p.activities}
            recordLinks={{ tenantSlug: p.tenantSlug, names: p.recordNames }}
            emptyText="Todavía no hay actividad. Crea tu primera empresa u oportunidad."
          />
        </section>
      </aside>
    </div>
  );
}

function Kpi({ label, value, hint, href, accent }: { label: string; value: string; hint: string; href?: string; accent?: boolean }) {
  const body = (
    <>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className={cn("text-xl font-semibold mt-1.5 tabular-nums", accent && "text-red-600")}>{value}</div>
      <div className="text-[11px] text-muted-foreground mt-0.5">{hint}</div>
    </>
  );
  // Sections the member can't open are shown without a link (it would 404).
  return href ? (
    <Link href={href} className="rounded-xl border border-border/60 p-4 hover:bg-muted/30 transition-colors">
      {body}
    </Link>
  ) : (
    <div className="rounded-xl border border-border/60 p-4">{body}</div>
  );
}

/** What the assistant really did (from the tools, not its own words) and deletions awaiting one confirmation. */
function AssistantEffects({ meta, busy, onResolve }: { meta: AiMessageMeta; busy: boolean; onResolve?: (confirm: boolean) => void }) {
  if (!meta.changes?.length && !meta.pending?.length) return null;
  const pend = meta.pending ?? [];
  const onlyDeletes = pend.every((x) => !x.kind || x.kind === "delete");
  const confirmLabel = onlyDeletes
    ? "Confirmar eliminación"
    : pend.every((x) => x.kind === "send_email" || x.kind === "send_document")
      ? "Enviar"
      : pend.every((x) => x.kind === "issue_invoice")
        ? "Emitir"
        : "Confirmar";
  return (
    <div className="mt-3 space-y-2">
      {meta.changes?.length ? (
        <ul className="space-y-1 rounded-lg border border-emerald-500/25 bg-emerald-500/5 px-3 py-2 text-[13px]">
          {meta.changes.map((c, i) => (
            <li key={i} className="flex items-start gap-1.5">
              <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              {c.href ? (
                <Link href={c.href} className="hover:underline">
                  {c.label}
                </Link>
              ) : (
                <span>{c.label}</span>
              )}
            </li>
          ))}
        </ul>
      ) : null}
      {meta.pending?.length ? (
        <div className={cn("rounded-lg border px-3 py-2.5 text-[13px]", onlyDeletes ? "border-red-500/30 bg-red-500/5" : "border-[#2f6bff]/30 bg-[#2f6bff]/5")}>
          <div className="font-medium mb-1">Pendiente de tu confirmación:</div>
          <ul className="mb-2 space-y-1.5 pl-1 text-muted-foreground">
            {meta.pending.map((x, i) => (
              <li key={i}>
                • {x.label}
                {(x.kind === "send_email" || x.kind === "send_document") && (
                  <details className="ml-3 mt-1">
                    <summary className="cursor-pointer text-xs hover:text-foreground">Ver el email</summary>
                    <div className="mt-1 rounded-md border border-border/60 bg-background p-2 text-xs text-foreground">
                      <div className="font-medium">{x.subject}</div>
                      <div className="mt-1 whitespace-pre-wrap">{x.body}</div>
                    </div>
                  </details>
                )}
              </li>
            ))}
          </ul>
          {!meta.resolved ? (
            onResolve && (
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onResolve(true)}
                  className={cn(
                    "inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-white disabled:opacity-50",
                    onlyDeletes ? "bg-red-600 hover:bg-red-700" : "bg-[#2f6bff] hover:bg-[#2f6bff]/90"
                  )}
                >
                  {busy ? <Loader2 size={12} className="animate-spin" /> : onlyDeletes ? <Trash2 size={12} /> : <Send size={12} />} {confirmLabel}
                </button>
                <button type="button" disabled={busy} onClick={() => onResolve(false)} className="h-7 rounded-md border border-border px-2.5 text-xs hover:bg-muted">
                  Cancelar
                </button>
              </div>
            )
          ) : meta.resolved === "cancelled" ? (
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <XCircle size={13} /> Cancelado
            </div>
          ) : (
            <ul className="space-y-0.5 text-xs">
              {meta.resolved.map((r, i) => (
                <li key={i} className={r.ok ? "text-emerald-700 dark:text-emerald-400" : "text-red-600"}>
                  {r.ok ? `✓ Hecho: ${r.label}` : `✗ ${r.label}: ${r.error}`}
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}
