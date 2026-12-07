import "server-only";

import type Stripe from "stripe";
import { PLAN, PRICE_LOOKUP_KEY, PRICE_TIERS } from "../plans";

let cached: string | null = null;

/**
 * Id of the Stripe price for a NotiCRM seat with volume discounts (PRICE_TIERS).
 *
 * STRIPE_PRICE_ID wins when set (it must be a tiered "volume" price). Otherwise the price is found
 * by its lookup key and, the first time, created together with its product, so a fresh Stripe
 * account needs no manual setup. Changing the tiers means a new lookup key (…_v2).
 */
export async function ensureSeatPrice(stripe: Stripe): Promise<string> {
  const fromEnv = process.env.STRIPE_PRICE_ID?.trim();
  if (fromEnv) return fromEnv;
  if (cached) return cached;

  const existing = await stripe.prices.list({ lookup_keys: [PRICE_LOOKUP_KEY], active: true, limit: 1 });
  if (existing.data[0]) return (cached = existing.data[0].id);

  const price = await stripe.prices.create({
    currency: PLAN.currency,
    recurring: { interval: PLAN.interval },
    product_data: { name: PLAN.name },
    billing_scheme: "tiered",
    tiers_mode: "volume",
    tiers: PRICE_TIERS.map((t) => ({ up_to: t.upTo ?? "inf", unit_amount: t.price * 100 })),
    tax_behavior: "exclusive",
    lookup_key: PRICE_LOOKUP_KEY,
    // If two checkouts race to create it, the later one takes over the key.
    transfer_lookup_key: true,
  });
  return (cached = price.id);
}
