import { revalidatePath } from "next/cache";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

import type { EntityType } from "@/lib/crm-client";
export { entityPath, type EntityType } from "@/lib/crm-client";
export const ENTITY_TYPES: EntityType[] = ["COMPANY", "PERSON", "LEAD"];
export const isEntityType = (t: unknown): t is EntityType => ENTITY_TYPES.includes(t as EntityType);

export const entityListPath = (tenantSlug: string, type: EntityType) =>
  ({ COMPANY: `/${tenantSlug}/companies`, PERSON: `/${tenantSlug}/people`, LEAD: `/${tenantSlug}/leads` })[type];

/** Revalidates everything under the workspace (lists, detail pages, sidebar counts). */
export function revalidateTenant(tenantSlug: string) {
  revalidatePath(`/${tenantSlug}`, "layout");
}

export async function logActivity(args: {
  tenantId: string;
  entityType: EntityType;
  entityId: string;
  type: string;
  summary: string;
  actorId?: string | null;
  data?: Prisma.InputJsonValue;
}) {
  try {
    await prisma.activity.create({
      data: {
        tenantId: args.tenantId,
        entityType: args.entityType,
        entityId: args.entityId,
        type: args.type,
        summary: args.summary,
        actorId: args.actorId ?? null,
        data: args.data,
      },
    });
  } catch (err) {
    // Activity is a side effect: never fail the main mutation because of it.
    console.error("logActivity failed", err);
  }
}

/** Verifies that a record id belongs to the tenant (prevents cross-tenant linking). */
/**
 * Throws unless the record exists in the tenant. Pass `ownerScope(ctx)` so members limited to their
 * own records can't link to (and learn the name of) records they can't see.
 */
export async function assertEntityInTenant(tenantId: string, type: EntityType, id: string, scope: { ownerId?: string } = {}) {
  const where = { id, tenantId, ...scope };
  const found =
    type === "COMPANY"
      ? await prisma.company.findFirst({ where, select: { id: true } })
      : type === "PERSON"
        ? await prisma.person.findFirst({ where, select: { id: true } })
        : await prisma.lead.findFirst({ where, select: { id: true } });
  if (!found) throw new Error("Registro no encontrado");
}

export async function entityDisplayName(tenantId: string, type: EntityType, id: string) {
  if (type === "COMPANY") {
    const c = await prisma.company.findFirst({ where: { id, tenantId }, select: { name: true } });
    return c?.name ?? null;
  }
  if (type === "PERSON") {
    const p = await prisma.person.findFirst({ where: { id, tenantId }, select: { name: true, lastName: true } });
    return p ? personName(p) : null;
  }
  const l = await prisma.lead.findFirst({ where: { id, tenantId }, select: { name: true } });
  return l?.name ?? null;
}

export const personName = (p: { name: string; lastName?: string | null }) =>
  `${p.name} ${p.lastName ?? ""}`.trim();

/** Normalizes form/inline values: trims strings and maps "" to null. */
export function clean(v: unknown): string | null {
  if (v === undefined || v === null) return null;
  const s = String(v).trim();
  return s === "" ? null : s;
}

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Public favicon/logo URL for a website (used when a company has no uploaded logo). */
export function logoFromWebsite(website: string | null | undefined) {
  if (!website) return null;
  try {
    const host = new URL(/^https?:\/\//i.test(website) ? website : `https://${website}`).hostname.replace(/^www\./, "");
    return host ? `https://www.google.com/s2/favicons?domain=${host}&sz=128` : null;
  } catch {
    return null;
  }
}
