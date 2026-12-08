"use server";

import type Stripe from "stripe";
import { prisma } from "@/lib/prisma";
import { getStripe } from "@/lib/stripe";
import { actionError, requireActionContext } from "@/lib/tenant";
import { billingState } from "./plans";
import { ensureSeatPrice } from "./server/seat-price";
import { ensureStripeCustomer, originUrl, startCheckout } from "./server/checkout";
import { ensureSpanishVatRate } from "@/features/platform-billing/server";

const NOT_CONFIGURED = "Los pagos no están configurados en este entorno.";
/** Stripe rejects a subscription trial_end less than 48 hours in the future. */
const MIN_TRIAL_END_MS = 48 * 60 * 60 * 1000 + 5 * 60 * 1000;

/** Starts a Stripe Checkout for the single NotiCRM plan, one seat per workspace member. */
export async function createCheckoutSessionAction(tenantSlug: string) {
  try {
    // allowExpired: an expired workspace must still be able to pay.
    const ctx = await requireActionContext(tenantSlug, { adminOnly: true, allowExpired: true });
    const stripe = getStripe();
    if (!stripe) return { error: NOT_CONFIGURED };

    const seats = Math.max(1, await prisma.membership.count({ where: { tenantId: ctx.tenant.id } }));
    const state = billingState(ctx.tenant, { seats });
    if (state.subscribed && ctx.tenant.stripeSubscriptionId) {
      return { error: "Este espacio ya tiene una suscripción activa. Gestiónala desde el portal de Stripe." };
    }

    const customerId = await ensureStripeCustomer(stripe, ctx.tenant, ctx.userEmail);

    // Volume-tiered price (49/41/39/35 € per seat): Checkout's inline price_data can't express
    // tiers, so the price lives in Stripe and is created the first time it's needed.
    const lineItem: NonNullable<Stripe.Checkout.SessionCreateParams["line_items"]>[number] = {
      price: await ensureSeatPrice(stripe),
      quantity: seats,
      // 21 % IVA on top for Spanish billing addresses (see ensureSpanishVatRate).
      dynamic_tax_rates: [await ensureSpanishVatRate(stripe)],
    };

    // Paying during the free trial keeps the remaining free days (Stripe needs trial_end ≥ 48h ahead).
    const trialEndMs = state.trialEndsAt.getTime();
    const keepTrial = state.status === "trialing" && trialEndMs - Date.now() >= MIN_TRIAL_END_MS;

    const domain = await originUrl();
    const billingPath = `${domain}/${ctx.tenant.slug}/settings/billing`;
    const params: Stripe.Checkout.SessionCreateParams = {
      customer: customerId,
      customer_update: { name: "auto", address: "auto" },
      mode: "subscription",
      line_items: [lineItem],
      metadata: { tenantId: ctx.tenant.id },
      subscription_data: {
        metadata: { tenantId: ctx.tenant.id },
        ...(keepTrial && { trial_end: Math.floor(trialEndMs / 1000) }),
      },
      allow_promotion_codes: true,
      tax_id_collection: { enabled: true },
      billing_address_collection: "required",
    };

    // Embedded Checkout (a modal inside NotiCRM) when the publishable key is configured; otherwise
    // the hosted Stripe page, so nothing breaks while the key is missing.
    return await startCheckout(stripe, params, billingPath);
  } catch (err) {
    return actionError(err, "No se pudo iniciar el pago");
  }
}

export async function createCustomerPortalSessionAction(tenantSlug: string) {
  try {
    const ctx = await requireActionContext(tenantSlug, { adminOnly: true, allowExpired: true });
    const stripe = getStripe();
    if (!stripe) return { error: NOT_CONFIGURED };
    if (!ctx.tenant.stripeCustomerId) return { error: "Este espacio aún no tiene una suscripción en Stripe." };

    const domain = await originUrl();
    const portal = await stripe.billingPortal.sessions.create({
      customer: ctx.tenant.stripeCustomerId,
      return_url: `${domain}/${ctx.tenant.slug}/settings/billing`,
    });
    return { success: true as const, url: portal.url };
  } catch (err) {
    return actionError(err, "No se pudo abrir el portal de cliente");
  }
}

/** Polled after an embedded payment until the Stripe webhook has written the subscription. */
export async function getSubscriptionStatusAction(tenantSlug: string) {
  try {
    const ctx = await requireActionContext(tenantSlug, { allowExpired: true });
    const state = billingState(ctx.tenant);
    return { success: true as const, active: state.subscribed || Boolean(ctx.tenant.stripeSubscriptionId) };
  } catch (err) {
    return actionError(err, "No se pudo comprobar la suscripción");
  }
}
