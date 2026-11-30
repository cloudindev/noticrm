// Client-safe CRM helpers (no Prisma / server-only imports).
export type EntityType = "COMPANY" | "PERSON" | "LEAD";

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
  const abs = Math.abs(value);
  const fmt = (n: number) =>
    new Intl.NumberFormat("es-ES", { minimumFractionDigits: 0, maximumFractionDigits: 1 }).format(Math.round(n * 10) / 10);
  if (abs >= 1_000_000) return `${fmt(value / 1_000_000)} M${symbol}`;
  if (abs >= 1_000) return `${fmt(value / 1_000)} mil ${symbol}`;
  return `${fmt(value)} ${symbol}`;
}
