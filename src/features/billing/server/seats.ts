import "server-only";

import { prisma } from "@/lib/prisma";
import { getStripe } from "@/lib/stripe";

/**
 * Best-effort: sets the Stripe subscription quantity to the workspace's current member count.
 * Never throws — member operations must not fail because Stripe is down or misconfigured.
 */
export async function syncSubscriptionSeats(tenantId: string) {
  try {
    const stripe = getStripe();
    if (!stripe) return;
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { stripeSubscriptionId: true },
    });
    if (!tenant?.stripeSubscriptionId) return;

    const [seats, sub] = await Promise.all([
      prisma.membership.count({ where: { tenantId } }),
      stripe.subscriptions.retrieve(tenant.stripeSubscriptionId),
    ]);
    if (sub.status === "canceled" || sub.status === "incomplete_expired") return;
    const item = sub.items.data[0];
    if (!item || item.quantity === Math.max(1, seats)) return;

    await stripe.subscriptionItems.update(item.id, {
      quantity: Math.max(1, seats),
      proration_behavior: "create_prorations",
    });
  } catch (err) {
    console.error(`Stripe seat sync failed for tenant ${tenantId}:`, err);
  }
}
