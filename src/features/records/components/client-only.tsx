"use client";

import React, { useSyncExternalStore } from "react";
import { format, formatDistanceToNow } from "date-fns";
import { es } from "date-fns/locale";

const noopSubscribe = () => () => {};

/**
 * False during SSR and hydration, true afterwards. Use it for output that depends on the viewer's
 * clock or timezone ("Hoy", "hace 5 minutos", 14:32): the server (UTC in production) would render
 * something else and break hydration.
 */
export function useHydrated() {
  return useSyncExternalStore(noopSubscribe, () => true, () => false);
}

export function ClientOnly({ children, fallback = null }: { children: React.ReactNode; fallback?: React.ReactNode }) {
  return useHydrated() ? children : fallback;
}

/** Relative time ("hace 3 horas") with the exact local date/time as tooltip. */
export function TimeAgo({ iso, className }: { iso: string; className?: string }) {
  const hydrated = useHydrated();
  const d = new Date(iso);
  return (
    <time
      dateTime={iso}
      className={className}
      title={hydrated ? format(d, "d MMM yyyy, HH:mm", { locale: es }) : undefined}
      // The relative text can tick over a minute between SSR and hydration.
      suppressHydrationWarning
    >
      {formatDistanceToNow(d, { addSuffix: true, locale: es })}
    </time>
  );
}
