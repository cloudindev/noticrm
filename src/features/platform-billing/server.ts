import "server-only";

import type Stripe from "stripe";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { buildPlatformInvoice, FIRST_INVOICE_NUMBER, fullInvoiceNumber, SPAIN_VAT_RATE, type StripeInvoiceLike } from "./invoice";

const TAX_RATE_TAG = "iva_es_21";
let taxRateId: string | null = null;

/**
 * Spanish VAT (21 %, added on top) as a Stripe tax rate, created the first time. Checkout applies
 * it through `dynamic_tax_rates`, so only customers with a Spanish billing address pay it (EU
 * businesses with a VAT number and customers outside the EU are invoiced without Spanish VAT).
 */
export async function ensureSpanishVatRate(stripe: Stripe): Promise<string> {
  if (taxRateId) return taxRateId;
  for await (const r of stripe.taxRates.list({ active: true, limit: 100 })) {
    if (r.metadata?.noticrm === TAX_RATE_TAG && r.percentage === SPAIN_VAT_RATE && !r.inclusive) return (taxRateId = r.id);
  }
  const rate = await stripe.taxRates.create({
    display_name: "IVA",
    description: "IVA España 21 %",
    percentage: SPAIN_VAT_RATE,
    inclusive: false,
    country: "ES",
    jurisdiction: "ES",
    tax_type: "vat",
    metadata: { noticrm: TAX_RATE_TAG },
  });
  return (taxRateId = rate.id);
}

async function tenantForCustomer(customer: string | Stripe.Customer | Stripe.DeletedCustomer | null) {
  const id = typeof customer === "string" ? customer : customer?.id;
  if (!id) return null;
  return prisma.tenant.findUnique({ where: { stripeCustomerId: id }, select: { id: true } });
}

/**
 * Issues our invoice for a paid Stripe invoice: idempotent (one per Stripe invoice) and numbered
 * NOTI-10101, NOTI-10102… without gaps (the unique number is retried on a concurrent insert).
 */
export async function issuePlatformInvoice(stripe: Stripe, stripeInvoiceId: string) {
  const existing = await prisma.platformInvoice.findUnique({ where: { stripeInvoiceId }, select: { id: true } });
  if (existing) return existing;
  const inv = await stripe.invoices.retrieve(stripeInvoiceId, { expand: ["total_tax_amounts.tax_rate"] });
  if (inv.status !== "paid") return null;
  const tenant = await tenantForCustomer(inv.customer);
  if (!tenant) return null;
  const built = buildPlatformInvoice(inv as unknown as StripeInvoiceLike);
  if (!built) return null;

  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await prisma.$transaction(async (tx) => {
        const last = await tx.platformInvoice.aggregate({ _max: { number: true } });
        const number = Math.max(FIRST_INVOICE_NUMBER - 1, last._max.number ?? 0) + 1;
        return tx.platformInvoice.create({
          data: { ...built, lines: built.lines as unknown as Prisma.InputJsonValue, tenantId: tenant.id, number, fullNumber: fullInvoiceNumber(number), stripeInvoiceId },
          select: { id: true },
        });
      });
    } catch (err) {
      if (!(err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002")) throw err;
      // Another payment took this number, or this invoice was just issued by a concurrent call.
      const again = await prisma.platformInvoice.findUnique({ where: { stripeInvoiceId }, select: { id: true } });
      if (again) return again;
    }
  }
  throw new Error(`Could not number the invoice for ${stripeInvoiceId}`);
}

/** Backstop for missed webhooks: issues any paid Stripe invoice of the workspace not invoiced yet. */
export async function syncPlatformInvoices(stripe: Stripe, tenant: { id: string; stripeCustomerId: string | null }) {
  if (!tenant.stripeCustomerId) return;
  try {
    const paid = await stripe.invoices.list({ customer: tenant.stripeCustomerId, status: "paid", limit: 100 });
    const known = new Set(
      (await prisma.platformInvoice.findMany({ where: { tenantId: tenant.id }, select: { stripeInvoiceId: true } })).map((r) => r.stripeInvoiceId)
    );
    // Oldest first, so numbers follow the payments' order.
    const missing = paid.data.filter((i) => (i.total ?? 0) > 0 && !known.has(i.id)).sort((a, b) => a.created - b.created);
    for (const i of missing) await issuePlatformInvoice(stripe, i.id);
  } catch (err) {
    console.error(`Platform invoice sync failed for tenant ${tenant.id}:`, err);
  }
}
