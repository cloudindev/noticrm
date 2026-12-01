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

/** Quantities and unit prices are stored with up to 4 decimals (see parseLines in actions.ts). */
const SCALE = 10_000;
const BIG_SCALE_TO_CENTS = BigInt((SCALE * SCALE) / 100); // qty×1e4 · price×1e4 → cents

/**
 * Exact line gross in cents: qty × unit price on integers (1/10 000 units, BigInt so large
 * amounts never lose precision), rounded half away from zero once. The unit price is NOT rounded
 * to cents first: 1 000 × 0,0125 € = 12,50 € (not 1 000 × 0,01 €).
 */
function grossCents(quantity: number, unitPrice: number) {
  const q = Math.round((Number(quantity) || 0) * SCALE);
  const p = Math.round((Number(unitPrice) || 0) * SCALE);
  const prod = BigInt(q) * BigInt(p);
  const neg = prod < BigInt(0);
  const abs = neg ? -prod : prod;
  let cents = abs / BIG_SCALE_TO_CENTS;
  if ((abs % BIG_SCALE_TO_CENTS) * BigInt(2) >= BIG_SCALE_TO_CENTS) cents += BigInt(1);
  const n = Number(cents);
  return neg ? -n : n;
}

export function lineAmounts(l: CalcLine) {
  const gross = grossCents(l.quantity, l.unitPrice);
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

// es-ES (CLDR) skips the thousands separator on 4-digit numbers ("3333,31 €" next to "12.500,00 €"):
// invoices always group so amounts line up and read the same in every column.
type NumberFormatOpts = Omit<Intl.NumberFormatOptions, "useGrouping"> & { useGrouping?: boolean | "always" | "auto" | "min2" };
const nf = (o: NumberFormatOpts) => new Intl.NumberFormat("es-ES", { useGrouping: "always", ...o } as Intl.NumberFormatOptions);
const eur = nf({ style: "currency", currency: "EUR", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const eurUnit = nf({ style: "currency", currency: "EUR", minimumFractionDigits: 2, maximumFractionDigits: 4 });
export const money = (n: number | null | undefined, currency = "EUR") =>
  n === null || n === undefined
    ? "—"
    : currency === "EUR"
      ? eur.format(n)
      : nf({ style: "currency", currency, minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);

/** Unit prices keep up to 4 decimals (0,0125 €) so the document shows the price actually charged. */
export const unitMoney = (n: number | null | undefined, currency = "EUR") =>
  n === null || n === undefined
    ? "—"
    : currency === "EUR"
      ? eurUnit.format(n)
      : nf({ style: "currency", currency, minimumFractionDigits: 2, maximumFractionDigits: 4 }).format(n);

export const num = (n: number) => new Intl.NumberFormat("es-ES", { maximumFractionDigits: 4 }).format(n);

export const fmtDate = (d: string | Date | null | undefined) =>
  d ? new Intl.DateTimeFormat("es-ES", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Madrid" }).format(new Date(d)) : "—";

// Invoicing works on Spanish calendar days: server (UTC on Vercel) and browser must agree on "today".
const madridIso = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: "Europe/Madrid" });

/** yyyy-mm-dd of the Europe/Madrid calendar day containing `d` ("" when invalid). */
export const madridDay = (d: string | Date | number = Date.now()) => {
  const x = new Date(d);
  return Number.isNaN(x.getTime()) ? "" : madridIso.format(x);
};

/** Year of the Europe/Madrid calendar day containing `d` (invoice numbering series year). */
export const madridYear = (d: Date = new Date()) => Number(madridDay(d).slice(0, 4));

/** yyyy-mm-dd for <input type="date"> (Europe/Madrid calendar day, same day fmtDate shows). */
export const dateInput = (d: string | Date | null | undefined) => (d ? madridDay(d) : "");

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

/** Status shown in the UI: adds the computed "Vencida" / "Caducado" states. */
export function displayStatus(d: { kind: string; status: string; dueDate?: string | Date | null; validUntil?: string | Date | null; total?: number }) {
  // Negative (rectifying) invoices are never "overdue": there is nothing to collect.
  const collectable = d.total === undefined || d.total > 0;
  // Compare Europe/Madrid calendar days so server and browser always agree (no hydration mismatch).
  const today = madridDay();
  const before = (x: string | Date) => {
    const day = madridDay(x);
    return !!day && day < today;
  };
  if (d.kind === "INVOICE" && d.status === "ISSUED" && collectable && d.dueDate && before(d.dueDate)) return "OVERDUE";
  if (d.kind === "QUOTE" && d.status === "SENT" && d.validUntil && before(d.validUntil)) return "EXPIRED";
  return d.status;
}

export const docLabel = (d: { kind: string; type?: string | null }) =>
  d.kind === "QUOTE" ? "Presupuesto" : d.type === "RECTIFYING" ? "Factura rectificativa" : "Factura";

export const docNumber = (d: { fullNumber?: string | null }) => d.fullNumber || "Borrador";

export const formatFullNumber = (series: string, year: number, number: number) => `${series}${year}-${String(number).padStart(4, "0")}`;
