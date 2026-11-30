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

export const compactMoney = (value: number, currency = "EUR") =>
  new Intl.NumberFormat("es-ES", { style: "currency", currency, notation: "compact", maximumFractionDigits: 1 }).format(value);
