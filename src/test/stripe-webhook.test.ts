import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => {
  const tenant = {
    findUnique: vi.fn(),
    update: vi.fn(async () => ({})),
    updateMany: vi.fn(async () => ({ count: 1 })),
    count: vi.fn(async () => 0),
    delete: vi.fn(),
    deleteMany: vi.fn(),
  };
  const stripe = {
    webhooks: { constructEvent: vi.fn() },
    subscriptions: { retrieve: vi.fn() },
  };
  return { tenant, stripe, getStripe: vi.fn(() => stripe as unknown) };
});

vi.mock("@/lib/prisma", () => ({ prisma: { tenant: m.tenant } }));
vi.mock("@/lib/stripe", () => ({ getStripe: m.getStripe }));

import { POST } from "@/app/api/stripe/webhook/route";

const PERIOD_END = 1_800_000_000; // seconds

const sub = (over: Record<string, unknown> = {}) => ({
  id: "sub_1",
  object: "subscription",
  status: "active",
  customer: "cus_1",
  metadata: { tenantId: "t1" },
  current_period_end: PERIOD_END,
  items: { data: [{ price: { id: "price_1" } }] },
  ...over,
});

const event = (type: string, object: unknown) => ({ id: "evt_1", type, data: { object } });

const post = (body = "{}", signature: string | null = "t=1,v1=sig") =>
  POST(new Request("https://app.test/api/stripe/webhook", { method: "POST", body, headers: signature ? { "stripe-signature": signature } : {} }));

/** Makes constructEvent "verify" and return the given event. */
const deliver = (e: unknown) => m.stripe.webhooks.constructEvent.mockReturnValueOnce(e);

const updatedData = () => (m.tenant.update.mock.calls.at(-1) as unknown as [{ where: { id: string }; data: Record<string, unknown> }])[0];

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_dummy");
  m.getStripe.mockImplementation(() => m.stripe);
  m.tenant.findUnique.mockImplementation(async ({ where }: { where: Record<string, string> }) =>
    where.id === "t1" || where.stripeSubscriptionId === "sub_1" || where.stripeCustomerId === "cus_1" ? { id: "t1", stripeSubscriptionId: "sub_1" } : null
  );
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("request validation", () => {
  it("503 when Stripe is not configured", async () => {
    m.getStripe.mockReturnValueOnce(null);
    expect((await post()).status).toBe(503);
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "");
    expect((await post()).status).toBe(503);
  });

  it("400 without a signature header", async () => {
    const res = await post("{}", null);
    expect(res.status).toBe(400);
    expect(m.stripe.webhooks.constructEvent).not.toHaveBeenCalled();
  });

  it("400 on a bad signature and touches nothing", async () => {
    m.stripe.webhooks.constructEvent.mockImplementationOnce(() => {
      throw new Error("No signatures found matching the expected signature for payload");
    });
    const res = await post('{"type":"customer.subscription.deleted"}', "t=1,v1=forged");
    expect(res.status).toBe(400);
    expect(await res.text()).toBe("Firma de webhook no válida");
    expect(m.tenant.update).not.toHaveBeenCalled();
    expect(m.tenant.updateMany).not.toHaveBeenCalled();
  });

  it("verifies the raw body with the signature and secret", async () => {
    deliver(event("ping", {}));
    await post('{"raw":true}', "t=1,v1=abc");
    expect(m.stripe.webhooks.constructEvent).toHaveBeenCalledWith('{"raw":true}', "t=1,v1=abc", "whsec_dummy");
  });

  it("acknowledges unhandled event types with 200", async () => {
    deliver(event("customer.created", { id: "cus_1" }));
    expect((await post()).status).toBe(200);
    expect(m.tenant.update).not.toHaveBeenCalled();
  });

  it("500 when processing fails so Stripe retries", async () => {
    deliver(event("customer.subscription.updated", sub()));
    m.tenant.update.mockRejectedValueOnce(new Error("db down"));
    expect((await post()).status).toBe(500);
  });
});

describe("customer.subscription.deleted", () => {
  it("never deletes the tenant: it goes back to TRIAL with status canceled", async () => {
    deliver(event("customer.subscription.deleted", sub({ status: "canceled" })));
    expect((await post()).status).toBe(200);
    expect(m.tenant.delete).not.toHaveBeenCalled();
    expect(m.tenant.deleteMany).not.toHaveBeenCalled();
    expect(updatedData()).toEqual({
      where: { id: "t1" },
      data: { subscriptionStatus: "canceled", stripeSubscriptionId: null, stripePriceId: null, stripeCurrentPeriodEnd: null, planTier: "TRIAL" },
    });
  });

  it("ignores the deletion of an older subscription when the tenant has a newer one", async () => {
    m.tenant.findUnique.mockResolvedValue({ id: "t1", stripeSubscriptionId: "sub_new" });
    deliver(event("customer.subscription.deleted", sub({ id: "sub_old", status: "canceled" })));
    expect((await post()).status).toBe(200);
    expect(m.tenant.update).not.toHaveBeenCalled();
  });

  it("is a no-op for unknown workspaces", async () => {
    m.tenant.findUnique.mockResolvedValue(null);
    deliver(event("customer.subscription.deleted", sub({ id: "sub_x", customer: "cus_x", metadata: {} })));
    expect((await post()).status).toBe(200);
    expect(m.tenant.update).not.toHaveBeenCalled();
  });
});

describe("invoice.payment_failed", () => {
  it("marks subscribed workspaces of that customer past_due", async () => {
    deliver(event("invoice.payment_failed", { id: "in_1", customer: "cus_1" }));
    expect((await post()).status).toBe(200);
    expect(m.tenant.updateMany).toHaveBeenCalledWith({
      where: { stripeCustomerId: "cus_1", stripeSubscriptionId: { not: null } },
      data: { subscriptionStatus: "past_due" },
    });
  });

  it("accepts an expanded customer object", async () => {
    deliver(event("invoice.payment_failed", { id: "in_1", customer: { id: "cus_1", object: "customer" } }));
    await post();
    expect(m.tenant.updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ stripeCustomerId: "cus_1" }) }));
  });

  it("does nothing without a customer", async () => {
    deliver(event("invoice.payment_failed", { id: "in_1", customer: null }));
    expect((await post()).status).toBe(200);
    expect(m.tenant.updateMany).not.toHaveBeenCalled();
  });
});

describe("customer.subscription.created / updated", () => {
  it("stores the subscription fields and marks the tier PRO", async () => {
    deliver(event("customer.subscription.updated", sub()));
    await post();
    expect(updatedData()).toEqual({
      where: { id: "t1" },
      data: {
        stripeSubscriptionId: "sub_1",
        stripePriceId: "price_1",
        stripeCurrentPeriodEnd: new Date(PERIOD_END * 1000),
        subscriptionStatus: "active",
        planTier: "PRO",
      },
    });
  });

  it("reads current_period_end from the item on newer API versions", async () => {
    deliver(event("customer.subscription.created", sub({ current_period_end: undefined, items: { data: [{ price: { id: "price_2" }, current_period_end: PERIOD_END + 60 }] } })));
    await post();
    expect(updatedData().data).toMatchObject({ stripePriceId: "price_2", stripeCurrentPeriodEnd: new Date((PERIOD_END + 60) * 1000) });
  });

  it.each([
    ["trialing", "PRO"],
    ["past_due", "PRO"],
    ["unpaid", "TRIAL"],
    ["incomplete", "TRIAL"],
  ])("status %s → tier %s", async (status, tier) => {
    deliver(event("customer.subscription.updated", sub({ status })));
    await post();
    expect(updatedData().data).toMatchObject({ subscriptionStatus: status, planTier: tier });
  });

  it("ignores a non-live update for an older subscription", async () => {
    m.tenant.findUnique.mockResolvedValue({ id: "t1", stripeSubscriptionId: "sub_new" });
    deliver(event("customer.subscription.updated", sub({ id: "sub_old", status: "incomplete_expired" })));
    await post();
    expect(m.tenant.update).not.toHaveBeenCalled();
  });

  it("finds the tenant by metadata, then subscription id, then customer", async () => {
    m.tenant.findUnique.mockReset();
    m.tenant.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce(null).mockResolvedValueOnce({ id: "t9", stripeSubscriptionId: null });
    deliver(event("customer.subscription.updated", sub({ metadata: { tenantId: "t_gone" } })));
    await post();
    const wheres = m.tenant.findUnique.mock.calls.map((c) => (c[0] as { where: unknown }).where);
    expect(wheres).toEqual([{ id: "t_gone" }, { stripeSubscriptionId: "sub_1" }, { stripeCustomerId: "cus_1" }]);
    expect(updatedData().where).toEqual({ id: "t9" });
  });
});

describe("checkout.session.completed", () => {
  it("retrieves the subscription and links customer + subscription to the tenant", async () => {
    m.stripe.subscriptions.retrieve.mockResolvedValueOnce(sub());
    deliver(event("checkout.session.completed", { id: "cs_1", subscription: "sub_1", customer: "cus_1", metadata: { tenantId: "t1" } }));
    expect((await post()).status).toBe(200);
    expect(m.stripe.subscriptions.retrieve).toHaveBeenCalledWith("sub_1");
    expect(updatedData()).toEqual({
      where: { id: "t1" },
      data: expect.objectContaining({ stripeCustomerId: "cus_1", stripeSubscriptionId: "sub_1", subscriptionStatus: "active", planTier: "PRO" }),
    });
  });

  it("skips sessions without a subscription or tenant", async () => {
    deliver(event("checkout.session.completed", { id: "cs_1", subscription: null, metadata: { tenantId: "t1" } }));
    await post();
    deliver(event("checkout.session.completed", { id: "cs_2", subscription: "sub_1", metadata: {} }));
    await post();
    expect(m.stripe.subscriptions.retrieve).not.toHaveBeenCalled();
    expect(m.tenant.update).not.toHaveBeenCalled();
  });
});
