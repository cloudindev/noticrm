import { NextResponse } from "next/server";
import type Stripe from "stripe";
import type { PlanTier } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getStripe } from "@/lib/stripe";
import { applyStorageSubscription, isStorageSubscription } from "@/features/storage/server";
import { issuePlatformInvoice } from "@/features/platform-billing/server";

type SubscriptionLike = Stripe.Subscription & { current_period_end?: number };

/** Statuses that count as a paying (or about-to-pay) workspace. */
const SUBSCRIBED = new Set(["active", "trialing", "past_due"]);

function subscriptionFields(sub: SubscriptionLike) {
  const item = sub.items.data[0];
  // Older API versions expose current_period_end on the subscription, newer ones on the item.
  const periodEnd = sub.current_period_end ?? (item as unknown as { current_period_end?: number })?.current_period_end;
  const tier: PlanTier = SUBSCRIBED.has(sub.status) ? "PRO" : "TRIAL";
  return {
    stripeSubscriptionId: sub.id,
    stripePriceId: item?.price?.id ?? null,
    stripeCurrentPeriodEnd: periodEnd ? new Date(periodEnd * 1000) : null,
    subscriptionStatus: sub.status,
    planTier: tier,
  };
}

/** The invoice's subscription: `subscription` on older API versions, `parent.subscription_details` on newer ones. */
function invoiceSubscriptionId(invoice: Stripe.Invoice): string | null {
  const raw = invoice as unknown as {
    subscription?: string | { id: string } | null;
    parent?: { subscription_details?: { subscription?: string | { id: string } | null } | null } | null;
  };
  const s = raw.subscription ?? raw.parent?.subscription_details?.subscription ?? null;
  return typeof s === "string" ? s : s?.id ?? null;
}

const customerIdOf = (c: string | Stripe.Customer | Stripe.DeletedCustomer | null) => (typeof c === "string" ? c : c?.id ?? null);

/** Finds the workspace for a subscription: metadata.tenantId first, then the subscription id, then the customer. */
async function tenantFor(sub: Pick<Stripe.Subscription, "id" | "customer" | "metadata">) {
  const select = { id: true, stripeSubscriptionId: true } as const;
  const tenantId = sub.metadata?.tenantId;
  if (tenantId) {
    const t = await prisma.tenant.findUnique({ where: { id: tenantId }, select });
    if (t) return t;
  }
  const bySub = await prisma.tenant.findUnique({ where: { stripeSubscriptionId: sub.id }, select });
  if (bySub) return bySub;
  const customerId = customerIdOf(sub.customer);
  return customerId ? prisma.tenant.findUnique({ where: { stripeCustomerId: customerId }, select }) : null;
}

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
        // Storage packs are their own subscription: they never touch the plan's fields.
        if (session.metadata?.kind === "storage" || isStorageSubscription(sub)) {
          await applyStorageSubscription(sub);
          await prisma.tenant.updateMany({ where: { id: tenantId, stripeCustomerId: null }, data: { stripeCustomerId: customerIdOf(session.customer) } });
          break;
        }
        await prisma.tenant.update({
          where: { id: tenantId },
          data: { ...subscriptionFields(sub), stripeCustomerId: customerIdOf(session.customer) },
        });
        break;
      }

      case "customer.subscription.created":
      case "customer.subscription.updated": {
        const sub = event.data.object as SubscriptionLike;
        if (isStorageSubscription(sub)) {
          await applyStorageSubscription(sub);
          break;
        }
        const tenant = await tenantFor(sub);
        if (!tenant) break;
        // Ignore updates for an older subscription once the workspace has a newer live one.
        if (tenant.stripeSubscriptionId && tenant.stripeSubscriptionId !== sub.id && !SUBSCRIBED.has(sub.status)) break;
        await prisma.tenant.update({ where: { id: tenant.id }, data: subscriptionFields(sub) });
        break;
      }

      case "customer.subscription.deleted": {
        // Cancelling never deletes data: the workspace goes back to trial/unpaid (read-only once the trial is over).
        const sub = event.data.object as SubscriptionLike;
        if (isStorageSubscription(sub)) {
          // Without the pack the space goes back to 1 GB; documents are kept (new uploads wait for room).
          await applyStorageSubscription(sub);
          break;
        }
        const tenant = await tenantFor(sub);
        if (!tenant) break;
        if (tenant.stripeSubscriptionId && tenant.stripeSubscriptionId !== sub.id) break;
        await prisma.tenant.update({
          where: { id: tenant.id },
          data: {
            subscriptionStatus: "canceled",
            stripeSubscriptionId: null,
            stripePriceId: null,
            stripeCurrentPeriodEnd: null,
            planTier: "TRIAL",
          },
        });
        break;
      }

      case "invoice.paid": {
        // Our own numbered invoice (NOTI-…) for every payment: plan renewals, seat changes, storage packs.
        const invoice = event.data.object as Stripe.Invoice;
        if (invoice.id) await issuePlatformInvoice(stripe, invoice.id);
        break;
      }

      case "invoice.payment_failed": {
        const invoice = event.data.object as Stripe.Invoice;
        const customerId = customerIdOf(invoice.customer);
        if (!customerId) break;
        // A failed storage-pack payment only affects the pack (Stripe retries; the subscription
        // events then move it to past_due/canceled), never the plan.
        const subId = invoiceSubscriptionId(invoice);
        if (subId && (await prisma.tenant.count({ where: { storageSubscriptionId: subId } }))) break;
        await prisma.tenant.updateMany({
          where: { stripeCustomerId: customerId, stripeSubscriptionId: { not: null } },
          data: { subscriptionStatus: "past_due" },
        });
        break;
      }
    }

    return new NextResponse("ok", { status: 200 });
  } catch (error) {
    console.error("Error processing webhook:", error);
    return new NextResponse("Error procesando el webhook", { status: 500 });
  }
}
