import type { Membership, Role, Tenant } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  findFirst: vi.fn(),
  redirect: vi.fn((url: string) => {
    throw new Error(`REDIRECT:${url}`);
  }),
  notFound: vi.fn(() => {
    throw new Error("NOT_FOUND");
  }),
}));

vi.mock("@/lib/auth", () => ({ auth: mocks.auth }));
vi.mock("@/lib/prisma", () => ({ prisma: { membership: { findFirst: mocks.findFirst } } }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect, notFound: mocks.notFound }));

import { TRIAL_EXPIRED_MESSAGE } from "@/features/billing/plans";
import {
  AccessError,
  actionError,
  can,
  canAccess,
  isAdmin,
  isReadOnlyWorkspace,
  ownerScope,
  permissionsFor,
  requireActionContext,
  requirePageContext,
  type Section,
  type TenantContext,
} from "./tenant";

const DAY = 24 * 60 * 60 * 1000;

const member = (over: Partial<Membership> = {}): Membership => ({
  id: "m1",
  userId: "u1",
  tenantId: "t1",
  role: "MEMBER",
  canAccessCompanies: true,
  canAccessPeople: true,
  canAccessLeads: true,
  canAccessTasks: true,
  visibilityScope: "GLOBAL",
  canCreate: true,
  canEdit: true,
  canDelete: false,
  canExport: false,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...over,
});

const noAccess = { canAccessCompanies: false, canAccessPeople: false, canAccessLeads: false, canAccessTasks: false };
const noRights = { canCreate: false, canEdit: false, canDelete: false, canExport: false };
const allRights = { canCreate: true, canEdit: true, canDelete: true, canExport: true };

const tenantRow = (over: Partial<Tenant> = {}): Tenant =>
  ({
    id: "t1",
    name: "Acme",
    slug: "acme",
    createdAt: new Date(),
    trialEndsAt: new Date(Date.now() + 7 * DAY),
    subscriptionStatus: null,
    stripeSubscriptionId: null,
    stripeCurrentPeriodEnd: null,
    planTier: "TRIAL",
    modules: [],
    ...over,
  }) as Tenant;

const ctx = (m: Membership): TenantContext => ({ userId: m.userId, userName: null, userEmail: null, tenant: tenantRow(), membership: m });

describe("isAdmin", () => {
  it.each<[Role, boolean]>([
    ["OWNER", true],
    ["ADMIN", true],
    ["MANAGER", false],
    ["MEMBER", false],
    ["READ_ONLY", false],
  ])("%s → %s", (role, expected) => {
    expect(isAdmin({ role })).toBe(expected);
  });
});

describe("canAccess", () => {
  const sections: Section[] = ["companies", "people", "leads", "tasks"];

  it("admins can access every section regardless of flags", () => {
    for (const role of ["OWNER", "ADMIN"] as Role[]) {
      for (const s of sections) expect(canAccess(member({ role, ...noAccess }), s)).toBe(true);
    }
  });

  it("other roles follow the per-section flags", () => {
    const m = member({ role: "MANAGER", ...noAccess, canAccessLeads: true });
    expect(canAccess(m, "leads")).toBe(true);
    expect(canAccess(m, "companies")).toBe(false);
    expect(canAccess(m, "people")).toBe(false);
    expect(canAccess(m, "tasks")).toBe(false);
    expect(canAccess(member({ role: "READ_ONLY", ...noAccess, canAccessTasks: true }), "tasks")).toBe(true);
  });
});

describe("can", () => {
  it("admins can do everything regardless of flags", () => {
    for (const role of ["OWNER", "ADMIN"] as Role[]) {
      const p = permissionsFor(member({ role, ...noRights }));
      expect(p).toEqual({ isAdmin: true, canCreate: true, canEdit: true, canDelete: true, canExport: true });
    }
  });

  it("READ_ONLY can do nothing even with every flag set", () => {
    expect(permissionsFor(member({ role: "READ_ONLY", ...allRights }))).toEqual({ isAdmin: false, canCreate: false, canEdit: false, canDelete: false, canExport: false });
  });

  it("MEMBER / MANAGER follow each operation flag independently", () => {
    for (const role of ["MEMBER", "MANAGER"] as Role[]) {
      expect(can(member({ role, ...noRights, canCreate: true }), "create")).toBe(true);
      expect(can(member({ role, ...noRights, canCreate: true }), "edit")).toBe(false);
      expect(can(member({ role, ...noRights, canEdit: true }), "edit")).toBe(true);
      expect(can(member({ role, ...noRights, canDelete: true }), "delete")).toBe(true);
      expect(can(member({ role, ...noRights, canExport: true }), "export")).toBe(true);
      expect(can(member({ role, ...noRights }), "export")).toBe(false);
    }
  });

  it("default member permissions: create + edit, no delete/export", () => {
    expect(permissionsFor(member())).toEqual({ isAdmin: false, canCreate: true, canEdit: true, canDelete: false, canExport: false });
  });
});

describe("ownerScope", () => {
  it("restricts non-admins with OWNED visibility to their own records", () => {
    expect(ownerScope(ctx(member({ visibilityScope: "OWNED", userId: "u9" })))).toEqual({ ownerId: "u9" });
    expect(ownerScope(ctx(member({ role: "READ_ONLY", visibilityScope: "OWNED", userId: "u9" })))).toEqual({ ownerId: "u9" });
  });

  it("does not restrict admins or GLOBAL visibility", () => {
    expect(ownerScope(ctx(member({ role: "ADMIN", visibilityScope: "OWNED" })))).toEqual({});
    expect(ownerScope(ctx(member({ role: "OWNER", visibilityScope: "OWNED" })))).toEqual({});
    expect(ownerScope(ctx(member({ visibilityScope: "GLOBAL" })))).toEqual({});
  });

  it("treats unknown scope values as GLOBAL", () => {
    expect(ownerScope(ctx(member({ visibilityScope: "owned" })))).toEqual({});
  });
});

describe("isReadOnlyWorkspace", () => {
  it("is read-only only after the trial without a paid subscription", () => {
    expect(isReadOnlyWorkspace(tenantRow())).toBe(false);
    expect(isReadOnlyWorkspace(tenantRow({ trialEndsAt: new Date(Date.now() - DAY) }))).toBe(true);
    expect(isReadOnlyWorkspace(tenantRow({ trialEndsAt: new Date(Date.now() - DAY), subscriptionStatus: "active" }))).toBe(false);
    expect(isReadOnlyWorkspace(tenantRow({ trialEndsAt: new Date(Date.now() - DAY), subscriptionStatus: "past_due" }))).toBe(false);
  });
});

describe("actionError", () => {
  it("exposes AccessError messages and hides anything else", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(actionError(new AccessError("No autorizado"))).toEqual({ error: "No autorizado" });
    expect(actionError(new Error("SQL details"), "Fallo")).toEqual({ error: "Fallo" });
    expect(actionError("weird")).toEqual({ error: "Ha ocurrido un error inesperado" });
    expect(spy).toHaveBeenCalledTimes(2);
    spy.mockRestore();
  });
});

describe("requireActionContext / requirePageContext", () => {
  const signIn = (m: Membership | null, tenant: Tenant = tenantRow()) => {
    mocks.auth.mockResolvedValue({ user: { id: "u1", name: "Ana", email: "ana@acme.test" } });
    mocks.findFirst.mockResolvedValue(m ? { ...m, tenant } : null);
  };
  const expired = tenantRow({ trialEndsAt: new Date(Date.now() - DAY) });

  beforeEach(() => {
    mocks.auth.mockReset();
    mocks.findFirst.mockReset();
  });

  it("rejects anonymous users and non-members", async () => {
    mocks.auth.mockResolvedValue(null);
    await expect(requireActionContext("acme")).rejects.toThrow(new AccessError("No autorizado"));
    expect(mocks.findFirst).not.toHaveBeenCalled();

    signIn(null);
    await expect(requireActionContext("acme")).rejects.toThrow("No autorizado");
  });

  it("looks the membership up by user and tenant slug", async () => {
    signIn(member());
    const c = await requireActionContext("acme");
    expect(mocks.findFirst).toHaveBeenCalledWith({ where: { userId: "u1", tenant: { slug: "acme" } }, include: { tenant: true } });
    expect(c).toMatchObject({ userId: "u1", userName: "Ana", userEmail: "ana@acme.test", tenant: { slug: "acme" } });
    expect(c.membership).not.toHaveProperty("tenant");
  });

  it("enforces adminOnly, section and operation", async () => {
    signIn(member());
    await expect(requireActionContext("acme", { adminOnly: true })).rejects.toThrow("Solo administradores pueden hacer esto");

    signIn(member({ canAccessLeads: false }));
    await expect(requireActionContext("acme", { section: "leads" })).rejects.toThrow("No tienes acceso a esta sección");

    signIn(member());
    await expect(requireActionContext("acme", { operation: "delete" })).rejects.toThrow("No tienes permiso para esta acción");
    await expect(requireActionContext("acme", { section: "leads", operation: "edit" })).resolves.toBeTruthy();

    signIn(member({ role: "READ_ONLY", ...allRights }));
    await expect(requireActionContext("acme", { operation: "create" })).rejects.toThrow("No tienes permiso para esta acción");
  });

  it("blocks writes on an expired trial but still allows reads and export", async () => {
    signIn(member({ role: "OWNER" }), expired);
    for (const opts of [{ operation: "create" as const }, { operation: "edit" as const }, { operation: "delete" as const }, { write: true }, { adminOnly: true }]) {
      await expect(requireActionContext("acme", opts)).rejects.toThrow(TRIAL_EXPIRED_MESSAGE);
    }
    await expect(requireActionContext("acme")).resolves.toBeTruthy();
    await expect(requireActionContext("acme", { section: "companies" })).resolves.toBeTruthy();
    await expect(requireActionContext("acme", { operation: "export" })).resolves.toBeTruthy();
  });

  it("allowExpired lets billing/seat actions through", async () => {
    signIn(member({ role: "OWNER" }), expired);
    await expect(requireActionContext("acme", { adminOnly: true, allowExpired: true })).resolves.toBeTruthy();
  });

  it("subscribed workspaces stay writable after the trial", async () => {
    signIn(member(), tenantRow({ trialEndsAt: new Date(Date.now() - DAY), subscriptionStatus: "active", stripeSubscriptionId: "sub_1" }));
    await expect(requireActionContext("acme", { operation: "create" })).resolves.toBeTruthy();
  });

  // Known gap (see report): `write: true` (notes, AI chats…) only checks the trial, not the role,
  // so a READ_ONLY member can create notes. Flip to a plain `it` once requireActionContext
  // rejects writes from READ_ONLY members.
  it("READ_ONLY members cannot perform generic writes", async () => {
    signIn(member({ role: "READ_ONLY" }));
    await expect(requireActionContext("acme", { section: "companies", write: true })).rejects.toThrow(AccessError);
  });

  it("requirePageContext redirects anonymous users and 404s non-members / blocked sections", async () => {
    mocks.auth.mockResolvedValue(null);
    await expect(requirePageContext("acme")).rejects.toThrow("REDIRECT:/login");

    signIn(null);
    await expect(requirePageContext("acme")).rejects.toThrow("NOT_FOUND");

    signIn(member({ canAccessTasks: false }));
    await expect(requirePageContext("acme", "tasks")).rejects.toThrow("NOT_FOUND");
    await expect(requirePageContext("acme", "leads")).resolves.toMatchObject({ userId: "u1" });
  });

  it("pages stay readable on an expired trial", async () => {
    signIn(member(), expired);
    await expect(requirePageContext("acme", "companies")).resolves.toBeTruthy();
  });
});
