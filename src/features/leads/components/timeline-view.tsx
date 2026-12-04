"use client";

import React from "react";
import Link from "next/link";
import { CompanyLogo } from "@/features/companies/components/companies-client";
import { formatDay, formatMoney } from "@/lib/crm-client";
import { OPEN_STAGES, stageColor, stageLabel } from "../constants";
import type { LeadRow } from "./leads-client";
import { rememberListOrder } from "@/features/records/components/record-nav";

/** Forecast: open/won deals grouped by expected close month, with totals. */
export function TimelineView({ leads, tenantSlug }: { leads: LeadRow[]; tenantSlug: string }) {
  const sorted = [...leads]
    .filter((l) => l.status !== "LOST")
    .sort((a, b) => {
      if (!a.dueDate) return 1;
      if (!b.dueDate) return -1;
      return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
    });

  const groups = new Map<string, LeadRow[]>();
  for (const l of sorted) {
    const key = l.dueDate ? formatDay(l.dueDate, "MMMM yyyy") : "Sin fecha prevista";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(l);
  }

  if (sorted.length === 0) {
    return <div className="p-12 text-center text-sm text-muted-foreground">No hay oportunidades abiertas para prever.</div>;
  }

  return (
    <div className="h-full overflow-auto p-4 sm:p-8">
      <div className="max-w-4xl mx-auto space-y-10">
        {[...groups.entries()].map(([month, items]) => {
          const total = items.reduce((s, l) => s + (l.value ?? 0), 0);
          const weighted = items
            .filter((l) => OPEN_STAGES.includes(l.status as never))
            .reduce((s, l) => s + ((l.value ?? 0) * (l.probability ?? 0)) / 100, 0);
          const won = items.filter((l) => l.status === "WON").reduce((s, l) => s + (l.value ?? 0), 0);
          return (
            <section key={month}>
              <div className="flex items-end justify-between gap-x-4 gap-y-1 flex-wrap border-b border-border/50 pb-2 mb-3">
                <h3 className="text-sm font-semibold capitalize">{month}</h3>
                <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-muted-foreground">
                  <span>
                    Total <b className="text-foreground">{formatMoney(total)}</b>
                  </span>
                  <span>
                    Ponderado <b className="text-foreground">{formatMoney(weighted)}</b>
                  </span>
                  {won > 0 && (
                    <span>
                      Ganado <b className="text-green-600">{formatMoney(won)}</b>
                    </span>
                  )}
                </div>
              </div>
              <div className="space-y-2">
                {items.map((l) => (
                  <Link
                    key={l.id}
                    href={`/${tenantSlug}/leads/${l.id}`}
                    onClick={() => rememberListOrder(tenantSlug, "LEAD", sorted.map((x) => x.id))}
                    className="flex items-center gap-3 sm:gap-4 rounded-xl border border-border/50 px-3 sm:px-4 py-3 hover:bg-muted/30"
                  >
                    <span className="w-12 sm:w-16 shrink-0 text-xs text-muted-foreground">{l.dueDate ? formatDay(l.dueDate, "d MMM") : "—"}</span>
                    <div className="flex-1 min-w-0">
                      <div className="text-[13px] font-semibold truncate">{l.name}</div>
                      {l.companyName && (
                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          <CompanyLogo name={l.companyName} logoUrl={l.companyLogoUrl} size={12} /> <span className="truncate">{l.companyName}</span>
                        </div>
                      )}
                    </div>
                    <span className="hidden sm:inline-flex items-center gap-1.5 rounded-md border border-border/60 px-1.5 py-0.5 text-xs">
                      <span className={`h-1.5 w-1.5 rounded-full ${stageColor(l.status)}`} />
                      {stageLabel(l.status)}
                    </span>
                    <span className="sm:w-24 shrink-0 text-right text-[13px] font-medium">{formatMoney(l.value)}</span>
                  </Link>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
