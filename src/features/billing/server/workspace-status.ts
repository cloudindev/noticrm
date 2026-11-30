/**
 * Server-side workspace subscription helpers that don't need Stripe.
 *
 * Deliberately has no `import "server-only"` and uses relative imports so seed scripts run with
 * `npx tsx` can import it (the `server-only` package throws outside the Next.js server runtime).
 * Never import this from a client component.
 */
import type { PrismaClient } from "@prisma/client";
import { prisma as appPrisma } from "../../../lib/prisma";
import { TRIAL_DAYS } from "../plans";

const DAY = 24 * 60 * 60 * 1000;

/** Trial end for a workspace created now. */
export const newTrialEnd = (from = new Date()) => new Date(from.getTime() + TRIAL_DAYS * DAY);

/**
 * Marks a workspace as having an active subscription that never expires (demo / internal workspaces).
 * Doesn't touch Stripe ids. Idempotent.
 */
export async function markWorkspaceActive(tenantId: string, db: PrismaClient = appPrisma) {
  await db.tenant.update({
    where: { id: tenantId },
    data: {
      planTier: "PRO",
      subscriptionStatus: "active",
      stripeCurrentPeriodEnd: new Date("2099-12-31T00:00:00Z"),
    },
  });
}

/** Sets trialEndsAt = createdAt + 14 days on rows created before the field existed. Idempotent. */
export async function backfillTrialEnds(db: PrismaClient = appPrisma) {
  const rows = await db.tenant.findMany({ where: { trialEndsAt: null }, select: { id: true, createdAt: true } });
  for (const t of rows) {
    await db.tenant.update({ where: { id: t.id }, data: { trialEndsAt: newTrialEnd(t.createdAt) } });
  }
  return rows.length;
}
