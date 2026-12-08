import "server-only";

import type Stripe from "stripe";
import { prisma } from "@/lib/prisma";
import { getAppUrl } from "@/features/auth/server/app-url";
import { emailLayout, escapeHtml, sendEmail } from "@/features/auth/server/email";
import {
  formatPackPrice,
  formatStorage,
  packFromLookupKey,
  storageLookupKey,
  storagePack,
  storageState,
  STORAGE_PACKS,
  type StorageState,
  type StorageTenant,
} from "./plans";

/** Bytes the workspace stores in NotiCRM (documents, signed PDFs…). Google Drive files don't count. */
export async function storageUsedBytes(tenantId: string) {
  const agg = await prisma.storedFile.aggregate({ where: { tenantId }, _sum: { size: true } });
  return agg._sum.size ?? 0;
}

export async function getStorageState(tenant: StorageTenant & { id: string }): Promise<StorageState> {
  return storageState(tenant, await storageUsedBytes(tenant.id));
}

/** Error message when `incomingBytes` don't fit in the workspace's space, null when they do. */
export async function storageLimitError(tenant: StorageTenant & { id: string }, incomingBytes: number): Promise<string | null> {
  const s = await getStorageState(tenant);
  if (s.usedBytes + incomingBytes <= s.limitBytes) return null;
  return `No hay espacio suficiente: usas ${formatStorage(s.usedBytes)} de ${formatStorage(s.limitBytes)}. Amplía el espacio en Ajustes → Gestor documental (desde ${formatPackPrice(STORAGE_PACKS[0].price)} al mes).`;
}

/**
 * Best-effort, after files are added or removed: emails the workspace admins once when the space
 * passes 75%, and re-arms the warning when usage drops below it (or more space is bought).
 */
export async function checkStorageWarning(tenantId: string) {
  try {
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { id: true, name: true, slug: true, storagePackGb: true, storageStatus: true, storageWarnedAt: true },
    });
    if (!tenant) return;
    const s = await getStorageState(tenant);
    if (!s.warn) {
      if (tenant.storageWarnedAt) await prisma.tenant.update({ where: { id: tenantId }, data: { storageWarnedAt: null } });
      return;
    }
    if (tenant.storageWarnedAt) return;
    // Claim the warning first so concurrent uploads send a single email.
    const claimed = await prisma.tenant.updateMany({ where: { id: tenantId, storageWarnedAt: null }, data: { storageWarnedAt: new Date() } });
    if (!claimed.count) return;

    const admins = await prisma.membership.findMany({
      where: { tenantId, role: { in: ["OWNER", "ADMIN"] } },
      select: { user: { select: { email: true } } },
    });
    const link = `${await getAppUrl()}/${tenant.slug}/settings/modules/docs`;
    const name = escapeHtml(tenant.name);
    const percent = Math.min(100, Math.round(s.ratio * 100));
    for (const a of admins) {
      if (!a.user.email) continue;
      await sendEmail({
        to: a.user.email,
        subject: `${tenant.name}: has usado el ${percent}% del espacio de documentos`,
        link,
        html: emailLayout({
          preheader: `Usas ${formatStorage(s.usedBytes)} de ${formatStorage(s.limitBytes)}. Amplía el espacio para seguir subiendo documentos.`,
          title: `Tu espacio de documentos está al ${percent}%`,
          body:
            `<p>El espacio de trabajo <strong>${name}</strong> usa <strong>${formatStorage(s.usedBytes)}</strong> de los <strong>${formatStorage(s.limitBytes)}</strong> disponibles para documentos.</p>` +
            `<p>Cuando se llene no se podrán subir más archivos. Puedes ampliarlo en cualquier momento con un pack mensual.</p>`,
          details: STORAGE_PACKS.map((p) => ({ label: `+${p.gb} GB`, value: `${formatPackPrice(p.price)} al mes + IVA` })),
          ctaLabel: "Ampliar espacio",
          ctaUrl: link,
          reason: `Recibes este email porque administras ${tenant.name} en NotiCRM.`,
        }),
      });
    }
  } catch (err) {
    console.error(`Storage warning check failed for tenant ${tenantId}:`, err);
  }
}

const priceCache = new Map<number, string>();

/** Id of a storage pack's monthly Stripe price, found by lookup key or created the first time. */
export async function ensureStoragePrice(stripe: Stripe, gb: number): Promise<string> {
  const pack = storagePack(gb);
  if (!pack) throw new Error(`Unknown storage pack: ${gb}`);
  const cached = priceCache.get(gb);
  if (cached) return cached;
  const key = storageLookupKey(gb);
  const existing = await stripe.prices.list({ lookup_keys: [key], active: true, limit: 1 });
  if (existing.data[0]) {
    priceCache.set(gb, existing.data[0].id);
    return existing.data[0].id;
  }
  const price = await stripe.prices.create({
    currency: "eur",
    unit_amount: Math.round(pack.price * 100),
    recurring: { interval: "month" },
    product_data: { name: `NotiCRM · Espacio de documentos +${gb} GB` },
    tax_behavior: "exclusive",
    lookup_key: key,
    transfer_lookup_key: true,
  });
  priceCache.set(gb, price.id);
  return price.id;
}

type SubscriptionLike = Stripe.Subscription & { current_period_end?: number };

export const isStorageSubscription = (sub: Pick<Stripe.Subscription, "metadata">) => sub.metadata?.kind === "storage";

/** Writes a storage-pack subscription onto its workspace (webhook and in-app changes). */
export async function applyStorageSubscription(sub: SubscriptionLike) {
  const tenantId = sub.metadata?.tenantId;
  const tenant = tenantId
    ? await prisma.tenant.findUnique({ where: { id: tenantId }, select: { id: true, storageSubscriptionId: true } })
    : await prisma.tenant.findUnique({ where: { storageSubscriptionId: sub.id }, select: { id: true, storageSubscriptionId: true } });
  if (!tenant) return;
  const ended = sub.status === "canceled" || sub.status === "incomplete_expired";
  // An old pack subscription ending must not wipe a newer one.
  if (ended && tenant.storageSubscriptionId && tenant.storageSubscriptionId !== sub.id) return;

  const item = sub.items.data[0];
  const pack = packFromLookupKey(item?.price?.lookup_key) ?? storagePack(Number(sub.metadata?.gb));
  const periodEnd = sub.current_period_end ?? (item as unknown as { current_period_end?: number })?.current_period_end;
  await prisma.tenant.update({
    where: { id: tenant.id },
    data: ended
      ? { storageSubscriptionId: null, storageStatus: "canceled", storagePackGb: 0, storageRenewsAt: null, storageCancelAt: null }
      : {
          storageSubscriptionId: sub.id,
          storageStatus: sub.status,
          storagePackGb: pack?.gb ?? 0,
          storageRenewsAt: periodEnd ? new Date(periodEnd * 1000) : null,
          storageCancelAt: sub.cancel_at ? new Date(sub.cancel_at * 1000) : null,
        },
  });
  // More (or less) space changes whether the 75% warning applies.
  await checkStorageWarning(tenant.id);
}

/** What the UI shows about the workspace's space (settings page and Documentos banner). */
export async function storageSummary(
  tenant: StorageTenant & { id: string; storageRenewsAt?: Date | null; storageCancelAt?: Date | null }
) {
  const s = await getStorageState(tenant);
  return {
    usedBytes: s.usedBytes,
    limitBytes: s.limitBytes,
    packGb: s.packGb,
    warn: s.warn,
    full: s.full,
    renewsAt: s.packGb && tenant.storageRenewsAt ? tenant.storageRenewsAt.toISOString() : null,
    cancelAt: s.packGb && tenant.storageCancelAt ? tenant.storageCancelAt.toISOString() : null,
    pastDue: s.packGb > 0 && tenant.storageStatus === "past_due",
  };
}
