import "server-only";

import Stripe from "stripe";

/** True when the Stripe secret key is present. Pages use it to disable checkout instead of crashing. */
export const isStripeConfigured = () => Boolean(process.env.STRIPE_SECRET_KEY);

type StripeApiVersion = NonNullable<ConstructorParameters<typeof Stripe>[1]>["apiVersion"];

let client: Stripe | null = null;

/**
 * Lazily creates the Stripe client. Never throws at import time; returns null when
 * STRIPE_SECRET_KEY is missing so callers can show "Pagos no configurados".
 */
export function getStripe(): Stripe | null {
  const apiKey = process.env.STRIPE_SECRET_KEY;
  if (!apiKey) return null;
  if (!client) {
    client = new Stripe(apiKey, {
      // Pinned: the webhook reads subscription.current_period_end, which newer API versions moved to items.
      apiVersion: "2025-01-27.acacia" as unknown as StripeApiVersion,
      appInfo: { name: "NotiCRM", url: "https://noticrm.com" },
    });
  }
  return client;
}
