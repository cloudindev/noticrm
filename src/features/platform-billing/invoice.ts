/**
 * NotiCRM's own invoices: Cloudin Hosting S.L. invoices each workspace for what Stripe collects
 * (plan seats and storage packs). Stripe only charges; numbers and legal content are ours.
 * Pure module (no I/O): builds the invoice from a Stripe invoice payload.
 */

export const ISSUER = {
  name: "Cloudin Hosting S.L.",
  taxId: "B56282924",
  address: ["C/ La Lila 5, 1º", "33002 Oviedo", "Principado de Asturias, España"],
} as const;

export const INVOICE_PREFIX = "NOTI-";
export const FIRST_INVOICE_NUMBER = 10101;
export const SPAIN_VAT_RATE = 21;

const EU = new Set(["AT", "BE", "BG", "CY", "CZ", "DE", "DK", "EE", "ES", "FI", "FR", "GR", "HR", "HU", "IE", "IT", "LT", "LU", "LV", "MT", "NL", "PL", "PT", "RO", "SE", "SI", "SK"]);

export const NOTE_REVERSE_CHARGE = "Operación con inversión del sujeto pasivo (art. 196 de la Directiva 2006/112/CE): no sujeta al IVA español (art. 69.Uno.1º de la Ley 37/1992).";
export const NOTE_NOT_SUBJECT = "Operación no sujeta al IVA español por aplicación de las reglas de localización (art. 69.Uno.1º de la Ley 37/1992).";

export type InvoiceLine = { description: string; quantity: number; unitCents: number; amountCents: number };

export type BuiltInvoice = {
  kind: "plan" | "storage";
  operationDate: Date;
  periodStart: Date | null;
  periodEnd: Date | null;
  customerName: string;
  customerTaxId: string | null;
  customerAddress: string | null;
  customerEmail: string | null;
  customerCountry: string | null;
  lines: InvoiceLine[];
  subtotalCents: number;
  discountCents: number;
  taxBaseCents: number;
  vatRate: number;
  vatCents: number;
  totalCents: number;
  currency: string;
  taxNote: string | null;
};

/** The subset of a Stripe invoice we read (fields differ slightly across API versions). */
export type StripeInvoiceLike = {
  id: string;
  currency?: string | null;
  subtotal?: number | null;
  total?: number | null;
  tax?: number | null;
  total_excluding_tax?: number | null;
  total_taxes?: { amount: number }[] | null;
  total_tax_amounts?: { amount: number; tax_rate?: string | { percentage?: number } | null }[] | null;
  total_discount_amounts?: { amount: number }[] | null;
  created?: number | null;
  period_start?: number | null;
  period_end?: number | null;
  status_transitions?: { paid_at?: number | null } | null;
  customer_name?: string | null;
  customer_email?: string | null;
  customer_address?: { line1?: string | null; line2?: string | null; postal_code?: string | null; city?: string | null; state?: string | null; country?: string | null } | null;
  customer_tax_ids?: { type?: string; value?: string | null }[] | null;
  lines?: {
    data: {
      amount: number;
      quantity?: number | null;
      description?: string | null;
      proration?: boolean | null;
      parent?: { subscription_item_details?: { proration?: boolean | null } | null } | null;
      period?: { start?: number | null; end?: number | null } | null;
      price?: { lookup_key?: string | null } | null;
      pricing?: { price_details?: { price?: string | { lookup_key?: string | null } | null } | null } | null;
    }[];
  } | null;
};

const sum = (xs: { amount: number }[] | null | undefined) => (xs ?? []).reduce((n, x) => n + (x.amount || 0), 0);
const date = (s: number | null | undefined) => (s ? new Date(s * 1000) : null);

const fmtDay = (d: Date) => d.toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Madrid" }).replace(".", "");
const period = (start: Date | null, end: Date | null) => (start && end ? `${fmtDay(start)} – ${fmtDay(end)}` : "");

function countryName(code: string) {
  try {
    return new Intl.DisplayNames(["es"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}

function addressOf(a: StripeInvoiceLike["customer_address"]): string | null {
  if (!a) return null;
  const parts = [
    [a.line1, a.line2].filter(Boolean).join(", "),
    [a.postal_code, a.city].filter(Boolean).join(" "),
    [a.state, a.country ? countryName(a.country) : null].filter(Boolean).join(", "),
  ].filter(Boolean);
  return parts.length ? parts.join("\n") : null;
}

const lookupKeyOf = (l: NonNullable<StripeInvoiceLike["lines"]>["data"][number]) => {
  const p = l.pricing?.price_details?.price;
  return l.price?.lookup_key ?? (typeof p === "object" && p ? p.lookup_key : null) ?? null;
};

/** Builds our invoice from a paid Stripe invoice. Null when there's nothing to invoice (0 € trial invoices). */
export function buildPlatformInvoice(inv: StripeInvoiceLike): BuiltInvoice | null {
  const totalCents = inv.total ?? 0;
  if (totalCents <= 0) return null;

  let kind: BuiltInvoice["kind"] = "plan";
  const lines: InvoiceLine[] = (inv.lines?.data ?? []).map((l) => {
    const key = lookupKeyOf(l) ?? "";
    const storageGb = /^noticrm_storage_(\d+)gb_/.exec(key)?.[1];
    if (storageGb) kind = "storage";
    const proration = Boolean(l.proration ?? l.parent?.subscription_item_details?.proration);
    const qty = Math.max(1, l.quantity ?? 1);
    const when = period(date(l.period?.start), date(l.period?.end));
    const what = storageGb ? `Espacio de documentos +${storageGb} GB` : `NotiCRM · ${qty} ${qty === 1 ? "usuario" : "usuarios"}`;
    if (proration) {
      const description = `${l.amount < 0 ? "Ajuste por tiempo no usado" : "Ajuste por tiempo restante"}: ${what}${when ? ` (${when})` : ""}`;
      return { description, quantity: 1, unitCents: l.amount, amountCents: l.amount };
    }
    const unit = l.amount % qty === 0 ? l.amount / qty : null;
    return unit === null
      ? { description: `${what}${when ? ` (${when})` : ""}`, quantity: 1, unitCents: l.amount, amountCents: l.amount }
      : { description: `${storageGb ? what : "NotiCRM · plan por usuario"}${when ? ` (${when})` : ""}`, quantity: qty, unitCents: unit, amountCents: l.amount };
  });

  const subtotalCents = inv.subtotal ?? lines.reduce((n, l) => n + l.amountCents, 0);
  const discountCents = sum(inv.total_discount_amounts);
  const vatCents = inv.tax ?? (inv.total_taxes ? sum(inv.total_taxes) : sum(inv.total_tax_amounts));
  const taxBaseCents = inv.total_excluding_tax ?? subtotalCents - discountCents;
  const rateObj = inv.total_tax_amounts?.[0]?.tax_rate;
  const vatRate = vatCents > 0 ? (typeof rateObj === "object" && rateObj?.percentage ? rateObj.percentage : Math.round((vatCents / Math.max(1, taxBaseCents)) * 100)) : 0;

  const country = inv.customer_address?.country?.toUpperCase() ?? null;
  const taxNote = vatCents > 0 || !country || country === "ES" ? null : EU.has(country) ? NOTE_REVERSE_CHARGE : NOTE_NOT_SUBJECT;

  return {
    kind,
    operationDate: date(inv.status_transitions?.paid_at) ?? date(inv.created) ?? new Date(),
    periodStart: date(inv.lines?.data.find((l) => !(l.proration ?? l.parent?.subscription_item_details?.proration))?.period?.start) ?? date(inv.period_start),
    periodEnd: date(inv.lines?.data.find((l) => !(l.proration ?? l.parent?.subscription_item_details?.proration))?.period?.end) ?? date(inv.period_end),
    customerName: inv.customer_name?.trim() || inv.customer_email || "Cliente",
    customerTaxId: inv.customer_tax_ids?.find((t) => t.value)?.value ?? null,
    customerAddress: addressOf(inv.customer_address),
    customerEmail: inv.customer_email ?? null,
    customerCountry: country,
    lines,
    subtotalCents,
    discountCents,
    taxBaseCents,
    vatRate,
    vatCents,
    totalCents,
    currency: (inv.currency ?? "eur").toLowerCase(),
    taxNote,
  };
}

export const fullInvoiceNumber = (n: number) => `${INVOICE_PREFIX}${n}`;

export const formatCents = (cents: number, currency = "eur") =>
  (cents / 100).toLocaleString("es-ES", { style: "currency", currency: currency.toUpperCase(), minimumFractionDigits: 2 });

export const KIND_LABEL: Record<string, string> = { plan: "Suscripción NotiCRM", storage: "Espacio de documentos" };
