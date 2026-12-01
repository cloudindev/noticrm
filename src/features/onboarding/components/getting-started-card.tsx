"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Circle, Rocket, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { gettingStartedCookie } from "../getting-started-shared";

export type GettingStartedItem = {
  id: string;
  title: string;
  text: string;
  done: boolean;
  href?: string;
  cta?: string;
};


export function GettingStartedCard({
  tenantId,
  items,
  className,
}: {
  tenantId: string;
  items: GettingStartedItem[];
  className?: string;
}) {
  const [hidden, setHidden] = useState(false);
  if (hidden) return null;

  const done = items.filter((i) => i.done).length;
  const pct = Math.round((done / items.length) * 100);
  const nextId = items.find((i) => !i.done)?.id;

  function dismiss() {
    document.cookie = `${gettingStartedCookie(tenantId)}=1; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
    setHidden(true);
  }

  return (
    <section
      aria-labelledby="getting-started-title"
      className={cn("overflow-hidden rounded-xl border border-border bg-card shadow-xs", className)}
    >
      <div className="flex items-start gap-3 border-b border-border px-4 py-3.5 sm:px-5">
        <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#2f6bff]/10 text-[#2f6bff] dark:text-[#8eb0ff]">
          <Rocket className="size-4" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="getting-started-title" className="text-[15px] font-semibold tracking-[-0.01em] text-foreground">
            Primeros pasos
          </h2>
          <p className="text-[13px] text-muted-foreground">Completa estos pasos para poner tu CRM en marcha.</p>
          <div className="mt-2.5 flex items-center gap-3">
            <div
              className="h-1.5 w-full max-w-[240px] overflow-hidden rounded-full bg-muted"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={items.length}
              aria-valuenow={done}
              aria-label="Progreso de primeros pasos"
            >
              <div className="h-full rounded-full bg-[#2f6bff] transition-[width] duration-500" style={{ width: `${pct}%` }} />
            </div>
            <span className="shrink-0 text-[12px] tabular-nums text-muted-foreground">
              {done} de {items.length}
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Ocultar primeros pasos"
          title="Ocultar"
          className="-mt-1 -mr-1.5 flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/40"
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>

      <ul className="-mt-px -ml-px grid sm:grid-cols-2 xl:grid-cols-3">
        {items.map((item) => {
          const isNext = item.id === nextId;
          const body = (
            <>
              {item.done ? (
                <CheckCircle2 className="mt-px size-[18px] shrink-0 text-emerald-500" aria-hidden />
              ) : (
                <Circle className={cn("mt-px size-[18px] shrink-0", isNext ? "text-[#2f6bff]" : "text-muted-foreground/60")} aria-hidden />
              )}
              <div className="min-w-0 flex-1">
                <div
                  className={cn(
                    "text-[13.5px] font-medium",
                    item.done ? "text-muted-foreground line-through decoration-muted-foreground/40" : "text-foreground"
                  )}
                >
                  {item.title}
                  {item.done && <span className="sr-only"> (completado)</span>}
                </div>
                <div className="mt-0.5 text-[12.5px] leading-snug text-muted-foreground">{item.text}</div>
                {!item.done && item.cta && (
                  <span
                    className={cn(
                      "mt-2 inline-flex items-center gap-1 text-[12.5px] font-medium",
                      isNext ? "text-[#2f6bff] dark:text-[#8eb0ff]" : "text-foreground/70 group-hover:text-foreground"
                    )}
                  >
                    {item.cta}
                    <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
                  </span>
                )}
              </div>
            </>
          );
          return (
            <li key={item.id} className="border-t border-l border-border">
              {item.href && !item.done ? (
                <Link
                  href={item.href}
                  className="group flex h-full items-start gap-3 px-4 py-3.5 outline-none transition-colors hover:bg-muted/50 focus-visible:bg-muted/60 sm:px-5"
                >
                  {body}
                </Link>
              ) : (
                <div className="flex h-full items-start gap-3 px-4 py-3.5 sm:px-5">{body}</div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
