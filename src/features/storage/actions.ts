"use server";

import type Stripe from "stripe";
import { prisma } from "@/lib/prisma";
import { getStripe } from "@/lib/stripe";
import { actionError, requireActionContext } from "@/lib/tenant";
import { revalidateTenant } from "@/lib/crm";
import { ensureStripeCustomer, originUrl, startCheckout } from "@/features/billing/server/checkout";
import { packIsLive, storagePack } from "./plans";
import { applyStorageSubscription, ensureStoragePrice } from "./server";

const NOT_CONFIGURED = "Los pagos no están configurados en este entorno.";

async function liveStorageSubscription(stripe: Stripe, id: string | null) {
  if (!id) return null;
  const sub = await stripe.subscriptions.retrieve(id);
  return packIsLive(sub.status) ? sub : null;
}

/**
 * Buys a storage pack (+5/10/25 GB a month) or switches the current one (prorated).
 * The pack is its own Stripe subscription, so it works during the free trial too.
 */
export async function buyStoragePack(tenantSlug: string, gb: number) {
  try {
    const ctx = await requireActionContext(tenantSlug, { adminOnly: true });
    const pack = storagePack(gb);
    if (!pack) return { error: "Pack de espacio no válido" };
    const stripe = getStripe();
    if (!stripe) return { error: NOT_CONFIGURED };
    const price = await ensureStoragePrice(stripe, pack.gb);

    const current = await liveStorageSubscription(stripe, ctx.tenant.storageSubscriptionId);
    if (current) {
      const item = current.items.data[0];
      const updated = await stripe.subscriptions.update(current.id, {
        items: [{ id: item.id, price }],
        proration_behavior: "create_prorations",
        cancel_at_period_end: false,
        metadata: { ...current.metadata, tenantId: ctx.tenant.id, kind: "storage", gb: String(pack.gb) },
      });
      await applyStorageSubscription(updated);
      revalidateTenant(tenantSlug);
      return { success: true as const, mode: "updated" as const };
    }

    const customer = await ensureStripeCustomer(stripe, ctx.tenant, ctx.userEmail);
    const metadata = { tenantId: ctx.tenant.id, kind: "storage", gb: String(pack.gb) };
    const params: Stripe.Checkout.SessionCreateParams = {
      customer,
      customer_update: { name: "auto", address: "auto" },
      mode: "subscription",
      line_items: [{ price, quantity: 1 }],
      metadata,
      subscription_data: { metadata },
      tax_id_collection: { enabled: true },
      billing_address_collection: "required",
    };
    return await startCheckout(stripe, params, `${await originUrl()}/${ctx.tenant.slug}/settings/modules/docs`);
  } catch (err) {
    return actionError(err, "No se pudo iniciar la compra de espacio");
  }
}

/** Cancels the pack at the end of the paid month (or undoes that with `keep`). */
export async function cancelStoragePack(tenantSlug: string, keep = false) {
  try {
    const ctx = await requireActionContext(tenantSlug, { adminOnly: true });
    const stripe = getStripe();
    if (!stripe) return { error: NOT_CONFIGURED };
    const current = await liveStorageSubscription(stripe, ctx.tenant.storageSubscriptionId);
    if (!current) return { error: "No tienes ningún pack de espacio activo" };
    const updated = await stripe.subscriptions.update(current.id, { cancel_at_period_end: !keep });
    await applyStorageSubscription(updated);
    revalidateTenant(tenantSlug);
    return { success: true as const };
  } catch (err) {
    return actionError(err, keep ? "No se pudo mantener el pack" : "No se pudo cancelar el pack");
  }
}

/** Polled after an embedded payment until the webhook has written the pack. */
export async function getStoragePackAction(tenantSlug: string) {
  try {
    const ctx = await requireActionContext(tenantSlug);
    const t = await prisma.tenant.findUnique({ where: { id: ctx.tenant.id }, select: { storagePackGb: true, storageStatus: true } });
    return { success: true as const, packGb: packIsLive(t?.storageStatus) ? (t?.storagePackGb ?? 0) : 0 };
  } catch (err) {
    return actionError(err, "No se pudo comprobar el espacio");
  }
}

/** Admin-only: tests the file storage for real and says where new files go. */
export async function testStorageAction(tenantSlug: string) {
  try {
    await requireActionContext(tenantSlug, { adminOnly: true });
    const { storageDiagnostics } = await import("@/lib/storage");
    return { success: true as const, ...(await storageDiagnostics()) };
  } catch (err) {
    return actionError(err, "No se pudo probar el almacenamiento");
  }
}
