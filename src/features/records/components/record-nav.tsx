"use client";

import React, { useMemo, useSyncExternalStore } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import type { EntityType } from "@/lib/crm-client";

/** sessionStorage key holding the ids of a list as last shown (sorted/filtered), set when a row is opened. */
export const listOrderKey = (tenantSlug: string, entityType: EntityType) => `noticrm:list:${tenantSlug}:${entityType}`;

export function rememberListOrder(tenantSlug: string, entityType: EntityType, ids: string[]) {
  try {
    sessionStorage.setItem(listOrderKey(tenantSlug, entityType), JSON.stringify(ids));
  } catch {
    // Private mode / storage disabled: the record falls back to the default list order.
  }
}

const noopSubscribe = () => () => {};

/** Neighbours in the list the user came from; otherwise the server-computed default order. */
export function RecordNav({
  tenantSlug,
  entityType,
  recordId,
  hrefFor,
  fallback,
  noun = "registro",
}: {
  tenantSlug: string;
  entityType: EntityType;
  recordId: string;
  hrefFor: (id: string) => string;
  fallback: { prevId: string | null; nextId: string | null; index: number; total: number };
  noun?: string;
}) {
  const key = listOrderKey(tenantSlug, entityType);
  const stored = useSyncExternalStore(
    noopSubscribe,
    () => {
      try {
        return sessionStorage.getItem(key);
      } catch {
        return null;
      }
    },
    () => null
  );
  const nav = useMemo(() => {
    if (stored) {
      try {
        const ids: unknown = JSON.parse(stored);
        if (Array.isArray(ids)) {
          const i = ids.indexOf(recordId);
          if (i >= 0)
            return { prevId: (ids[i - 1] as string) ?? null, nextId: (ids[i + 1] as string) ?? null, index: i, total: ids.length };
        }
      } catch {
        // Corrupt value: ignore.
      }
    }
    return fallback;
  }, [stored, recordId, fallback]);

  if (nav.total <= 1) return null;
  const btn =
    "inline-flex h-8 w-8 items-center justify-center rounded-md border border-border/60 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors";
  const off = "pointer-events-none opacity-35";
  return (
    <div className="flex items-center gap-1.5 shrink-0">
      <span className="hidden sm:inline text-xs text-muted-foreground tabular-nums mr-1">
        {nav.index + 1} / {nav.total}
      </span>
      {nav.prevId ? (
        <Link href={hrefFor(nav.prevId)} className={btn} title={`${noun[0].toUpperCase()}${noun.slice(1)} anterior`} aria-label={`${noun} anterior`}>
          <ChevronLeft size={16} />
        </Link>
      ) : (
        <span className={cn(btn, off)} aria-hidden>
          <ChevronLeft size={16} />
        </span>
      )}
      {nav.nextId ? (
        <Link href={hrefFor(nav.nextId)} className={btn} title={`Siguiente ${noun}`} aria-label={`Siguiente ${noun}`}>
          <ChevronRight size={16} />
        </Link>
      ) : (
        <span className={cn(btn, off)} aria-hidden>
          <ChevronRight size={16} />
        </span>
      )}
    </div>
  );
}
