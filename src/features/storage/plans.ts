/**
 * Document storage (Gestor documental): every workspace includes 1 GB; more space is a monthly
 * pack billed as its own Stripe subscription. At 75% of the space the workspace is warned.
 * Pure module: safe to import from server and client components.
 */

export const GB = 1_000_000_000;
export const INCLUDED_STORAGE_GB = 1;
/** Share of the space that triggers the warning (750 MB of the included 1 GB). */
export const STORAGE_WARN_RATIO = 0.75;

export const STORAGE_PACKS = [
  { gb: 5, price: 4.99 },
  { gb: 10, price: 9.99 },
  { gb: 25, price: 19.99 },
] as const;

export type StoragePack = (typeof STORAGE_PACKS)[number];
export type StoragePackGb = StoragePack["gb"];

export const storagePack = (gb: number) => STORAGE_PACKS.find((p) => p.gb === gb) ?? null;
/** Stripe lookup key of a pack's monthly price (created on demand). */
export const storageLookupKey = (gb: number) => `noticrm_storage_${gb}gb_v1`;
export const packFromLookupKey = (key: string | null | undefined) => STORAGE_PACKS.find((p) => storageLookupKey(p.gb) === key) ?? null;

/** Stripe statuses during which the pack's space is available. */
const PACK_LIVE = new Set(["active", "trialing", "past_due"]);
export const packIsLive = (status: string | null | undefined) => !!status && PACK_LIVE.has(status);

export type StorageTenant = { storagePackGb?: number | null; storageStatus?: string | null };

/** Extra GB the workspace currently pays for (0 without a live pack). */
export const activePackGb = (t: StorageTenant) => (packIsLive(t.storageStatus) && storagePack(t.storagePackGb ?? 0) ? (t.storagePackGb ?? 0) : 0);

export type StorageState = {
  usedBytes: number;
  limitBytes: number;
  packGb: number;
  /** 0..1+ */
  ratio: number;
  /** At or above 75% of the space. */
  warn: boolean;
  full: boolean;
};

export function storageState(t: StorageTenant, usedBytes: number): StorageState {
  const packGb = activePackGb(t);
  const limitBytes = (INCLUDED_STORAGE_GB + packGb) * GB;
  const ratio = usedBytes / limitBytes;
  return { usedBytes, limitBytes, packGb, ratio, warn: ratio >= STORAGE_WARN_RATIO, full: usedBytes >= limitBytes };
}

/** "780 MB", "1,2 GB" (decimal units, like the plans). */
export function formatStorage(bytes: number): string {
  if (bytes >= GB) return `${(bytes / GB).toLocaleString("es-ES", { maximumFractionDigits: bytes >= 10 * GB ? 0 : 1 })} GB`;
  const mb = bytes / 1_000_000;
  if (mb >= 1) return `${Math.round(mb).toLocaleString("es-ES")} MB`;
  return bytes > 0 ? `${Math.max(1, Math.round(bytes / 1000)).toLocaleString("es-ES")} KB` : "0 MB";
}

export const formatPackPrice = (price: number) => price.toLocaleString("es-ES", { style: "currency", currency: "EUR", minimumFractionDigits: 2 });
