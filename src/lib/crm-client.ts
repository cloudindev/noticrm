// Client-safe CRM helpers (no Prisma / server-only imports).
import { format } from "date-fns";
import { es } from "date-fns/locale";

export type EntityType = "COMPANY" | "PERSON" | "LEAD";

export const isEntityTypeClient = (t: unknown): t is EntityType => t === "COMPANY" || t === "PERSON" || t === "LEAD";

export const ENTITY_LABEL: Record<EntityType, string> = {
  COMPANY: "Empresa",
  PERSON: "Persona",
  LEAD: "Oportunidad",
};

export const entityPath = (tenantSlug: string, type: EntityType, id: string) =>
  type === "COMPANY"
    ? `/${tenantSlug}/companies/${id}`
    : type === "PERSON"
      ? `/${tenantSlug}/people/${id}`
      : `/${tenantSlug}/leads/${id}`;

export const formatMoney = (value: number | null | undefined, currency = "EUR") =>
  value === null || value === undefined
    ? "—"
    : new Intl.NumberFormat("es-ES", { style: "currency", currency, maximumFractionDigits: 0 }).format(value);

/**
 * Compact money ("51 mil €", "1,2 M€"). Built by hand: Intl's compact notation differs between
 * Node's and the browser's ICU data ("51,0 mil €" vs "51 mil €"), which breaks hydration.
 */
export function compactMoney(value: number, currency = "EUR") {
  const symbol = currency === "EUR" ? "€" : currency;
  const round1 = (n: number) => (Math.sign(n) * Math.round(Math.abs(n) * 10)) / 10;
  const fmt = (n: number) => new Intl.NumberFormat("es-ES", { minimumFractionDigits: 0, maximumFractionDigits: 1 }).format(round1(n));
  // Pick the unit after rounding, so 999.950 € reads "1 M€" rather than "1000 mil €".
  if (Math.abs(round1(value / 1_000)) >= 1_000) return `${fmt(value / 1_000_000)} M${symbol}`;
  if (Math.abs(round1(value)) >= 1_000) return `${fmt(value / 1_000)} mil ${symbol}`;
  return `${fmt(value)} ${symbol}`;
}

/**
 * Parses a money amount typed or imported in Spanish or US format ("1.234,56 €", "1,234.56",
 * "2.000", "12.5"). Returns null when the text holds no valid number (e.g. "a consultar").
 * When both separators appear the last one is the decimal; a lone separator followed by exactly
 * three digits (and a non-zero integer part) is a thousands separator.
 */
export function parseAmount(raw: string): number | null {
  let s = raw.replace(/[^\d,.-]/g, "");
  if (!/\d/.test(s)) return null;
  const negative = s.startsWith("-");
  s = s.replace(/-/g, "");
  const lastComma = s.lastIndexOf(",");
  const lastDot = s.lastIndexOf(".");
  if (lastComma >= 0 && lastDot >= 0) {
    const [dec, thousands] = lastComma > lastDot ? [",", "."] : [".", ","];
    s = s.split(thousands).join("");
    if (s.split(dec).length > 2) return null;
    s = s.replace(dec, ".");
  } else if (lastComma >= 0 || lastDot >= 0) {
    const parts = s.split(lastComma >= 0 ? "," : ".");
    const groups = parts.slice(1).every((p) => p.length === 3) && parts[0] !== "" && parts[0] !== "0";
    if (parts.length > 2) {
      if (!groups) return null;
      s = parts.join("");
    } else s = groups ? parts.join("") : parts.join(".");
  }
  const n = Number(s);
  if (!Number.isFinite(n)) return null;
  return negative ? -n : n;
}

/**
 * Formats a calendar date (deal close date, task due date…) by its UTC day, so it reads the same
 * on the server and in every browser timezone ("2026-03-01T00:00Z" is 1 mar, not 28 feb in America).
 */
export function formatDay(value: string | Date, pattern = "d MMM yyyy") {
  const d = new Date(value);
  return format(new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()), pattern, { locale: es });
}
