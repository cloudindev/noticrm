import type { PlanTier } from "@prisma/client";
import { PLAN_LIMITS } from "@/lib/limits";

/** Paid plans sold through Stripe. Product IDs live in the Stripe dashboard. */
export const PAID_PLANS: {
  tier: Exclude<PlanTier, "TRIAL">;
  name: string;
  productId: string;
  price: number;
  tagline: string;
  popular?: boolean;
}[] = [
  { tier: "SOLO", name: "Solo", productId: "prod_UJPwD4rYyYsCaW", price: 19, tagline: "Para profesionales independientes" },
  { tier: "TEAM", name: "Team", productId: "prod_UJPxwLOTTAv6sO", price: 29, tagline: "Para equipos comerciales pequeños" },
  { tier: "PRO", name: "Pro", productId: "prod_UJPyHli8umFJxW", price: 49, tagline: "Para equipos en crecimiento", popular: true },
  { tier: "UNLIMITED", name: "Corporate", productId: "prod_UJPzL4zPBJOC1r", price: 69, tagline: "Sin límites de usuarios ni registros" },
];

export const PLAN_NAMES: Record<PlanTier, string> = {
  TRIAL: "Prueba",
  SOLO: "Solo",
  TEAM: "Team",
  PRO: "Pro",
  UNLIMITED: "Corporate",
};

export function tierForProduct(productId: string): PlanTier {
  return PAID_PLANS.find((p) => p.productId === productId)?.tier ?? "TRIAL";
}

/** Limits equal to the Corporate (UNLIMITED) plan's sentinel values are shown as "Ilimitado". */
export const isUnlimited = (kind: "members" | "records", n: number) => n >= PLAN_LIMITS.UNLIMITED[kind];
