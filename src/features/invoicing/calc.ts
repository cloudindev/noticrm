// Client-safe invoicing helpers: money math (in cents), labels and formatting.
// The server recomputes every total with these same functions on save, so the
// client preview and the stored figures can never diverge.

export type DocKind = "INVOICE" | "QUOTE";
export type DocType = "ORDINARY" | "RECTIFYING";

export const VAT_RATES = [21, 10, 4, 0] as const;
export const IRPF_RATES = [0, 7, 15, 19] as const;

export const INVOICE_STATUSES = ["DRAFT", "ISSUED", "PAID", "CANCELLED"] as const;
export const QUOTE_STATUSES = ["DRAFT", "SENT", "ACCEPTED", "REJECTED", "INVOICED"] as const;

export const PAYMENT_METHODS = ["Transferencia bancaria", "Domiciliación bancaria", "Tarjeta", "Bizum", "Efectivo", "PayPal", "Otro"];

export type CalcLine = { quantity: number; unitPrice: number; discountPct: number; vatRate: number };

/** Half-away-from-zero rounding so negative (rectifying) amounts mirror positive ones. */
const roundHalfAway = (x: number) => Math.sign(x) * Math.round(Math.abs(x) + 1e-9);

export const toCents = (euros: number) => roundHalfAway((Number(euros) || 0) * 100);
export const fromCents = (cents: number) => cents / 100;
/** Rounds a euro amount to 2 decimals. */
export const round2 = (euros: number) => fromCents(toCents(euros));

export function lineAmounts(l: CalcLine) {
  const priceCents = toCents(l.unitPrice);
  const gross = roundHalfAway((Number(l.quantity) || 0) * priceCents);
  const pct = Math.min(Math.max(Number(l.discountPct) || 0, 0), 100);
  const discount = roundHalfAway((gross * pct) / 100);
  const net = gross - discount;
  return { gross, discount, net };
}

export type Totals = {
  subtotal: number;
  discountTotal: number;
  taxBase: number;
  vatTotal: number;
  irpfTotal: number;
  total: number;
  vatBreakdown: { rate: number; base: number; vat: number }[];
};

/** All results in euros (rounded to cents). VAT is rounded per rate, as in the Spanish VAT summary. */
export function computeTotals(lines: CalcLine[], irpfRate: number): Totals {
  let subtotal = 0;
  let discountTotal = 0;
  const byRate = new Map<number, number>();
  for (const l of lines) {
    const a = lineAmounts(l);
    subtotal += a.gross;
    discountTotal += a.discount;
    const rate = Number(l.vatRate) || 0;
    byRate.set(rate, (byRate.get(rate) ?? 0) + a.net);
  }
  const breakdown = [...byRate.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([rate, base]) => ({ rate, base, vat: roundHalfAway((base * rate) / 100) }));
  const taxBase = breakdown.reduce((s, b) => s + b.base, 0);
  const vatTotal = breakdown.reduce((s, b) => s + b.vat, 0);
  const irpfTotal = roundHalfAway((taxBase * (Number(irpfRate) || 0)) / 100);
  const total = taxBase + vatTotal - irpfTotal;
  return {
    subtotal: fromCents(subtotal),
    discountTotal: fromCents(discountTotal),
    taxBase: fromCents(taxBase),
    vatTotal: fromCents(vatTotal),
    irpfTotal: fromCents(irpfTotal),
    total: fromCents(total),
    vatBreakdown: breakdown.map((b) => ({ rate: b.rate, base: fromCents(b.base), vat: fromCents(b.vat) })),
  };
}

const eur = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR", minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const money = (n: number | null | undefined, currency = "EUR") =>
  n === null || n === undefined
    ? "—"
    : currency === "EUR"
      ? eur.format(n)
      : new Intl.NumberFormat("es-ES", { style: "currency", currency, minimumFractionDigits: 2 }).format(n);

export const num = (n: number) => new Intl.NumberFormat("es-ES", { maximumFractionDigits: 4 }).format(n);

export const fmtDate = (d: string | Date | null | undefined) =>
  d ? new Intl.DateTimeFormat("es-ES", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Madrid" }).format(new Date(d)) : "—";

/** yyyy-mm-dd for <input type="date">. */
export const dateInput = (d: string | Date | null | undefined) => {
  if (!d) return "";
  const x = new Date(d);
  return Number.isNaN(x.getTime()) ? "" : x.toISOString().slice(0, 10);
};

export const STATUS_META: Record<string, { label: string; cls: string }> = {
  DRAFT: { label: "Borrador", cls: "bg-muted text-muted-foreground" },
  ISSUED: { label: "Emitida", cls: "bg-[#2f6bff]/10 text-[#2f6bff]" },
  PAID: { label: "Cobrada", cls: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400" },
  CANCELLED: { label: "Anulada", cls: "bg-zinc-200 text-zinc-600 line-through dark:bg-zinc-700 dark:text-zinc-300" },
  OVERDUE: { label: "Vencida", cls: "bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-400" },
  SENT: { label: "Enviado", cls: "bg-[#2f6bff]/10 text-[#2f6bff]" },
  ACCEPTED: { label: "Aceptado", cls: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400" },
  REJECTED: { label: "Rechazado", cls: "bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-400" },
  INVOICED: { label: "Facturado", cls: "bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-400" },
  EXPIRED: { label: "Caducado", cls: "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400" },
};

const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

/** Status shown in the UI: adds the computed "Vencida" / "Caducado" states. */
export function displayStatus(d: { kind: string; status: string; dueDate?: string | Date | null; validUntil?: string | Date | null; total?: number }) {
  // Negative (rectifying) invoices are never "overdue": there is nothing to collect.
  const collectable = d.total === undefined || d.total > 0;
  if (d.kind === "INVOICE" && d.status === "ISSUED" && collectable && d.dueDate && new Date(d.dueDate) < startOfToday()) return "OVERDUE";
  if (d.kind === "QUOTE" && d.status === "SENT" && d.validUntil && new Date(d.validUntil) < startOfToday()) return "EXPIRED";
  return d.status;
}

export const docLabel = (d: { kind: string; type?: string | null }) =>
  d.kind === "QUOTE" ? "Presupuesto" : d.type === "RECTIFYING" ? "Factura rectificativa" : "Factura";

export const docNumber = (d: { fullNumber?: string | null }) => d.fullNumber || "Borrador";

export const formatFullNumber = (series: string, year: number, number: number) => `${series}${year}-${String(number).padStart(4, "0")}`;
