import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { prisma } from "@/lib/prisma";
import { getStripe } from "@/lib/stripe";
import { tierForProduct } from "@/features/billing/plans";

type SubscriptionLike = Stripe.Subscription & { current_period_end?: number };

function subscriptionFields(sub: SubscriptionLike) {
  const item = sub.items.data[0];
  const price = item?.price;
  const productId = typeof price?.product === "string" ? price.product : price?.product?.id ?? "";
  // Older API versions expose current_period_end on the subscription, newer ones on the item.
  const periodEnd = sub.current_period_end ?? (item as unknown as { current_period_end?: number })?.current_period_end;
  return {
    stripeSubscriptionId: sub.id,
    stripePriceId: price?.id ?? null,
    stripeCurrentPeriodEnd: periodEnd ? new Date(periodEnd * 1000) : null,
    planTier: tierForProduct(productId),
  };
}

const customerIdOf = (c: string | Stripe.Customer | Stripe.DeletedCustomer | null) => (typeof c === "string" ? c : c?.id ?? null);

export async function POST(req: Request) {
  const stripe = getStripe();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!stripe || !secret) {
    return new NextResponse("Stripe no está configurado", { status: 503 });
  }

  const body = await req.text();
  const signature = req.headers.get("stripe-signature");
  if (!signature) return new NextResponse("Falta la firma de Stripe", { status: 400 });

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, signature, secret);
  } catch (error) {
    console.error("Webhook signature verification failed:", (error as Error).message);
    return new NextResponse("Firma de webhook no válida", { status: 400 });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        const tenantId = session.metadata?.tenantId;
        if (!session.subscription || !tenantId) break;
        const sub = (await stripe.subscriptions.retrieve(
          typeof session.subscription === "string" ? session.subscription : session.subscription.id
        )) as SubscriptionLike;
        await prisma.tenant.update({
          where: { id: tenantId },
          data: { ...subscriptionFields(sub), stripeCustomerId: customerIdOf(session.customer) },
        });
        break;
      }

      case "customer.subscription.updated": {
        const sub = event.data.object as SubscriptionLike;
        const customerId = customerIdOf(sub.customer);
        if (!customerId) break;
        const tenant = await prisma.tenant.findUnique({ where: { stripeCustomerId: customerId }, select: { id: true } });
        if (tenant) await prisma.tenant.update({ where: { id: tenant.id }, data: subscriptionFields(sub) });
        break;
      }

      case "customer.subscription.deleted": {
        const sub = event.data.object as SubscriptionLike;
        const customerId = customerIdOf(sub.customer);
        if (!customerId) break;
        const tenant = await prisma.tenant.findUnique({ where: { stripeCustomerId: customerId }, select: { id: true } });
        if (tenant) {
          // Product decision: when the subscription is cancelled the workspace and its data are deleted.
          console.warn(`Deleting tenant ${tenant.id} due to subscription cancellation.`);
          await prisma.tenant.delete({ where: { id: tenant.id } });
        }
        break;
      }
    }

    return new NextResponse("ok", { status: 200 });
  } catch (error) {
    console.error("Error processing webhook:", error);
    return new NextResponse("Error procesando el webhook", { status: 500 });
  }
}
