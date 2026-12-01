"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FileText, Plus, Receipt, Search, Settings } from "lucide-react";
import { cn } from "@/lib/utils";
import { STATUS_META, displayStatus, docLabel, fmtDate, money } from "../calc";
import type { DocListItem } from "../types";
import { StatusBadge, primaryBtn } from "./ui";

type Kpis = { invoicedYear: number; pending: number; overdue: number; openQuotes: number; openQuotesValue: number; year: number };

/** Case- and accent-insensitive search ("facturacion" finds "Facturación"). */
const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const INVOICE_FILTERS = ["ALL", "DRAFT", "ISSUED", "OVERDUE", "PAID", "CANCELLED"];
const QUOTE_FILTERS = ["ALL", "DRAFT", "SENT", "ACCEPTED", "REJECTED", "INVOICED", "EXPIRED"];

export function BillingList({
  tenantSlug,
  docs,
  kpis,
  initialTab,
  canCreate,
  isAdmin,
}: {
  tenantSlug: string;
  docs: DocListItem[];
  kpis: Kpis;
  initialTab: "invoices" | "quotes";
  canCreate: boolean;
  isAdmin: boolean;
}) {
  const router = useRouter();
  const base = `/${tenantSlug}/billing`;
  const [tab, setTab] = useState(initialTab);
  const [status, setStatus] = useState("ALL");
  const [q, setQ] = useState("");

  const kind = tab === "quotes" ? "QUOTE" : "INVOICE";
  const ofKind = useMemo(() => docs.filter((d) => d.kind === kind), [docs, kind]);
  const counts = useMemo(() => {
    const c: Record<string, number> = { ALL: ofKind.length };
    for (const d of ofKind) {
      const s = displayStatus(d);
      c[s] = (c[s] ?? 0) + 1;
      // "Vencida" is still an issued invoice; "Caducado" still a sent quote.
      if (s === "OVERDUE") c.ISSUED = (c.ISSUED ?? 0) + 1;
      if (s === "EXPIRED") c.SENT = (c.SENT ?? 0) + 1;
    }
    return c;
  }, [ofKind]);

  const rows = useMemo(() => {
    const t = fold(q.trim());
    return ofKind.filter((d) => {
      const s = displayStatus(d);
      if (status !== "ALL" && !(s === status || (status === "ISSUED" && s === "OVERDUE") || (status === "SENT" && s === "EXPIRED"))) return false;
      if (!t) return true;
      return [d.fullNumber, d.clientName, d.title].some((x) => x && fold(x).includes(t));
    });
  }, [ofKind, status, q]);

  const switchTab = (t: "invoices" | "quotes") => {
    setTab(t);
    setStatus("ALL");
    router.replace(`${base}${t === "quotes" ? "?tab=quotes" : ""}`, { scroll: false });
  };

  const filters = tab === "quotes" ? QUOTE_FILTERS : INVOICE_FILTERS;

  return (
    <div className="flex h-full flex-col bg-background">
      <div className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-border/40 px-4 sm:px-6">
        <div className="flex items-center gap-2.5">
          <Receipt size={16} className="text-muted-foreground" />
          <h1 className="text-sm font-semibold tracking-tight">Facturación</h1>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {isAdmin && (
            <Link href={`${base}/settings`} title="Ajustes de facturación" className="inline-flex h-7 items-center gap-1.5 rounded-md border border-border/60 px-2.5 text-[12px] font-medium hover:bg-muted/50">
              <Settings size={13} /> <span className="hidden sm:inline">Ajustes</span>
            </Link>
          )}
          {canCreate && (
            <>
              <Link href={`${base}/new?kind=quote`} className="inline-flex h-7 items-center gap-1.5 rounded-md border border-border/60 px-2.5 text-[12px] font-medium hover:bg-muted/50">
                <Plus size={13} /> <span className="sm:hidden">Presupuesto</span><span className="hidden sm:inline">Nuevo presupuesto</span>
              </Link>
              <Link href={`${base}/new?kind=invoice`} className={cn("inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-[12px] font-medium", primaryBtn)}>
                <Plus size={13} /> <span className="sm:hidden">Factura</span><span className="hidden sm:inline">Nueva factura</span>
              </Link>
            </>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        <div className="grid grid-cols-2 gap-3 px-6 pt-5 lg:grid-cols-4">
          <Kpi label={`Facturado ${kpis.year}`} value={money(kpis.invoicedYear)} hint="Base + IVA − IRPF, facturas emitidas" />
          <Kpi label="Pendiente de cobro" value={money(kpis.pending)} />
          <Kpi label="Vencido" value={money(kpis.overdue)} tone={kpis.overdue > 0 ? "danger" : undefined} />
          <Kpi label="Presupuestos abiertos" value={String(kpis.openQuotes)} hint={money(kpis.openQuotesValue)} />
        </div>

        <div className="mt-5 flex items-center gap-1 border-b border-border/40 px-6">
          {(
            [
              ["invoices", "Facturas", docs.filter((d) => d.kind === "INVOICE").length],
              ["quotes", "Presupuestos", docs.filter((d) => d.kind === "QUOTE").length],
            ] as const
          ).map(([id, label, count]) => (
            <button
              key={id}
              type="button"
              onClick={() => switchTab(id)}
              className={cn("relative px-3 pb-2.5 pt-1 text-[13px] font-medium", tab === id ? "text-foreground" : "text-muted-foreground hover:text-foreground")}
            >
              {label}
              <span className="ml-1.5 rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">{count}</span>
              {tab === id && <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-foreground" />}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 border-b border-border/30 px-6 py-2.5">
          <div className="relative w-64">
            <Search className="absolute left-2.5 top-2 h-4 w-4 text-muted-foreground" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Buscar número, cliente o concepto…"
              className="h-8 w-full rounded-md border border-border/60 bg-background pl-8 pr-2 text-sm outline-none focus:ring-2 focus:ring-[#2f6bff]/15"
            />
          </div>
          <div className="flex flex-wrap gap-1">
            {filters.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setStatus(f)}
                className={cn(
                  "h-7 rounded-md border px-2.5 text-[12px] font-medium",
                  status === f ? "border-foreground/20 bg-muted text-foreground" : "border-transparent text-muted-foreground hover:bg-muted/50"
                )}
              >
                {f === "ALL" ? "Todos" : STATUS_META[f]?.label}
                {counts[f] ? <span className="ml-1 text-muted-foreground">{counts[f]}</span> : null}
              </button>
            ))}
          </div>
        </div>

        <table className="w-full border-separate border-spacing-0 text-[13px]">
          <thead className="sticky top-0 z-10 bg-background">
            <tr className="text-[12px] text-muted-foreground">
              <th className="border-b border-border/50 px-6 py-2 text-left font-medium">Número</th>
              <th className="border-b border-border/50 px-3 py-2 text-left font-medium">Cliente</th>
              <th className="hidden border-b border-border/50 px-3 py-2 text-left font-medium md:table-cell">Concepto</th>
              <th className="border-b border-border/50 px-3 py-2 text-left font-medium">Fecha</th>
              <th className="hidden border-b border-border/50 px-3 py-2 text-left font-medium lg:table-cell">{tab === "quotes" ? "Válido hasta" : "Vencimiento"}</th>
              <th className="border-b border-border/50 px-3 py-2 text-left font-medium">Estado</th>
              <th className="border-b border-border/50 px-6 py-2 text-right font-medium">Total</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((d) => (
              <tr key={d.id} className="cursor-pointer hover:bg-muted/30" onClick={() => router.push(`${base}/${d.id}`)}>
                <td className="border-b border-border/40 px-6 py-2.5">
                  <Link href={`${base}/${d.id}`} className="flex items-center gap-2 whitespace-nowrap font-medium" onClick={(e) => e.stopPropagation()}>
                    {d.kind === "QUOTE" ? <FileText size={14} className="text-muted-foreground" /> : <Receipt size={14} className="text-muted-foreground" />}
                    <span className={cn(!d.fullNumber && "text-muted-foreground")}>{d.fullNumber ?? "Borrador"}</span>
                    {d.type === "RECTIFYING" && <span className="rounded bg-amber-100 px-1 text-[10px] font-semibold text-amber-700 dark:bg-amber-500/15 dark:text-amber-400">R</span>}
                  </Link>
                </td>
                <td className="max-w-[240px] truncate border-b border-border/40 px-3 py-2.5">{d.clientName || <span className="text-muted-foreground/50">Sin cliente</span>}</td>
                <td className="hidden max-w-[280px] truncate border-b border-border/40 px-3 py-2.5 text-muted-foreground md:table-cell">{d.title || docLabel(d)}</td>
                <td className="border-b border-border/40 px-3 py-2.5 tabular-nums text-muted-foreground">{fmtDate(d.issueDate ?? d.createdAt)}</td>
                <td className="hidden border-b border-border/40 px-3 py-2.5 tabular-nums text-muted-foreground lg:table-cell">
                  {fmtDate(d.kind === "QUOTE" ? d.validUntil : d.dueDate)}
                </td>
                <td className="border-b border-border/40 px-3 py-2.5">
                  <StatusBadge doc={d} />
                  {d.kind === "INVOICE" && d.status === "ISSUED" && d.paidAmount > 0 && (
                    <span className="ml-1.5 text-[11px] text-muted-foreground">cobrado {money(d.paidAmount)}</span>
                  )}
                </td>
                <td className="border-b border-border/40 px-6 py-2.5 text-right font-medium tabular-nums">{money(d.total)}</td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={7} className="h-40 text-center text-muted-foreground">
                  {ofKind.length === 0 ? (
                    <div className="space-y-2">
                      <div>{tab === "quotes" ? "Todavía no has creado presupuestos." : "Todavía no has creado facturas."}</div>
                      {canCreate && (
                        <Link href={`${base}/new?kind=${tab === "quotes" ? "quote" : "invoice"}`} className="text-[13px] font-medium text-[#2f6bff] hover:underline">
                          {tab === "quotes" ? "Crear el primer presupuesto" : "Crear la primera factura"}
                        </Link>
                      )}
                    </div>
                  ) : (
                    "Ningún documento coincide con los filtros."
                  )}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Kpi({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: "danger" }) {
  return (
    <div className="rounded-xl border border-border/60 px-4 py-3">
      <div className="text-[12px] text-muted-foreground">{label}</div>
      <div className={cn("mt-1 text-lg font-semibold tabular-nums tracking-tight", tone === "danger" && "text-red-600")}>{value}</div>
      {hint && <div className="mt-0.5 truncate text-[11px] text-muted-foreground">{hint}</div>}
    </div>
  );
}
