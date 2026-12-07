import React from "react";
import Link from "next/link";
import { ArrowRightLeft, CheckCircle2, CirclePlus, FileMinus, FileUp, Link2, ListTodo, Mail, Pencil, StickyNote, Receipt } from "lucide-react";
import type { ActivityDTO } from "@/lib/queries";
import { entityPath, isEntityTypeClient } from "@/lib/crm-client";
import { TimeAgo } from "./client-only";

const ICONS: Record<string, { icon: React.ReactNode; cls: string }> = {
  CREATED: { icon: <CirclePlus size={13} />, cls: "bg-blue-100 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400" },
  UPDATED: { icon: <Pencil size={12} />, cls: "bg-zinc-100 dark:bg-zinc-500/15 text-zinc-600 dark:text-zinc-400" },
  STAGE_CHANGED: { icon: <ArrowRightLeft size={12} />, cls: "bg-purple-100 dark:bg-purple-500/15 text-purple-600 dark:text-purple-400" },
  NOTE_ADDED: { icon: <StickyNote size={12} />, cls: "bg-amber-100 dark:bg-amber-500/15 text-amber-700 dark:text-amber-400" },
  TASK_CREATED: { icon: <ListTodo size={12} />, cls: "bg-orange-100 dark:bg-orange-500/15 text-orange-600 dark:text-orange-400" },
  TASK_COMPLETED: { icon: <CheckCircle2 size={12} />, cls: "bg-green-100 dark:bg-green-500/15 text-green-600 dark:text-green-400" },
  EMAIL_LOGGED: { icon: <Mail size={12} />, cls: "bg-sky-100 dark:bg-sky-500/15 text-sky-600 dark:text-sky-400" },
  LINKED: { icon: <Link2 size={12} />, cls: "bg-indigo-100 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400" },
  INVOICE: { icon: <Receipt size={12} />, cls: "bg-emerald-100 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400" },
  DOCUMENT_ADDED: { icon: <FileUp size={12} />, cls: "bg-cyan-100 dark:bg-cyan-500/15 text-cyan-700 dark:text-cyan-400" },
  DOCUMENT_DELETED: { icon: <FileMinus size={12} />, cls: "bg-zinc-100 dark:bg-zinc-500/15 text-zinc-600 dark:text-zinc-400" },
};

export function RecordTimeline({
  activities,
  emptyText = "Sin actividad todavía.",
  recordLinks,
}: {
  activities: ActivityDTO[];
  emptyText?: string;
  /** Cross-record feeds (home): names keyed by "TYPE:id", shown as a link after each entry. */
  recordLinks?: { tenantSlug: string; names: Record<string, string> };
}) {
  if (activities.length === 0) {
    return <p className="text-sm text-muted-foreground py-6 text-center">{emptyText}</p>;
  }
  return (
    <ol className="relative space-y-5 before:absolute before:left-[11px] before:top-2 before:bottom-2 before:w-px before:bg-border/60">
      {activities.map((a) => {
        const meta = ICONS[a.type] ?? ICONS.UPDATED;
        const preview =
          a.data && typeof a.data === "object" && "preview" in (a.data as Record<string, unknown>)
            ? String((a.data as Record<string, unknown>).preview)
            : null;
        const recordName = recordLinks?.names[`${a.entityType}:${a.entityId}`];
        return (
          <li key={a.id} className="relative flex gap-3 pl-0">
            <span className={`relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ring-4 ring-background ${meta.cls}`}>
              {meta.icon}
            </span>
            <div className="min-w-0 pt-0.5">
              <p className="text-[13px] leading-snug">
                <span className="font-semibold">{a.actorName ?? "Sistema"}</span> <span className="text-foreground/90">{a.summary}</span>
                {recordName && isEntityTypeClient(a.entityType) && (
                  <>
                    {" · "}
                    <Link href={entityPath(recordLinks!.tenantSlug, a.entityType, a.entityId)} className="font-medium text-[#2f6bff] hover:underline">
                      {recordName}
                    </Link>
                  </>
                )}
              </p>
              {preview && <p className="mt-1 text-xs text-muted-foreground line-clamp-2 border-l-2 border-border pl-2">{preview}</p>}
              <TimeAgo iso={a.createdAt} className="text-[11px] text-muted-foreground" />
            </div>
          </li>
        );
      })}
    </ol>
  );
}
