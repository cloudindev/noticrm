/**
 * NotiCRM has a single plan: everything included, billed per seat (workspace member), with
 * volume discounts by team size (PRICE_TIERS).
 * Pure module: safe to import from server and client components.
 */

export const TRIAL_DAYS = 14;

export const PLAN = {
  name: "NotiCRM",
  price: 49,
  /** Stripe amount in cents. */
  unitAmount: 4900,
  currency: "eur",
  interval: "month",
  perSeat: true,
  features: [
    "CRM completo: empresas, personas y oportunidades",
    "Pipeline de ventas con vista kanban",
    "Tareas, notas e historial de actividad",
    "Emails enviados y registrados en cada ficha",
    "IA integrada con Claude, ChatGPT o Gemini",
    "Facturación España: facturas y presupuestos",
    "Informes y paneles de ventas",
    "Importación y exportación CSV",
    "Roles y permisos por miembro",
    "Todos los módulos del marketplace",
    "Registros y miembros ilimitados",
  ],
} as const;

/**
 * Volume pricing: every seat costs the price of the tier the whole workspace falls in
 * (Stripe "volume" tiers). `upTo: null` is the open-ended last tier.
 */
export const PRICE_TIERS = [
  { upTo: 2, price: 49 },
  { upTo: 5, price: 41 },
  { upTo: 10, price: 39 },
  { upTo: null, price: 35 },
] as const;

/** Stripe lookup key of the volume-tiered seat price (created on demand by the checkout). */
export const PRICE_LOOKUP_KEY = "noticrm_seat_volume_v1";

export type PriceTier = (typeof PRICE_TIERS)[number];

/** Tier a workspace with `seats` members falls in. */
export function tierFor(seats: number): PriceTier {
  const n = Math.max(1, Math.floor(seats));
  return PRICE_TIERS.find((t) => t.upTo === null || n <= t.upTo) ?? PRICE_TIERS[PRICE_TIERS.length - 1];
}

/** Monthly price per seat (EUR, before VAT) for a workspace with `seats` members. */
export const seatPrice = (seats: number) => tierFor(seats).price;

/** Monthly total (EUR, before VAT). */
export const monthlyTotal = (seats: number) => Math.max(1, Math.floor(seats)) * seatPrice(seats);

/** "1–2 usuarios", "3–5 usuarios", "Más de 10 usuarios". */
export function tierLabel(index: number): string {
  const t = PRICE_TIERS[index];
  const from = index === 0 ? 1 : (PRICE_TIERS[index - 1].upTo ?? 0) + 1;
  return t.upTo === null ? `Más de ${from - 1} usuarios` : `${from}–${t.upTo} usuarios`;
}

/** Discount of a tier against the base price, as a whole percentage (0 for the first tier). */
export const tierDiscount = (index: number) => Math.round((1 - PRICE_TIERS[index].price / PLAN.price) * 100);

/** Lowest per-seat price ("desde 35 €"). */
export const MIN_SEAT_PRICE = PRICE_TIERS[PRICE_TIERS.length - 1].price;

const DAY = 24 * 60 * 60 * 1000;

/** Stripe statuses that keep the workspace fully writable. */
const PAID_STATUSES = new Set(["active", "trialing"]);

export type BillingStatus = "trialing" | "active" | "past_due" | "expired";

export type BillingTenant = {
  createdAt: Date | string;
  trialEndsAt?: Date | string | null;
  subscriptionStatus?: string | null;
  stripeSubscriptionId?: string | null;
  stripeCurrentPeriodEnd?: Date | string | null;
  planTier?: string | null;
};

export type BillingState = {
  status: BillingStatus;
  /** True when the workspace has a Stripe subscription (active, trialing in Stripe or past due). */
  subscribed: boolean;
  trialEndsAt: Date;
  /** Whole days left in the free trial (0 once it has ended). */
  trialDaysLeft: number;
  /** Next renewal (or end of the Stripe trial) for subscribed workspaces. */
  renewsAt: Date | null;
  readOnly: boolean;
  seats: number;
  /** Per-seat price of the workspace's tier. */
  seatPrice: number;
  monthlyTotal: number;
};

const toDate = (d: Date | string) => (d instanceof Date ? d : new Date(d));

export function trialEndFor(tenant: Pick<BillingTenant, "createdAt" | "trialEndsAt">): Date {
  if (tenant.trialEndsAt) return toDate(tenant.trialEndsAt);
  return new Date(toDate(tenant.createdAt).getTime() + TRIAL_DAYS * DAY);
}

export function billingState(tenant: BillingTenant, opts: { seats?: number; now?: Date } = {}): BillingState {
  const now = opts.now ?? new Date();
  const seats = Math.max(1, opts.seats ?? 1);
  const trialEndsAt = trialEndFor(tenant);
  const trialDaysLeft = Math.max(0, Math.ceil((trialEndsAt.getTime() - now.getTime()) / DAY));
  const renewsAt = tenant.stripeCurrentPeriodEnd ? toDate(tenant.stripeCurrentPeriodEnd) : null;

  const s = tenant.subscriptionStatus ?? null;
  // Rows paid before subscriptionStatus existed: a subscription id + a paid tier means active.
  const legacyPaid = !s && !!tenant.stripeSubscriptionId && !!tenant.planTier && tenant.planTier !== "TRIAL";

  let status: BillingStatus;
  if ((s && PAID_STATUSES.has(s)) || legacyPaid) status = "active";
  else if (s === "past_due") status = "past_due";
  else status = now < trialEndsAt ? "trialing" : "expired";

  const subscribed = status === "active" || status === "past_due";
  return {
    status,
    subscribed,
    trialEndsAt,
    trialDaysLeft: status === "trialing" ? trialDaysLeft : 0,
    renewsAt: subscribed ? renewsAt : null,
    readOnly: status === "expired",
    seats,
    seatPrice: seatPrice(seats),
    monthlyTotal: monthlyTotal(seats),
  };
}

export const TRIAL_EXPIRED_MESSAGE = "Tu periodo de prueba ha terminado. Activa la suscripción para seguir editando.";

export const STATUS_LABEL: Record<BillingStatus, string> = {
  trialing: "Prueba gratuita",
  active: "Activa",
  past_due: "Pago pendiente",
  expired: "Prueba finalizada",
};

export const formatEuros = (n: number) =>
  n.toLocaleString("es-ES", { style: "currency", currency: "EUR", minimumFractionDigits: 0, maximumFractionDigits: 0 });
