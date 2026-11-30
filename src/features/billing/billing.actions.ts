"use server";

import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { getStripe } from "@/lib/stripe";
import { actionError, requireActionContext } from "@/lib/tenant";
import { PAID_PLANS } from "./plans";

const NOT_CONFIGURED = "Los pagos no están configurados en este entorno.";

async function originUrl() {
  const h = await headers();
  const raw = h.get("origin") || h.get("referer") || process.env.NEXT_PUBLIC_APP_URL || "https://noticrm.com";
  try {
    return new URL(raw).origin;
  } catch {
    return "https://noticrm.com";
  }
}

export async function createCheckoutSessionAction(tenantSlug: string, productId: string, isAnnual = false) {
  try {
    const ctx = await requireActionContext(tenantSlug, { adminOnly: true });
    const stripe = getStripe();
    if (!stripe) return { error: NOT_CONFIGURED };

    const plan = PAID_PLANS.find((p) => p.productId === productId);
    if (!plan) return { error: "Plan no válido" };
    if (ctx.tenant.planTier === plan.tier) return { error: "Ya estás en este plan" };

    const prices = await stripe.prices.list({ product: productId, active: true, limit: 10 });
    if (prices.data.length === 0) return { error: "Este plan no tiene un precio activo en Stripe." };
    const price = prices.data.find((p) => p.recurring?.interval === (isAnnual ? "year" : "month")) || prices.data[0];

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

    const domain = await originUrl();
    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      mode: "subscription",
      line_items: [{ price: price.id, quantity: 1 }],
      metadata: { tenantId: ctx.tenant.id },
      subscription_data: { metadata: { tenantId: ctx.tenant.id } },
      success_url: `${domain}/${ctx.tenant.slug}/settings/billing?success=true`,
      cancel_url: `${domain}/${ctx.tenant.slug}/settings/plans?canceled=true`,
    });
    if (!session.url) return { error: "Stripe no devolvió una URL de pago" };
    return { success: true as const, url: session.url };
  } catch (err) {
    return actionError(err, "No se pudo iniciar el pago");
  }
}

export async function createCustomerPortalSessionAction(tenantSlug: string) {
  try {
    const ctx = await requireActionContext(tenantSlug, { adminOnly: true });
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
