"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ChevronLeft, Link2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { EntityType } from "@/lib/crm-client";
import { deleteRecord } from "../actions";

export type RecordTab = { id: string; label: string; count?: number; content: React.ReactNode };

interface Props {
  tenantSlug: string;
  entityType: EntityType;
  recordId: string;
  title: string;
  subtitle?: React.ReactNode;
  avatar: React.ReactNode;
  backHref: string;
  backLabel: string;
  tabs: RecordTab[];
  sidebar: React.ReactNode;
  actions?: React.ReactNode;
  /** Shown at the right end of the title row (e.g. previous/next record arrows). */
  titleAside?: React.ReactNode;
  canDelete: boolean;
}

export function RecordShell(props: Props) {
  const router = useRouter();
  const [tab, setTab] = useState(props.tabs[0]?.id);
  const [deleting, setDeleting] = useState(false);
  // Below lg the attributes sidebar is hidden, so it is offered as a "Detalles" tab instead.
  const tabs: (RecordTab & { mobileOnly?: boolean })[] = [
    ...props.tabs.slice(0, 1),
    { id: "__details", label: "Detalles", content: props.sidebar, mobileOnly: true },
    ...props.tabs.slice(1),
  ];
  const active = tabs.find((t) => t.id === tab) ?? tabs[0];

  const copyLink = async () => {
    await navigator.clipboard.writeText(window.location.href);
    toast.success("Enlace copiado");
  };

  const remove = async () => {
    if (!confirm(`¿Eliminar «${props.title}»? Esta acción no se puede deshacer.`)) return;
    setDeleting(true);
    const res = await deleteRecord(props.tenantSlug, props.entityType, props.recordId);
    if ("error" in res) {
      setDeleting(false);
      return toast.error(res.error);
    }
    toast.success("Registro eliminado");
    router.push(props.backHref);
  };

  return (
    <div className="flex h-full flex-col bg-background overflow-hidden">
      {/* Breadcrumb bar */}
      <div className="flex items-center justify-between gap-3 border-b border-border/40 px-4 sm:px-6 h-12 shrink-0">
        <Link
          href={props.backHref}
          aria-label={`Volver a ${props.backLabel}`}
          className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground shrink-0"
        >
          <ChevronLeft size={16} /> <span className="hidden sm:inline">{props.backLabel}</span>
        </Link>
        <div className="flex items-center gap-2 min-w-0">
          {props.actions}
          <Button variant="outline" size="icon-sm" onClick={copyLink} title="Copiar enlace" aria-label="Copiar enlace" className="shrink-0">
            <Link2 size={14} />
          </Button>
          {props.canDelete && (
            <Button
              variant="outline"
              size="icon-sm"
              onClick={remove}
              disabled={deleting}
              title="Eliminar"
              aria-label="Eliminar registro"
              className="shrink-0 text-red-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/15"
            >
              <Trash2 size={14} />
            </Button>
          )}
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        <div className="flex-1 min-w-0 overflow-y-auto">
          <div className="px-4 sm:px-8 pt-5 sm:pt-7 pb-0">
            <div className="flex items-center gap-4">
              {props.avatar}
              <div className="min-w-0 flex-1">
                <h1 className="text-xl sm:text-2xl font-semibold tracking-tight truncate">{props.title}</h1>
                {props.subtitle && <div className="text-sm text-muted-foreground mt-0.5 min-w-0">{props.subtitle}</div>}
              </div>
              {props.titleAside}
            </div>
            <div className="flex items-center gap-1 mt-6 border-b border-border/40 overflow-x-auto">
              {tabs.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  aria-current={active?.id === t.id ? "page" : undefined}
                  onClick={() => setTab(t.id)}
                  className={cn(
                    "relative px-3 pb-2.5 pt-1 text-[13px] font-medium whitespace-nowrap transition-colors",
                    t.mobileOnly && "lg:hidden",
                    active?.id === t.id ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {t.label}
                  {t.count !== undefined && (
                    <span className="ml-1.5 rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">{t.count}</span>
                  )}
                  {active?.id === t.id && <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-foreground" />}
                </button>
              ))}
            </div>
          </div>
          <div className="px-4 sm:px-8 py-5 sm:py-7 max-w-[900px]">{active?.content}</div>
        </div>

        <aside className="hidden lg:block w-[360px] shrink-0 border-l border-border/40 overflow-y-auto px-6 py-6">{props.sidebar}</aside>
      </div>
    </div>
  );
}

/** Small list of related records shown inside a record page. */
export function RelatedList({
  title,
  items,
  empty,
  action,
}: {
  title: string;
  items: { id: string; href: string; icon: React.ReactNode; title: string; subtitle?: string | null; right?: React.ReactNode }[];
  empty: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">
          {title} <span className="text-muted-foreground font-normal">({items.length})</span>
        </h3>
        {action}
      </div>
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground border border-dashed border-border/60 rounded-xl p-4 text-center">{empty}</p>
      ) : (
        <div className="border border-border/50 rounded-xl divide-y divide-border/40 overflow-hidden">
          {items.map((it) => (
            <Link key={it.id} href={it.href} className="flex items-center gap-3 px-4 py-2.5 hover:bg-muted/40 transition-colors">
              {it.icon}
              <div className="min-w-0 flex-1">
                <div className="text-[13px] font-medium truncate">{it.title}</div>
                {it.subtitle && <div className="text-xs text-muted-foreground truncate">{it.subtitle}</div>}
              </div>
              {it.right}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
