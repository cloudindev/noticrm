"use client";

import { useSyncExternalStore } from "react";

const noopSubscribe = () => () => {};

/**
 * Renders a date only on the client, in the viewer's locale/timezone. Server and
 * browser ICU data/timezones differ, so formatting during SSR causes hydration errors.
 */
export function ClientDate({ iso, format, className }: { iso: string; format: (d: Date) => string; className?: string }) {
  const hydrated = useSyncExternalStore(noopSubscribe, () => true, () => false);
  return (
    <time dateTime={iso} className={className} suppressHydrationWarning>
      {hydrated ? format(new Date(iso)) : " "}
    </time>
  );
}
