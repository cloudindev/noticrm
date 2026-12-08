import "server-only";

import { headers } from "next/headers";
import type Stripe from "stripe";
import { prisma } from "@/lib/prisma";

/** Browser-safe key for Stripe.js (Embedded Checkout). Null when missing or malformed → hosted Checkout. */
export function stripePublishableKey() {
  const key = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY?.trim();
  return key && /^pk_(live|test)_[A-Za-z0-9]+$/.test(key) ? key : null;
}

export async function originUrl() {
  const h = await headers();
  const raw = h.get("origin") || h.get("referer") || process.env.NEXT_PUBLIC_APP_URL || "https://noticrm.com";
  try {
    return new URL(raw).origin;
  } catch {
    return "https://noticrm.com";
  }
}

/** The workspace's Stripe customer, created (and saved) the first time it's needed. */
export async function ensureStripeCustomer(
  stripe: Stripe,
  tenant: { id: string; name: string; stripeCustomerId: string | null },
  email: string | null | undefined
) {
  if (tenant.stripeCustomerId) return tenant.stripeCustomerId;
  const customer = await stripe.customers.create({ email: email || undefined, name: tenant.name, metadata: { tenantId: tenant.id } });
  await prisma.tenant.update({ where: { id: tenant.id }, data: { stripeCustomerId: customer.id } });
  return customer.id;
}

export type CheckoutStart =
  | { success: true; mode: "embedded"; clientSecret: string; publishableKey: string }
  | { success: true; mode: "redirect"; url: string }
  | { error: string };

/** Creates the Checkout session embedded (modal) when the publishable key is set, hosted otherwise. */
export async function startCheckout(stripe: Stripe, params: Stripe.Checkout.SessionCreateParams, returnPath: string): Promise<CheckoutStart> {
  const publishableKey = stripePublishableKey();
  if (publishableKey) {
    const session = await stripe.checkout.sessions.create({
      ...params,
      // The client pins API 2025-01-27.acacia, where the value is "embedded" (the v22 SDK types only
      // know the renamed "embedded_page" of newer API versions).
      ui_mode: "embedded" as unknown as Stripe.Checkout.SessionCreateParams["ui_mode"],
      // Only redirect-based payment methods (3DS, bank apps) leave the modal; they come back here.
      redirect_on_completion: "if_required",
      return_url: `${returnPath}?success=true&session_id={CHECKOUT_SESSION_ID}`,
    });
    if (!session.client_secret) return { error: "Stripe no devolvió la sesión de pago" };
    return { success: true, mode: "embedded", clientSecret: session.client_secret, publishableKey };
  }
  const session = await stripe.checkout.sessions.create({ ...params, success_url: `${returnPath}?success=true`, cancel_url: `${returnPath}?canceled=true` });
  if (!session.url) return { error: "Stripe no devolvió una URL de pago" };
  return { success: true, mode: "redirect", url: session.url };
}
