import React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

/* Small dependency-free chart primitives (server-renderable). Each chart keeps
   text in neutral inks, uses thin rounded bars, exposes a hover tooltip and an
   sr-only table so values are never conveyed by color or shape alone. */

export function ReportCard({
  title,
  subtitle,
  children,
  className,
  action,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  className?: string;
  action?: React.ReactNode;
}) {
  return (
    <section className={cn("rounded-xl border border-border/60 bg-background p-5 flex flex-col min-w-0", className)}>
      <header className="flex items-start justify-between gap-3 mb-4">
        <div className="min-w-0">
          <h2 className="text-[13px] font-semibold">{title}</h2>
          {subtitle && <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>}
        </div>
        {action}
      </header>
      <div className="flex-1 min-h-0">{children}</div>
    </section>
  );
}

export function EmptyChart({ children }: { children: React.ReactNode }) {
  return (
    <div className="h-full min-h-[120px] flex items-center justify-center rounded-lg border border-dashed border-border/70 px-4 text-center text-xs text-muted-foreground">
      {children}
    </div>
  );
}

export function Stat({ label, value, hint, href }: { label: string; value: string; hint?: string; href?: string }) {
  const body = (
    <>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-xl font-semibold mt-1.5 tabular-nums">{value}</div>
      {hint && <div className="text-[11px] text-muted-foreground mt-0.5">{hint}</div>}
    </>
  );
  const cls = "rounded-xl border border-border/60 p-4 min-w-0";
  return href ? (
    <Link href={href} className={cn(cls, "hover:bg-muted/30 transition-colors")}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

function Tooltip({ children }: { children: React.ReactNode }) {
  return (
    <span
      role="presentation"
      className="pointer-events-none absolute z-10 left-1/2 -translate-x-1/2 bottom-full mb-1.5 whitespace-nowrap rounded-md border border-border/60 bg-popover px-2 py-1 text-[11px] text-popover-foreground shadow-sm opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity"
    >
      {children}
    </span>
  );
}

export type BarItem = {
  key: string;
  label: string;
  value: number;
  /** Text shown at the end of the bar */
  display: string;
  /** Secondary text under the label */
  sub?: string;
  /** Tailwind bg-* class for the mark (defaults to the accent) */
  color?: string;
  tooltip?: string;
};

/** Horizontal bar list: one row per category, bar length ∝ value. */
export function HBarList({ items, caption }: { items: BarItem[]; caption: string }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <>
      <ul className="space-y-3" aria-hidden="true">
        {items.map((i) => (
          <li key={i.key} className="group relative">
            <div className="flex items-baseline justify-between gap-3 text-[13px]">
              <span className="truncate">{i.label}</span>
              <span className="tabular-nums text-muted-foreground shrink-0">{i.display}</span>
            </div>
            <div className="mt-1.5 h-2 rounded-full bg-muted/70 overflow-hidden">
              <div
                className={cn("h-full rounded-full", i.color ?? "bg-[#2f6bff]")}
                style={{ width: `${i.value > 0 ? Math.max(2, (i.value / max) * 100) : 0}%` }}
              />
            </div>
            {i.sub && <div className="text-[11px] text-muted-foreground mt-1">{i.sub}</div>}
            {i.tooltip && <Tooltip>{i.tooltip}</Tooltip>}
          </li>
        ))}
      </ul>
      <SrTable caption={caption} rows={items.map((i) => [i.label, i.display + (i.sub ? ` · ${i.sub}` : "")])} />
    </>
  );
}

/** Conversion funnel: centered bars that narrow per step, with step-to-step conversion. */
export function Funnel({ steps }: { steps: { id: string; label: string; count: number }[] }) {
  const top = Math.max(1, steps[0]?.count ?? 0);
  return (
    <>
      <ol className="space-y-1.5" aria-hidden="true">
        {steps.map((s, i) => {
          const prev = i > 0 ? steps[i - 1].count : null;
          const conv = prev ? Math.round((s.count / prev) * 100) : null;
          const pctOfTop = Math.round((s.count / top) * 100);
          return (
            <li key={s.id} className="group relative grid grid-cols-[110px_1fr_64px] sm:grid-cols-[130px_1fr_72px] items-center gap-3 text-[13px]">
              <span className="truncate text-muted-foreground">{s.label}</span>
              <div className="h-7 flex justify-center rounded-md bg-muted/40">
                <div
                  className={cn("h-full rounded-md", s.id === "WON" ? "bg-green-500/80" : "bg-[#2f6bff]")}
                  style={{ width: `${s.count > 0 ? Math.max(3, pctOfTop) : 0}%`, opacity: s.id === "WON" ? 1 : 1 - i * 0.14 }}
                />
              </div>
              <span className="text-right tabular-nums">
                {s.count}
                {conv !== null && <span className="block text-[10px] text-muted-foreground leading-tight">{conv}% del paso anterior</span>}
              </span>
              <Tooltip>
                {s.label}: {s.count} · {pctOfTop}% del total
              </Tooltip>
            </li>
          );
        })}
      </ol>
      <SrTable
        caption="Embudo de conversión"
        rows={steps.map((s, i) => [s.label, `${s.count}${i > 0 && steps[i - 1].count ? ` (${Math.round((s.count / steps[i - 1].count) * 100)}% del paso anterior)` : ""}`])}
      />
    </>
  );
}

/** Vertical bars for a time series (e.g. monthly revenue). */
export function ColumnChart({
  points,
  caption,
}: {
  points: { key: string; label: string; value: number; display: string; tooltip: string }[];
  caption: string;
}) {
  const max = Math.max(1, ...points.map((p) => p.value));
  return (
    <>
      <div className="flex flex-col" aria-hidden="true">
        <div className="relative h-44 flex items-end gap-1.5 sm:gap-2 border-b border-border/60">
          <div className="absolute inset-x-0 top-0 border-t border-dashed border-border/50" />
          <span className="absolute -top-2 right-0 bg-background pl-1 text-[10px] text-muted-foreground tabular-nums">
            {points.find((p) => p.value === max)?.display ?? ""}
          </span>
          {points.map((p) => (
            <div key={p.key} tabIndex={0} className="group relative flex-1 h-full flex items-end justify-center outline-none">
              <div
                className="w-full max-w-[28px] rounded-t-[4px] bg-[#2f6bff] group-hover:bg-[#1a55e8] group-focus:bg-[#1a55e8] transition-colors"
                style={{ height: `${p.value > 0 ? Math.max(2, (p.value / max) * 100) : 0}%` }}
              />
              <Tooltip>{p.tooltip}</Tooltip>
            </div>
          ))}
        </div>
        <div className="flex gap-1.5 sm:gap-2 mt-1.5">
          {points.map((p) => (
            <span key={p.key} className="flex-1 text-center text-[10px] text-muted-foreground capitalize truncate">
              {p.label}
            </span>
          ))}
        </div>
      </div>
      <SrTable caption={caption} rows={points.map((p) => [p.tooltip.split(":")[0], p.display])} />
    </>
  );
}

/** Two-part stacked bar with legend (e.g. completed vs pending). */
export function SplitBar({
  parts,
  caption,
}: {
  parts: { key: string; label: string; value: number; color: string }[];
  caption: string;
}) {
  const total = parts.reduce((s, p) => s + p.value, 0);
  return (
    <>
      <div aria-hidden="true">
        <div className="flex h-3 w-full gap-[2px] overflow-hidden rounded-full bg-muted/70">
          {parts.map((p) =>
            p.value > 0 ? (
              <div key={p.key} className={cn("h-full first:rounded-l-full last:rounded-r-full", p.color)} style={{ width: `${(p.value / total) * 100}%` }} title={`${p.label}: ${p.value}`} />
            ) : null
          )}
        </div>
        <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-[13px]">
          {parts.map((p) => (
            <li key={p.key} className="flex items-center gap-2">
              <span className={cn("h-2.5 w-2.5 rounded-sm", p.color)} />
              <span className="text-muted-foreground">{p.label}</span>
              <span className="tabular-nums font-medium">{p.value}</span>
              {total > 0 && <span className="text-xs text-muted-foreground tabular-nums">({Math.round((p.value / total) * 100)}%)</span>}
            </li>
          ))}
        </ul>
      </div>
      <SrTable caption={caption} rows={parts.map((p) => [p.label, String(p.value)])} />
    </>
  );
}

function SrTable({ caption, rows }: { caption: string; rows: string[][] }) {
  return (
    <table className="sr-only">
      <caption>{caption}</caption>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i}>
            {r.map((c, j) => (j === 0 ? <th key={j} scope="row">{c}</th> : <td key={j}>{c}</td>))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
