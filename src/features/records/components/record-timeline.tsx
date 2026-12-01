import React from "react";
import Link from "next/link";
import { ArrowRightLeft, CheckCircle2, CirclePlus, Link2, ListTodo, Mail, Pencil, StickyNote, Receipt } from "lucide-react";
import type { ActivityDTO } from "@/lib/queries";
import { entityPath, isEntityTypeClient } from "@/lib/crm-client";
import { TimeAgo } from "./client-only";

const ICONS: Record<string, { icon: React.ReactNode; cls: string }> = {
  CREATED: { icon: <CirclePlus size={13} />, cls: "bg-blue-100 text-blue-600" },
  UPDATED: { icon: <Pencil size={12} />, cls: "bg-zinc-100 text-zinc-600" },
  STAGE_CHANGED: { icon: <ArrowRightLeft size={12} />, cls: "bg-purple-100 text-purple-600" },
  NOTE_ADDED: { icon: <StickyNote size={12} />, cls: "bg-amber-100 text-amber-700" },
  TASK_CREATED: { icon: <ListTodo size={12} />, cls: "bg-orange-100 text-orange-600" },
  TASK_COMPLETED: { icon: <CheckCircle2 size={12} />, cls: "bg-green-100 text-green-600" },
  EMAIL_LOGGED: { icon: <Mail size={12} />, cls: "bg-sky-100 text-sky-600" },
  LINKED: { icon: <Link2 size={12} />, cls: "bg-indigo-100 text-indigo-600" },
  INVOICE: { icon: <Receipt size={12} />, cls: "bg-emerald-100 text-emerald-700" },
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
