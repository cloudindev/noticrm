import type { Role } from "@prisma/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  invite: { findUnique: vi.fn(), update: vi.fn(async () => ({})) },
  membership: { findUnique: vi.fn(), create: vi.fn(async () => ({})) },
  $transaction: vi.fn(async (ops: unknown[]) => ops),
  syncSubscriptionSeats: vi.fn(async () => {}),
}));

vi.mock("@/lib/prisma", () => ({ prisma: { invite: m.invite, membership: m.membership, $transaction: m.$transaction } }));
vi.mock("@/features/billing/server/seats", () => ({ syncSubscriptionSeats: m.syncSubscriptionSeats }));
vi.mock("./email", () => ({ sendEmail: vi.fn(async () => false), emailLayout: vi.fn(() => ""), escapeHtml: (s: string) => s }));
vi.mock("next/headers", () => ({ headers: vi.fn() }));

import {
  acceptInviteForUser,
  canAssignRole,
  DEFAULT_PERMISSIONS,
  findInviteByToken,
  INVITE_TTL_DAYS,
  isInviteExpired,
  isValidEmail,
  newToken,
  normalizeEmail,
  permissionsForRole,
} from "./invites";

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date("2026-06-15T12:00:00Z");

describe("normalizeEmail / isValidEmail", () => {
  it("trims and lowercases", () => {
    expect(normalizeEmail("  Ana.Garcia@ACME.es ")).toBe("ana.garcia@acme.es");
    expect(normalizeEmail("ÁLVARO@acme.es")).toBe("álvaro@acme.es");
  });

  it("accepts plausible addresses only", () => {
    expect(isValidEmail("ana@acme.es")).toBe(true);
    expect(isValidEmail("ana+crm@sub.acme.co.uk")).toBe(true);
    for (const bad of ["", "ana", "ana@acme", "@acme.es", "ana@", "a na@acme.es", "ana@@acme.es"]) expect(isValidEmail(bad)).toBe(false);
  });
});

describe("isInviteExpired", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it(`expires strictly after ${INVITE_TTL_DAYS} days from the last (re)send`, () => {
    expect(INVITE_TTL_DAYS).toBe(14);
    expect(isInviteExpired({ updatedAt: new Date(NOW.getTime() - 13 * DAY) })).toBe(false);
    expect(isInviteExpired({ updatedAt: new Date(NOW.getTime() - 14 * DAY) })).toBe(false);
    expect(isInviteExpired({ updatedAt: new Date(NOW.getTime() - 14 * DAY - 1) })).toBe(true);
    expect(isInviteExpired({ updatedAt: new Date(NOW.getTime() - 30 * DAY) })).toBe(true);
  });

  it("follows the clock", () => {
    const invite = { updatedAt: new Date(NOW) };
    expect(isInviteExpired(invite)).toBe(false);
    vi.advanceTimersByTime(14 * DAY + 1);
    expect(isInviteExpired(invite)).toBe(true);
  });
});

describe("roles and permissions", () => {
  it("only an OWNER can grant OWNER", () => {
    expect(canAssignRole("OWNER", "OWNER")).toBe(true);
    expect(canAssignRole("ADMIN", "OWNER")).toBe(false);
    for (const role of ["ADMIN", "MANAGER", "MEMBER", "READ_ONLY"] as Role[]) {
      expect(canAssignRole("ADMIN", role)).toBe(true);
      expect(canAssignRole("OWNER", role)).toBe(true);
    }
    expect(canAssignRole("ADMIN", "SUPERUSER" as Role)).toBe(false);
  });

  it("admins always get full permissions, whatever the payload says", () => {
    for (const role of ["OWNER", "ADMIN"] as Role[]) {
      expect(permissionsForRole(role, { canDelete: false, canExport: false, visibilityScope: "OWNED" })).toEqual({
        canAccessCompanies: true,
        canAccessPeople: true,
        canAccessLeads: true,
        canAccessTasks: true,
        visibilityScope: "GLOBAL",
        canCreate: true,
        canEdit: true,
        canDelete: true,
        canExport: true,
      });
    }
  });

  it("fills defaults and coerces client payloads to booleans / known scopes", () => {
    expect(permissionsForRole("MEMBER")).toEqual(DEFAULT_PERMISSIONS);
    expect(permissionsForRole("MEMBER", null)).toEqual(DEFAULT_PERMISSIONS);
    const p = permissionsForRole("MEMBER", { canDelete: "yes" as unknown as boolean, canEdit: 0 as unknown as boolean, visibilityScope: "EVERYTHING" as "GLOBAL" });
    expect(p).toMatchObject({ canDelete: true, canEdit: false, visibilityScope: "GLOBAL" });
    expect(permissionsForRole("MANAGER", { visibilityScope: "OWNED" }).visibilityScope).toBe("OWNED");
  });

  it("does not hand out a fresh object that aliases the defaults", () => {
    const p = permissionsForRole("MEMBER");
    p.canDelete = true;
    expect(DEFAULT_PERMISSIONS.canDelete).toBe(false);
  });
});

describe("tokens", () => {
  it("newToken is 64 hex chars and unique", () => {
    const a = newToken();
    expect(a).toMatch(/^[a-f0-9]{64}$/);
    expect(newToken()).not.toBe(a);
  });

  it("findInviteByToken refuses malformed tokens without querying", async () => {
    for (const t of ["", "short", "x".repeat(129), "abc def ghij", "abcdef'; --x"]) expect(await findInviteByToken(t)).toBeNull();
    expect(m.invite.findUnique).not.toHaveBeenCalled();
  });
});

describe("acceptInviteForUser", () => {
  const invite = (over: Record<string, unknown> = {}) => ({
    id: "inv1",
    email: "Ana@Acme.es",
    tenantId: "t1",
    role: "MEMBER",
    status: "PENDING",
    updatedAt: new Date(Date.now() - DAY),
    canAccessCompanies: true,
    canAccessPeople: false,
    canAccessLeads: true,
    canAccessTasks: true,
    visibilityScope: "OWNED",
    canCreate: true,
    canEdit: false,
    canDelete: false,
    canExport: false,
    tenant: { id: "t1", name: "Acme", slug: "acme", logoUrl: null },
    inviter: { name: "Luis", email: "luis@acme.es" },
    ...over,
  });
  const token = "a".repeat(64);
  const user = { id: "u2", email: "ana@acme.es" };

  beforeEach(() => {
    vi.clearAllMocks();
    m.membership.findUnique.mockResolvedValue(null);
  });

  it("creates the membership with the invite's role and permissions, then syncs seats", async () => {
    m.invite.findUnique.mockResolvedValue(invite());
    expect(await acceptInviteForUser(token, user)).toEqual({ success: true, slug: "acme" });
    expect(m.membership.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ userId: "u2", tenantId: "t1", role: "MEMBER", canAccessPeople: false, visibilityScope: "OWNED", canEdit: false }),
    });
    expect(m.invite.update).toHaveBeenCalledWith({ where: { id: "inv1" }, data: { status: "ACCEPTED" } });
    expect(m.syncSubscriptionSeats).toHaveBeenCalledWith("t1");
  });

  it("rejects unknown tokens, other emails, used and expired invites", async () => {
    m.invite.findUnique.mockResolvedValue(null);
    expect(await acceptInviteForUser(token, user)).toEqual({ error: "La invitación no existe o ya no es válida." });

    m.invite.findUnique.mockResolvedValue(invite());
    expect(await acceptInviteForUser(token, { id: "u3", email: "otro@acme.es" })).toEqual({ error: "Esta invitación es para otra dirección de email." });

    m.invite.findUnique.mockResolvedValue(invite({ status: "ACCEPTED" }));
    expect(await acceptInviteForUser(token, user)).toEqual({ error: "Esta invitación ya se ha utilizado." });

    m.invite.findUnique.mockResolvedValue(invite({ updatedAt: new Date(Date.now() - 15 * DAY) }));
    expect(await acceptInviteForUser(token, user)).toEqual({ error: "Esta invitación ha caducado. Pide que te la reenvíen." });

    expect(m.membership.create).not.toHaveBeenCalled();
    expect(m.syncSubscriptionSeats).not.toHaveBeenCalled();
  });

  it("is idempotent for existing members", async () => {
    m.invite.findUnique.mockResolvedValue(invite());
    m.membership.findUnique.mockResolvedValue({ id: "m_existing" });
    expect(await acceptInviteForUser(token, user)).toEqual({ success: true, slug: "acme" });
    expect(m.membership.create).not.toHaveBeenCalled();
    expect(m.invite.update).toHaveBeenCalledWith({ where: { id: "inv1" }, data: { status: "ACCEPTED" } });
  });
});
