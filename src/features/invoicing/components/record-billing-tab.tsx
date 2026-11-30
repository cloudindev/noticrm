import React from "react";
import Link from "next/link";
import { FileText, Plus, Receipt } from "lucide-react";
import { docLabel, fmtDate, money } from "../calc";
import type { DocListItem } from "../types";
import { StatusBadge } from "./ui";

/** "Presupuestos y facturas" tab for opportunity / company records. */
export function RecordBillingTab({
  tenantSlug,
  docs,
  actions,
  empty,
}: {
  tenantSlug: string;
  docs: DocListItem[];
  actions: { href: string; label: string; primary?: boolean }[];
  empty: string;
}) {
  const base = `/${tenantSlug}/billing`;
  const invoiced = docs.filter((d) => d.kind === "INVOICE" && d.status !== "DRAFT").reduce((s, d) => s + d.total, 0);
  const pending = docs
    .filter((d) => d.kind === "INVOICE" && d.status === "ISSUED")
    .reduce((s, d) => s + Math.max(d.total - d.paidAmount, 0), 0);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-5 text-[13px]">
          <span>
            <span className="text-muted-foreground">Facturado </span>
            <span className="font-semibold tabular-nums">{money(invoiced)}</span>
          </span>
          <span>
            <span className="text-muted-foreground">Pendiente </span>
            <span className="font-semibold tabular-nums">{money(pending)}</span>
          </span>
        </div>
        <div className="flex gap-2">
          {actions.map((a) => (
            <Link
              key={a.href}
              href={a.href}
              className={
                a.primary
                  ? "inline-flex h-7 items-center gap-1 rounded-md bg-[#2f6bff] px-2.5 text-[12px] font-medium text-white hover:bg-[#1a55e8]"
                  : "inline-flex h-7 items-center gap-1 rounded-md border border-border/60 px-2.5 text-[12px] font-medium hover:bg-muted/50"
              }
            >
              <Plus size={13} /> {a.label}
            </Link>
          ))}
        </div>
      </div>
      {docs.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border/60 p-6 text-center text-sm text-muted-foreground">{empty}</p>
      ) : (
        <div className="divide-y divide-border/40 overflow-hidden rounded-xl border border-border/50">
          {docs.map((d) => (
            <Link key={d.id} href={`${base}/${d.id}`} className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-muted/40">
              {d.kind === "QUOTE" ? <FileText size={15} className="text-muted-foreground" /> : <Receipt size={15} className="text-muted-foreground" />}
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13px] font-medium">
                  {docLabel(d)} {d.fullNumber ?? "(borrador)"}
                </div>
                <div className="truncate text-xs text-muted-foreground">
                  {[d.title, fmtDate(d.issueDate ?? d.createdAt)].filter(Boolean).join(" · ")}
                </div>
              </div>
              <StatusBadge doc={d} />
              <span className="w-28 text-right text-[13px] font-medium tabular-nums">{money(d.total)}</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
