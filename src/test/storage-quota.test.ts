import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  prisma: {
    storedFile: { aggregate: vi.fn() },
    tenant: { findUnique: vi.fn(), update: vi.fn(async () => ({})), updateMany: vi.fn(async () => ({ count: 1 })), count: vi.fn(async () => 0) },
    membership: { findMany: vi.fn(async () => [{ user: { email: "admin@acme.es" } }, { user: { email: null } }]) },
  },
  sendEmail: vi.fn(async () => true),
  stripe: {
    webhooks: { constructEvent: vi.fn() },
    subscriptions: { retrieve: vi.fn() },
  },
}));
vi.mock("@/lib/prisma", () => ({ prisma: m.prisma }));
vi.mock("@/lib/stripe", () => ({ getStripe: () => m.stripe }));
vi.mock("@/features/auth/server/app-url", () => ({ getAppUrl: async () => "https://www.noticrm.com" }));
vi.mock("@/features/auth/server/email", async () => {
  const real = await vi.importActual<typeof import("@/features/auth/server/email")>("@/features/auth/server/email");
  return { ...real, sendEmail: m.sendEmail };
});

import { formatStorage, GB, storageState } from "@/features/storage/plans";
import { applyStorageSubscription, checkStorageWarning, storageLimitError } from "@/features/storage/server";
import { POST } from "@/app/api/stripe/webhook/route";

const used = (bytes: number) => m.prisma.storedFile.aggregate.mockResolvedValue({ _sum: { size: bytes } });
const MB = 1_000_000;

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_dummy");
  m.prisma.tenant.updateMany.mockResolvedValue({ count: 1 });
});
afterEach(() => vi.unstubAllEnvs());

describe("storage plans", () => {
  it("includes 1 GB and warns from 750 MB", () => {
    expect(storageState({}, 749 * MB)).toMatchObject({ limitBytes: GB, warn: false, full: false });
    expect(storageState({}, 750 * MB)).toMatchObject({ warn: true, full: false });
    expect(storageState({}, GB)).toMatchObject({ full: true });
  });

  it("adds the pack only while its subscription is live", () => {
    expect(storageState({ storagePackGb: 5, storageStatus: "active" }, 0).limitBytes).toBe(6 * GB);
    expect(storageState({ storagePackGb: 25, storageStatus: "past_due" }, 0).limitBytes).toBe(26 * GB);
    expect(storageState({ storagePackGb: 5, storageStatus: "canceled" }, 0).limitBytes).toBe(GB);
    expect(storageState({ storagePackGb: 7, storageStatus: "active" }, 0).limitBytes).toBe(GB);
  });

  it("formats sizes in decimal units", () => {
    expect(formatStorage(780 * MB)).toBe("780 MB");
    expect(formatStorage(1.25 * GB)).toBe("1,3 GB");
    expect(formatStorage(26 * GB)).toBe("26 GB");
  });
});

describe("storage limit", () => {
  it("refuses uploads that don't fit and points to the packs", async () => {
    used(990 * MB);
    expect(await storageLimitError({ id: "t1" }, 5 * MB)).toBeNull();
    expect(await storageLimitError({ id: "t1" }, 20 * MB)).toMatch(/No hay espacio suficiente: usas 990 MB de 1 GB.*4,99/);
    expect(await storageLimitError({ id: "t1", storagePackGb: 5, storageStatus: "active" }, 20 * MB)).toBeNull();
  });
});

describe("75% warning", () => {
  const tenant = { id: "t1", name: "Acme", slug: "acme", storagePackGb: 0, storageStatus: null, storageWarnedAt: null as Date | null };

  it("emails the admins once when the space passes 75%", async () => {
    m.prisma.tenant.findUnique.mockResolvedValue(tenant);
    used(760 * MB);
    await checkStorageWarning("t1");
    expect(m.prisma.tenant.updateMany).toHaveBeenCalledWith({ where: { id: "t1", storageWarnedAt: null }, data: { storageWarnedAt: expect.any(Date) } });
    expect(m.sendEmail).toHaveBeenCalledTimes(1);
    const mail = (m.sendEmail.mock.calls[0] as unknown as [{ to: string; subject: string; html: string; link: string }])[0];
    expect(mail.to).toBe("admin@acme.es");
    expect(mail.subject).toBe("Acme: has usado el 76% del espacio de documentos");
    expect(mail.link).toBe("https://www.noticrm.com/acme/settings/modules/docs");
    expect(mail.html).toContain("4,99");

    // Already warned (or another upload claimed it): no second email.
    vi.clearAllMocks();
    m.prisma.tenant.findUnique.mockResolvedValue({ ...tenant, storageWarnedAt: new Date() });
    await checkStorageWarning("t1");
    m.prisma.tenant.findUnique.mockResolvedValue(tenant);
    m.prisma.tenant.updateMany.mockResolvedValue({ count: 0 });
    await checkStorageWarning("t1");
    expect(m.sendEmail).not.toHaveBeenCalled();
  });

  it("re-arms the warning when usage drops below 75%", async () => {
    m.prisma.tenant.findUnique.mockResolvedValue({ ...tenant, storageWarnedAt: new Date() });
    used(100 * MB);
    await checkStorageWarning("t1");
    expect(m.prisma.tenant.update).toHaveBeenCalledWith({ where: { id: "t1" }, data: { storageWarnedAt: null } });
    expect(m.sendEmail).not.toHaveBeenCalled();
  });
});

describe("storage pack subscriptions", () => {
  const sub = (over: Record<string, unknown> = {}) => ({
    id: "sub_st",
    status: "active",
    customer: "cus_1",
    cancel_at: null,
    current_period_end: 1_800_000_000,
    metadata: { tenantId: "t1", kind: "storage", gb: "10" },
    items: { data: [{ id: "si_1", price: { id: "price_10", lookup_key: "noticrm_storage_10gb_v1" } }] },
    ...over,
  });
  const deliver = (type: string, object: unknown) => m.stripe.webhooks.constructEvent.mockReturnValueOnce({ id: "evt", type, data: { object } });
  const post = () => POST(new Request("https://app.test/api/stripe/webhook", { method: "POST", body: "{}", headers: { "stripe-signature": "t=1,v1=x" } }));

  beforeEach(() => {
    m.prisma.tenant.findUnique.mockImplementation(async ({ where }: { where: Record<string, string> }) =>
      where.id === "t1" ? { id: "t1", name: "Acme", slug: "acme", storageSubscriptionId: "sub_st", storagePackGb: 10, storageStatus: "active", storageWarnedAt: null } : null
    );
    used(0);
  });

  it("writes the pack onto the workspace without touching the plan", async () => {
    deliver("customer.subscription.updated", sub());
    expect((await post()).status).toBe(200);
    expect(m.prisma.tenant.update).toHaveBeenCalledWith({
      where: { id: "t1" },
      data: { storageSubscriptionId: "sub_st", storageStatus: "active", storagePackGb: 10, storageRenewsAt: new Date(1_800_000_000_000), storageCancelAt: null },
    });
    const calls = m.prisma.tenant.update.mock.calls as unknown as [{ data: Record<string, unknown> }][];
    expect(calls.some(([a]) => "stripeSubscriptionId" in a.data || "subscriptionStatus" in a.data)).toBe(false);
  });

  it("back to 1 GB when the pack ends, and checkout completions land on the pack", async () => {
    deliver("customer.subscription.deleted", sub({ status: "canceled" }));
    await post();
    expect(m.prisma.tenant.update).toHaveBeenCalledWith({
      where: { id: "t1" },
      data: { storageSubscriptionId: null, storageStatus: "canceled", storagePackGb: 0, storageRenewsAt: null, storageCancelAt: null },
    });

    vi.clearAllMocks();
    used(0);
    m.stripe.subscriptions.retrieve.mockResolvedValue(sub({ metadata: { tenantId: "t1", kind: "storage", gb: "5" }, items: { data: [{ id: "si", price: { id: "p5", lookup_key: "noticrm_storage_5gb_v1" } }] } }));
    deliver("checkout.session.completed", { metadata: { tenantId: "t1", kind: "storage" }, subscription: "sub_st", customer: "cus_1" });
    await post();
    expect(m.prisma.tenant.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ storagePackGb: 5 }) }));
    expect(m.prisma.tenant.update).not.toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ planTier: expect.anything() }) }));
  });

  it("a failed pack payment never marks the plan as past due", async () => {
    m.prisma.tenant.count.mockResolvedValue(1);
    deliver("invoice.payment_failed", { customer: "cus_1", subscription: "sub_st" });
    await post();
    expect(m.prisma.tenant.updateMany).not.toHaveBeenCalled();
  });

  it("an old pack ending doesn't wipe the current one", async () => {
    await applyStorageSubscription(sub({ id: "sub_old", status: "canceled" }) as never);
    expect(m.prisma.tenant.update).not.toHaveBeenCalled();
  });
});
