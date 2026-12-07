import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { billingState, formatEuros, MIN_SEAT_PRICE, monthlyTotal, PLAN, PRICE_TIERS, seatPrice, STATUS_LABEL, tierDiscount, tierLabel, TRIAL_DAYS, trialEndFor, type BillingTenant } from "./plans";

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date("2026-06-15T12:00:00Z");
const daysFromNow = (d: number) => new Date(NOW.getTime() + d * DAY);

const tenant = (over: Partial<BillingTenant> = {}): BillingTenant => ({ createdAt: daysFromNow(-1), ...over });

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});
afterEach(() => {
  vi.useRealTimers();
});

describe("trialEndFor", () => {
  it("is 14 days after creation for rows without trialEndsAt", () => {
    expect(TRIAL_DAYS).toBe(14);
    expect(trialEndFor({ createdAt: "2026-06-01T00:00:00.000Z" }).toISOString()).toBe("2026-06-15T00:00:00.000Z");
    expect(trialEndFor({ createdAt: new Date("2026-06-01T00:00:00Z"), trialEndsAt: null }).toISOString()).toBe("2026-06-15T00:00:00.000Z");
  });

  it("prefers an explicit trialEndsAt (Date or ISO string)", () => {
    expect(trialEndFor({ createdAt: "2026-06-01T00:00:00Z", trialEndsAt: "2026-07-01T00:00:00Z" }).toISOString()).toBe("2026-07-01T00:00:00.000Z");
  });
});

describe("billingState", () => {
  it("uses the real clock when no `now` is passed", () => {
    expect(billingState(tenant()).status).toBe("trialing");
    vi.setSystemTime(daysFromNow(30));
    expect(billingState(tenant()).status).toBe("expired");
  });

  describe("trialing", () => {
    it("a fresh workspace is trialing, writable, unsubscribed", () => {
      const s = billingState({ createdAt: NOW });
      expect(s).toMatchObject({ status: "trialing", subscribed: false, readOnly: false, trialDaysLeft: 14, renewsAt: null, seats: 1, monthlyTotal: PLAN.price, seatPrice: PLAN.price });
    });

    it("rounds trialDaysLeft up to whole days", () => {
      expect(billingState(tenant({ trialEndsAt: daysFromNow(3) })).trialDaysLeft).toBe(3);
      expect(billingState(tenant({ trialEndsAt: daysFromNow(2.01) })).trialDaysLeft).toBe(3);
      expect(billingState(tenant({ trialEndsAt: new Date(NOW.getTime() + 60_000) })).trialDaysLeft).toBe(1);
    });

    it("expires exactly at trialEndsAt", () => {
      const end = new Date(NOW.getTime() + 1000);
      expect(billingState(tenant({ trialEndsAt: end })).status).toBe("trialing");
      expect(billingState(tenant({ trialEndsAt: end }), { now: end }).status).toBe("expired");
      expect(billingState(tenant({ trialEndsAt: end }), { now: new Date(end.getTime() - 1) }).status).toBe("trialing");
    });

    it("ignores the Stripe period end while trialing without a subscription", () => {
      expect(billingState(tenant({ stripeCurrentPeriodEnd: daysFromNow(20) })).renewsAt).toBeNull();
    });
  });

  describe("expired", () => {
    it("is read-only with no days left once the trial is over", () => {
      const s = billingState(tenant({ createdAt: daysFromNow(-20) }));
      expect(s).toMatchObject({ status: "expired", subscribed: false, readOnly: true, trialDaysLeft: 0, renewsAt: null });
    });

    it.each(["canceled", "unpaid", "incomplete", "incomplete_expired", "paused"])("a %s subscription after the trial is expired", (subscriptionStatus) => {
      const s = billingState(tenant({ createdAt: daysFromNow(-60), subscriptionStatus, stripeSubscriptionId: "sub_1", planTier: "PRO" }));
      expect(s.status).toBe("expired");
      expect(s.readOnly).toBe(true);
    });

    it("a canceled subscription inside the trial window falls back to trialing", () => {
      const s = billingState(tenant({ subscriptionStatus: "canceled", trialEndsAt: daysFromNow(5) }));
      expect(s.status).toBe("trialing");
      expect(s.readOnly).toBe(false);
      expect(s.trialDaysLeft).toBe(5);
    });
  });

  describe("active", () => {
    it.each(["active", "trialing"])("Stripe status %s is active and writable even after the app trial", (subscriptionStatus) => {
      const renew = daysFromNow(10);
      const s = billingState(tenant({ createdAt: daysFromNow(-90), subscriptionStatus, stripeSubscriptionId: "sub_1", stripeCurrentPeriodEnd: renew.toISOString() }));
      expect(s).toMatchObject({ status: "active", subscribed: true, readOnly: false, trialDaysLeft: 0 });
      expect(s.renewsAt?.toISOString()).toBe(renew.toISOString());
    });

    it("bills per seat (minimum 1)", () => {
      const t = tenant({ subscriptionStatus: "active" });
      expect(billingState(t, { seats: 5 })).toMatchObject({ seats: 5, seatPrice: 41, monthlyTotal: 205 });
      expect(billingState(t, { seats: 0 })).toMatchObject({ seats: 1, monthlyTotal: PLAN.price });
      expect(billingState(t, { seats: -3 }).seats).toBe(1);
    });
  });

  describe("past_due", () => {
    it("stays writable and subscribed, even after the trial", () => {
      const s = billingState(tenant({ createdAt: daysFromNow(-90), subscriptionStatus: "past_due", stripeSubscriptionId: "sub_1", stripeCurrentPeriodEnd: daysFromNow(-1) }));
      expect(s).toMatchObject({ status: "past_due", subscribed: true, readOnly: false, trialDaysLeft: 0 });
      expect(s.renewsAt).toEqual(daysFromNow(-1));
    });
  });

  describe("legacy rows (no subscriptionStatus)", () => {
    it("a subscription id with a paid tier counts as active", () => {
      for (const planTier of ["SOLO", "TEAM", "PRO", "UNLIMITED"]) {
        const s = billingState(tenant({ createdAt: daysFromNow(-400), stripeSubscriptionId: "sub_legacy", planTier }));
        expect(s.status).toBe("active");
        expect(s.readOnly).toBe(false);
      }
    });

    it("needs both the subscription id and a non-TRIAL tier", () => {
      const old = daysFromNow(-400);
      expect(billingState(tenant({ createdAt: old, stripeSubscriptionId: "sub_legacy", planTier: "TRIAL" })).status).toBe("expired");
      expect(billingState(tenant({ createdAt: old, stripeSubscriptionId: null, planTier: "PRO" })).status).toBe("expired");
      expect(billingState(tenant({ createdAt: old, stripeSubscriptionId: "sub_legacy", planTier: null })).status).toBe("expired");
    });

    it("an explicit non-paid status overrides the legacy tier", () => {
      const s = billingState(tenant({ createdAt: daysFromNow(-400), subscriptionStatus: "canceled", stripeSubscriptionId: "sub_legacy", planTier: "PRO" }));
      expect(s.status).toBe("expired");
    });
  });
});

describe("labels", () => {
  it("has a label for every status", () => {
    expect(STATUS_LABEL).toEqual({ trialing: "Prueba gratuita", active: "Activa", past_due: "Pago pendiente", expired: "Prueba finalizada" });
  });

  it("formatEuros prints whole euros in es-ES", () => {
    const plain = (s: string) => s.replace(/[  ]/g, " ");
    expect(plain(formatEuros(49))).toBe("49 €");
    expect(plain(formatEuros(4900))).toBe("4900 €");
    expect(plain(formatEuros(49000))).toBe("49.000 €");
    expect(plain(formatEuros(49.6))).toBe("50 €");
  });

  it("the plan's Stripe amount matches its euro price", () => {
    expect(PLAN.unitAmount).toBe(PLAN.price * 100);
  });
});

describe("volume price tiers", () => {
  it("charges every seat at the price of the workspace's tier", () => {
    expect([1, 2, 3, 5, 6, 10, 11, 40].map(seatPrice)).toEqual([49, 49, 41, 41, 39, 39, 35, 35]);
    expect(monthlyTotal(2)).toBe(98);
    expect(monthlyTotal(3)).toBe(123);
    expect(monthlyTotal(10)).toBe(390);
    expect(monthlyTotal(11)).toBe(385);
    expect(monthlyTotal(0)).toBe(49);
  });

  it("labels tiers and their discount against the base price", () => {
    expect(PRICE_TIERS.map((_, i) => tierLabel(i))).toEqual(["1–2 usuarios", "3–5 usuarios", "6–10 usuarios", "Más de 10 usuarios"]);
    expect(PRICE_TIERS.map((_, i) => tierDiscount(i))).toEqual([0, 16, 20, 29]);
    expect(MIN_SEAT_PRICE).toBe(35);
  });

  it("has contiguous, increasing tiers ending in an open one with decreasing prices", () => {
    const bounds = PRICE_TIERS.map((t) => t.upTo);
    expect(bounds.at(-1)).toBeNull();
    for (let i = 1; i < PRICE_TIERS.length - 1; i++) expect(bounds[i]!).toBeGreaterThan(bounds[i - 1]!);
    for (let i = 1; i < PRICE_TIERS.length; i++) expect(PRICE_TIERS[i].price).toBeLessThan(PRICE_TIERS[i - 1].price);
    expect(PRICE_TIERS[0].price).toBe(PLAN.price);
  });
});
