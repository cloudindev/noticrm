import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import type { Membership, Tenant } from "@prisma/client";
import { auth } from "@/lib/auth";
import { actingUser } from "@/lib/acting-user";
import { prisma } from "@/lib/prisma";
import { billingState, TRIAL_EXPIRED_MESSAGE } from "@/features/billing/plans";

export type Section = "companies" | "people" | "leads" | "tasks";
export type Operation = "create" | "edit" | "delete" | "export";

export type TenantContext = {
  userId: string;
  userName: string | null;
  userEmail: string | null;
  tenant: Tenant;
  membership: Membership;
};

export class AccessError extends Error {}

/** Loads the signed-in user's membership in a workspace. Cached per request. */
const loadContext = cache(async (tenantSlug: string): Promise<TenantContext | null> => {
  // A connected app (ChatGPT) acts as its user, and only in the workspace its token was granted for.
  const app = actingUser();
  const session = app ? null : await auth();
  const userId = app?.userId ?? session?.user?.id;
  if (!userId) return null;

  const membership = await prisma.membership.findFirst({
    where: { userId, tenant: { slug: tenantSlug, ...(app ? { id: app.tenantId } : {}) } },
    include: { tenant: true },
  });
  if (!membership) return null;

  const { tenant, ...rest } = membership;
  return {
    userId,
    userName: app ? app.name : (session?.user?.name ?? null),
    userEmail: app ? app.email : (session?.user?.email ?? null),
    tenant,
    membership: rest as Membership,
  };
});

/** For pages/layouts: redirects to login, or 404s if the user isn't a member. */
export async function requirePageContext(tenantSlug: string, section?: Section) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const ctx = await loadContext(tenantSlug);
  if (!ctx) notFound();
  if (section && !canAccess(ctx.membership, section)) notFound();
  return ctx;
}

export type ActionOptions = {
  section?: Section;
  operation?: Operation;
  adminOnly?: boolean;
  /** Marks an action that writes workspace data without a create/edit/delete operation (notes, chats…). */
  write?: boolean;
  /** A write that only touches the user's own data (AI chats): allowed for read-only members. */
  personal?: boolean;
  /** Lets a write run even when the trial has expired (billing, removing seats). */
  allowExpired?: boolean;
};

const WRITE_OPERATIONS: Operation[] = ["create", "edit", "delete"];

/** True when the workspace's trial has ended without a subscription: data stays readable but not editable. */
export function isReadOnlyWorkspace(tenant: Tenant) {
  return billingState(tenant).readOnly;
}

/**
 * For server actions: throws AccessError when unauthenticated or unauthorized, and for writes
 * (create/edit/delete, admin actions or `write: true`) when the workspace's trial has expired.
 */
export async function requireActionContext(tenantSlug: string, opts: ActionOptions = {}) {
  const ctx = await loadContext(tenantSlug);
  if (!ctx) throw new AccessError("No autorizado");
  const m = ctx.membership;
  if (opts.adminOnly && !isAdmin(m)) throw new AccessError("Solo administradores pueden hacer esto");
  if (opts.section && !canAccess(m, opts.section)) throw new AccessError("No tienes acceso a esta sección");
  if (opts.operation && !can(m, opts.operation)) throw new AccessError("No tienes permiso para esta acción");
  const isWrite = opts.write || opts.adminOnly || (opts.operation && WRITE_OPERATIONS.includes(opts.operation));
  if (opts.write && !opts.personal && m.role === "READ_ONLY") throw new AccessError("No tienes permiso para esta acción");
  if (isWrite && !opts.allowExpired && isReadOnlyWorkspace(ctx.tenant)) throw new AccessError(TRIAL_EXPIRED_MESSAGE);
  return ctx;
}

export function isAdmin(m: Pick<Membership, "role">) {
  return m.role === "OWNER" || m.role === "ADMIN";
}

export function canAccess(m: Membership, section: Section) {
  if (isAdmin(m)) return true;
  switch (section) {
    case "companies":
      return m.canAccessCompanies;
    case "people":
      return m.canAccessPeople;
    case "leads":
      return m.canAccessLeads;
    case "tasks":
      return m.canAccessTasks;
  }
}

export function can(m: Membership, op: Operation) {
  if (isAdmin(m)) return true;
  if (m.role === "READ_ONLY") return false;
  switch (op) {
    case "create":
      return m.canCreate;
    case "edit":
      return m.canEdit;
    case "delete":
      return m.canDelete;
    case "export":
      return m.canExport;
  }
}

/** Extra where-clause for records when the member can only see what they own. */
export function ownerScope(ctx: TenantContext): { ownerId?: string } {
  if (isAdmin(ctx.membership) || ctx.membership.visibilityScope !== "OWNED") return {};
  return { ownerId: ctx.userId };
}

export function permissionsFor(m: Membership) {
  return {
    isAdmin: isAdmin(m),
    canCreate: can(m, "create"),
    canEdit: can(m, "edit"),
    canDelete: can(m, "delete"),
    canExport: can(m, "export"),
  };
}
export type Permissions = ReturnType<typeof permissionsFor>;

/** Turns any thrown error into the `{ error }` shape the UI expects. */
export function actionError(err: unknown, fallback = "Ha ocurrido un error inesperado") {
  if (err instanceof AccessError) return { error: err.message };
  console.error(err);
  return { error: fallback };
}
