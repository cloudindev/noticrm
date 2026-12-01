"use server";

import { headers } from "next/headers";
import type Stripe from "stripe";
import { prisma } from "@/lib/prisma";
import { getStripe } from "@/lib/stripe";
import { actionError, requireActionContext } from "@/lib/tenant";
import { billingState, PLAN } from "./plans";

const NOT_CONFIGURED = "Los pagos no están configurados en este entorno.";
/** Stripe rejects a subscription trial_end less than 48 hours in the future. */
const MIN_TRIAL_END_MS = 48 * 60 * 60 * 1000 + 5 * 60 * 1000;

/** Browser-safe key for Stripe.js (Embedded Checkout). Null when missing or malformed → hosted Checkout. */
function stripePublishableKey() {
  const key = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY?.trim();
  return key && /^pk_(live|test)_[A-Za-z0-9]+$/.test(key) ? key : null;
}

async function originUrl() {
  const h = await headers();
  const raw = h.get("origin") || h.get("referer") || process.env.NEXT_PUBLIC_APP_URL || "https://noticrm.com";
  try {
    return new URL(raw).origin;
  } catch {
    return "https://noticrm.com";
  }
}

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

    let customerId = ctx.tenant.stripeCustomerId;
    if (!customerId) {
      const customer = await stripe.customers.create({
        email: ctx.userEmail || undefined,
        name: ctx.tenant.name,
        metadata: { tenantId: ctx.tenant.id },
      });
      customerId = customer.id;
      await prisma.tenant.update({ where: { id: ctx.tenant.id }, data: { stripeCustomerId: customerId } });
    }

    const priceId = process.env.STRIPE_PRICE_ID;
    const lineItem: NonNullable<Stripe.Checkout.SessionCreateParams["line_items"]>[number] = priceId
      ? { price: priceId, quantity: seats }
      : {
          quantity: seats,
          price_data: {
            currency: PLAN.currency,
            unit_amount: PLAN.unitAmount,
            recurring: { interval: PLAN.interval },
            product_data: { name: PLAN.name },
            tax_behavior: "exclusive",
          },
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
    // the hosted Stripe page as before, so nothing breaks while the key is missing.
    const publishableKey = stripePublishableKey();
    if (publishableKey) {
      const session = await stripe.checkout.sessions.create({
        ...params,
        // The client pins API 2025-01-27.acacia, where the value is "embedded" (the v22 SDK types only
        // know the renamed "embedded_page" of newer API versions).
        ui_mode: "embedded" as unknown as Stripe.Checkout.SessionCreateParams["ui_mode"],
        // Only redirect-based payment methods (3DS, bank apps) leave the modal; they come back here.
        redirect_on_completion: "if_required",
        return_url: `${billingPath}?success=true&session_id={CHECKOUT_SESSION_ID}`,
      });
      if (!session.client_secret) return { error: "Stripe no devolvió la sesión de pago" };
      return { success: true as const, mode: "embedded" as const, clientSecret: session.client_secret, publishableKey };
    }

    const session = await stripe.checkout.sessions.create({
      ...params,
      success_url: `${billingPath}?success=true`,
      cancel_url: `${billingPath}?canceled=true`,
    });
    if (!session.url) return { error: "Stripe no devolvió una URL de pago" };
    return { success: true as const, mode: "redirect" as const, url: session.url };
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
