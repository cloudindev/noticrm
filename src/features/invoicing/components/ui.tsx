import React from "react";
import Link from "next/link";
import { Receipt } from "lucide-react";
import { cn } from "@/lib/utils";
import { STATUS_META, displayStatus } from "../calc";

export const inputCls =
  "h-8 w-full rounded-md border border-border/60 bg-background px-2.5 text-[13px] outline-none transition-colors placeholder:text-muted-foreground/60 focus:border-[#2f6bff]/50 focus:ring-2 focus:ring-[#2f6bff]/15 disabled:cursor-not-allowed disabled:bg-muted/30 disabled:text-muted-foreground";
export const textareaCls =
  "w-full rounded-md border border-border/60 bg-background px-2.5 py-2 text-[13px] leading-relaxed outline-none transition-colors placeholder:text-muted-foreground/60 focus:border-[#2f6bff]/50 focus:ring-2 focus:ring-[#2f6bff]/15 disabled:cursor-not-allowed disabled:bg-muted/30";
export const selectCls = cn(inputCls, "pr-7 appearance-none bg-[url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23888' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")] bg-[length:12px] bg-[right_8px_center] bg-no-repeat");
export const primaryBtn = "bg-[#2f6bff] hover:bg-[#1a55e8] text-white";

export function Field({ label, children, className, hint }: { label: string; children: React.ReactNode; className?: string; hint?: string }) {
  return (
    <label className={cn("block space-y-1", className)}>
      <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{label}</span>
      {children}
      {hint && <span className="block text-[11px] text-muted-foreground/80">{hint}</span>}
    </label>
  );
}

export function Card({ title, action, children, className }: { title?: React.ReactNode; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-xl border border-border/60 bg-background", className)}>
      {title && (
        <div className="flex items-center justify-between gap-2 border-b border-border/40 px-4 h-11">
          <h3 className="text-[13px] font-semibold">{title}</h3>
          {action}
        </div>
      )}
      <div className="p-4">{children}</div>
    </section>
  );
}

export function StatusBadge({ doc, className }: { doc: { kind: string; status: string; dueDate?: string | null; validUntil?: string | null; total?: number }; className?: string }) {
  const meta = STATUS_META[displayStatus(doc)] ?? STATUS_META.DRAFT;
  return <span className={cn("inline-flex items-center rounded px-1.5 py-0.5 text-[11px] font-medium whitespace-nowrap", meta.cls, className)}>{meta.label}</span>;
}

export function ModuleNotInstalled({ tenantSlug, isAdmin }: { tenantSlug: string; isAdmin: boolean }) {
  return (
    <div className="flex h-full items-center justify-center p-8">
      <div className="max-w-sm text-center">
        <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-xl border border-border/60 bg-muted/30">
          <Receipt size={20} className="text-muted-foreground" />
        </div>
        <h1 className="text-base font-semibold">Facturación no está instalado</h1>
        <p className="mt-1.5 text-[13px] text-muted-foreground">
          Instala el módulo desde el Marketplace para crear facturas y presupuestos.
          {!isAdmin && " Pide a un administrador del espacio de trabajo que lo instale."}
        </p>
        <Link
          href={`/${tenantSlug}/marketplace`}
          className="mt-5 inline-flex h-8 items-center rounded-lg bg-[#2f6bff] px-3 text-[13px] font-medium text-white hover:bg-[#1a55e8]"
        >
          Ir al Marketplace
        </Link>
      </div>
    </div>
  );
}

/** Parses "1.234,56" / "1234.56" / "12,5" into a number (NaN when invalid). */
export function parseNum(raw: string | number): number {
  if (typeof raw === "number") return raw;
  const s = raw.trim().replace(/\s/g, "");
  if (!s) return 0;
  const normalized = s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s;
  return /^-?\d*\.?\d+$|^-?\d+\.?$/.test(normalized) ? Number(normalized) : NaN;
}

export const numStr = (n: number) => (Number.isFinite(n) ? String(n).replace(".", ",") : "");
