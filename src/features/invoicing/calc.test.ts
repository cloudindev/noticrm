import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  computeTotals,
  dateInput,
  displayStatus,
  docLabel,
  docNumber,
  formatFullNumber,
  fromCents,
  lineAmounts,
  money,
  round2,
  toCents,
  type CalcLine,
} from "./calc";

const line = (over: Partial<CalcLine> = {}): CalcLine => ({ quantity: 1, unitPrice: 0, discountPct: 0, vatRate: 21, ...over });

/** Intl uses NBSP / narrow NBSP before the currency symbol; normalise for readable assertions. */
const plain = (s: string) => s.replace(/[  ]/g, " ");

describe("toCents / round2 (half away from zero)", () => {
  it("rounds .5 cents away from zero despite binary float error", () => {
    // 1.005 * 100 === 100.49999999999999 in IEEE-754: a naive Math.round would give 100.
    expect(toCents(1.005)).toBe(101);
    expect(toCents(2.675)).toBe(268);
    expect(toCents(1.015)).toBe(102);
    expect(toCents(0.125)).toBe(13);
  });

  it("mirrors positive rounding for negative (rectifying) amounts", () => {
    expect(toCents(-1.005)).toBe(-101);
    expect(toCents(-0.125)).toBe(-13);
    expect(toCents(-2.675)).toBe(-268);
    // Math.round(-0.5) would be -0 (towards +∞); half-away gives -1 cent.
    expect(toCents(-0.005)).toBe(-1);
  });

  it("treats non-numeric input as zero and parses numeric strings", () => {
    expect(toCents(Number.NaN)).toBe(0);
    expect(toCents("abc" as unknown as number)).toBe(0);
    expect(toCents(undefined as unknown as number)).toBe(0);
    expect(toCents("12.345" as unknown as number)).toBe(1235);
  });

  it("round2 keeps two decimals with the same rule", () => {
    expect(round2(1.005)).toBe(1.01);
    expect(round2(-2.675)).toBe(-2.68);
    expect(round2(10)).toBe(10);
    expect(round2(0.1 + 0.2)).toBe(0.3);
    expect(fromCents(12345)).toBe(123.45);
  });
});

describe("lineAmounts", () => {
  it("multiplies quantity × exact unit price, rounding once to cents (no float drift)", () => {
    // 3 × 0.335 = 1.005 → 1.01 € (half away from zero), even though 3 * 0.335 * 100 is 100.49999… in floats.
    expect(lineAmounts(line({ quantity: 3, unitPrice: 0.335 }))).toEqual({ gross: 101, discount: 0, net: 101 });
    // Sub-cent unit prices (4 decimals) are not truncated to cents first: 1000 × 0.0125 = 12.50 €.
    expect(lineAmounts(line({ quantity: 1000, unitPrice: 0.0125 })).gross).toBe(1250);
    expect(lineAmounts(line({ quantity: 3, unitPrice: 19.99 })).gross).toBe(5997);
    expect(lineAmounts(line({ quantity: 0.3333, unitPrice: 0.0001 })).gross).toBe(0);
    expect(lineAmounts(line({ quantity: 2.5, unitPrice: 0.0002 })).gross).toBe(0); // 0.0005 € → 0.05 ¢ → 0
    expect(lineAmounts(line({ quantity: 1, unitPrice: 0.005 })).gross).toBe(1); // half a cent rounds away
  });

  it("is exact for negative quantities and very large amounts", () => {
    expect(lineAmounts(line({ quantity: -3, unitPrice: 0.335 })).gross).toBe(-101);
    expect(lineAmounts(line({ quantity: -1000, unitPrice: 0.0125 })).gross).toBe(-1250);
    expect(lineAmounts(line({ quantity: -3, unitPrice: 19.99 })).gross).toBe(-5997);
    expect(lineAmounts(line({ quantity: 3, unitPrice: -0.335 })).gross).toBe(-101);
    // 9 999 999.9999 × 999 999 999.9999 € would overflow 2^53 as a float product of scaled integers.
    expect(lineAmounts(line({ quantity: 1_000_000, unitPrice: 123_456.7891 })).gross).toBe(12_345_678_910_000);
  });

  it("supports fractional quantities", () => {
    // 1.5 × 1001 = 1501.5 → 1502
    expect(lineAmounts(line({ quantity: 1.5, unitPrice: 10.01 }))).toEqual({ gross: 1502, discount: 0, net: 1502 });
  });

  it("applies the discount percentage rounded per line", () => {
    expect(lineAmounts(line({ quantity: 1, unitPrice: 9.99, discountPct: 15 }))).toEqual({ gross: 999, discount: 150, net: 849 });
  });

  it("clamps the discount to 0–100 %", () => {
    expect(lineAmounts(line({ quantity: 1, unitPrice: 10, discountPct: 150 }))).toEqual({ gross: 1000, discount: 1000, net: 0 });
    expect(lineAmounts(line({ quantity: 1, unitPrice: 10, discountPct: -5 }))).toEqual({ gross: 1000, discount: 0, net: 1000 });
  });

  it("handles negative (rectifying) lines symmetrically", () => {
    expect(lineAmounts(line({ quantity: -1, unitPrice: 100, discountPct: 15 }))).toEqual({ gross: -10000, discount: -1500, net: -8500 });
    expect(lineAmounts(line({ quantity: 1, unitPrice: -100, discountPct: 15 }))).toEqual({ gross: -10000, discount: -1500, net: -8500 });
  });

  it("returns zeros for a 0 quantity or empty/invalid inputs", () => {
    expect(lineAmounts(line({ quantity: 0, unitPrice: 99.99, discountPct: 10 }))).toEqual({ gross: 0, discount: 0, net: 0 });
    expect(lineAmounts({ quantity: "" as unknown as number, unitPrice: 5, discountPct: 0, vatRate: 21 }).gross).toBe(0);
    expect(lineAmounts({ quantity: 2, unitPrice: "x" as unknown as number, discountPct: 0, vatRate: 21 }).gross).toBe(0);
  });

  it("accepts string-ish numbers coming from form inputs", () => {
    const l = { quantity: "2", unitPrice: "10.50", discountPct: "10", vatRate: "21" } as unknown as CalcLine;
    expect(lineAmounts(l)).toEqual({ gross: 2100, discount: 210, net: 1890 });
  });
});

describe("computeTotals", () => {
  it("returns an all-zero result for no lines", () => {
    expect(computeTotals([], 15)).toEqual({ subtotal: 0, discountTotal: 0, taxBase: 0, vatTotal: 0, irpfTotal: 0, total: 0, vatBreakdown: [] });
  });

  it("computes a simple 21 % invoice", () => {
    const t = computeTotals([line({ quantity: 2, unitPrice: 100 })], 0);
    expect(t).toEqual({
      subtotal: 200,
      discountTotal: 0,
      taxBase: 200,
      vatTotal: 42,
      irpfTotal: 0,
      total: 242,
      vatBreakdown: [{ rate: 21, base: 200, vat: 42 }],
    });
  });

  it("rounds VAT once per rate on the summed base, not per line", () => {
    // Two lines of 0.05 € at 10 %: per-line VAT would be 0.01 + 0.01; per-rate is round(0.01) = 0.01.
    const t = computeTotals([line({ unitPrice: 0.05, vatRate: 10 }), line({ unitPrice: 0.05, vatRate: 10 })], 0);
    expect(t.vatBreakdown).toEqual([{ rate: 10, base: 0.1, vat: 0.01 }]);
    expect(t.vatTotal).toBe(0.01);
    expect(t.total).toBe(0.11);

    // 3 × 0.05 € at 10 %: per-line rounding would give 3 × round(0.5¢) = 3¢; per rate round(1.5¢) = 2¢.
    const u = computeTotals([line({ unitPrice: 0.05, vatRate: 10 }), line({ unitPrice: 0.05, vatRate: 10 }), line({ unitPrice: 0.05, vatRate: 10 })], 0);
    expect(u.vatTotal).toBe(0.02);
  });

  it("builds a breakdown for mixed rates sorted by rate (desc), with discounts and IRPF", () => {
    const t = computeTotals(
      [
        line({ quantity: 2, unitPrice: 100, discountPct: 10, vatRate: 21 }),
        line({ quantity: 1, unitPrice: 50, vatRate: 10 }),
        line({ quantity: 3, unitPrice: 9.99, vatRate: 4 }),
        line({ quantity: 1, unitPrice: 20, vatRate: 0 }),
      ],
      15
    );
    expect(t).toEqual({
      subtotal: 299.97,
      discountTotal: 20,
      taxBase: 279.97,
      vatTotal: 44,
      // IRPF is withheld on the whole tax base: 15 % × 279.97 = 41.9955 → 42.00
      irpfTotal: 42,
      total: 281.97,
      vatBreakdown: [
        { rate: 21, base: 180, vat: 37.8 },
        { rate: 10, base: 50, vat: 5 },
        { rate: 4, base: 29.97, vat: 1.2 },
        { rate: 0, base: 20, vat: 0 },
      ],
    });
  });

  it("merges lines with the same rate into one breakdown row", () => {
    const t = computeTotals([line({ unitPrice: 10, vatRate: 21 }), line({ unitPrice: 5, vatRate: 10 }), line({ unitPrice: 20, vatRate: 21 })], 0);
    expect(t.vatBreakdown).toEqual([
      { rate: 21, base: 30, vat: 6.3 },
      { rate: 10, base: 5, vat: 0.5 },
    ]);
  });

  it("produces negative totals for a rectifying invoice, mirroring the original", () => {
    const lines = [line({ quantity: 2, unitPrice: 100, discountPct: 10 }), line({ quantity: 1, unitPrice: 0.05, vatRate: 10 })];
    const original = computeTotals(lines, 15);
    const rectifying = computeTotals(
      lines.map((l) => ({ ...l, quantity: -l.quantity })),
      15
    );
    expect(rectifying.total).toBe(-original.total);
    expect(rectifying.vatTotal).toBe(-original.vatTotal);
    expect(rectifying.irpfTotal).toBe(-original.irpfTotal);
    expect(rectifying.taxBase).toBe(-original.taxBase);
    expect(rectifying.vatBreakdown).toEqual(original.vatBreakdown.map((b) => ({ rate: b.rate, base: -b.base, vat: -b.vat })));
  });

  it("nets positive and negative lines (credit line on an invoice)", () => {
    const t = computeTotals([line({ quantity: 1, unitPrice: 100 }), line({ quantity: -1, unitPrice: 30 })], 0);
    expect(t.subtotal).toBe(70);
    expect(t.vatTotal).toBe(14.7);
    expect(t.total).toBe(84.7);
  });

  it("subtracts IRPF and rounds it half away from zero", () => {
    // base 0.50 × 7 % = 0.035 € (3.5 cents) → 0.04
    const t = computeTotals([line({ unitPrice: 0.5, vatRate: 0 })], 7);
    expect(t.irpfTotal).toBe(0.04);
    expect(t.total).toBe(0.46);
  });

  it("accepts string-ish VAT and IRPF rates", () => {
    const t = computeTotals([{ quantity: "2", unitPrice: "10.5", discountPct: "", vatRate: "21" } as unknown as CalcLine], "7" as unknown as number);
    expect(t).toMatchObject({ subtotal: 21, taxBase: 21, vatTotal: 4.41, irpfTotal: 1.47, total: 23.94 });
    expect(t.vatBreakdown).toEqual([{ rate: 21, base: 21, vat: 4.41 }]);
  });

  it("treats an invalid VAT rate as 0 % and an invalid IRPF rate as no withholding", () => {
    const t = computeTotals([line({ unitPrice: 10, vatRate: Number.NaN })], Number.NaN);
    expect(t.vatBreakdown).toEqual([{ rate: 0, base: 10, vat: 0 }]);
    expect(t.irpfTotal).toBe(0);
    expect(t.total).toBe(10);
  });

  it("keeps total = taxBase + vat − irpf exactly in cents for many lines", () => {
    const lines = Array.from({ length: 50 }, (_, i) => line({ quantity: (i % 7) + 0.25, unitPrice: 1.13 * (i + 1), discountPct: i % 3 === 0 ? 12.5 : 0, vatRate: [21, 10, 4, 0][i % 4] }));
    const t = computeTotals(lines, 15);
    const cents = (n: number) => Math.round(n * 100);
    expect(cents(t.total)).toBe(cents(t.taxBase) + cents(t.vatTotal) - cents(t.irpfTotal));
    expect(cents(t.taxBase)).toBe(cents(t.subtotal) - cents(t.discountTotal));
    expect(cents(t.vatTotal)).toBe(t.vatBreakdown.reduce((s, b) => s + cents(b.vat), 0));
    for (const v of [t.subtotal, t.discountTotal, t.taxBase, t.vatTotal, t.irpfTotal, t.total]) {
      expect(Number.isInteger(cents(v)) && Math.abs(v * 100 - cents(v)) < 1e-6).toBe(true);
    }
  });
});

describe("displayStatus", () => {
  // Due dates are compared as Europe/Madrid calendar days, whatever the process TZ (UTC on
  // Vercel/CI, CET in the browser). Explicit UTC instants keep these tests TZ-independent.
  const NOW = new Date("2026-06-15T10:00:00Z"); // 15 Jun 2026, 12:00 in Madrid (CEST, UTC+2)

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("marks an issued invoice overdue once its due date is before today", () => {
    expect(displayStatus({ kind: "INVOICE", status: "ISSUED", dueDate: new Date("2026-06-14T21:59:00Z"), total: 100 })).toBe("OVERDUE"); // 23:59 Madrid, 14 Jun
    expect(displayStatus({ kind: "INVOICE", status: "ISSUED", dueDate: "2026-06-14T12:00:00.000Z" })).toBe("OVERDUE");
  });

  it("is not overdue on the due date itself or later", () => {
    expect(displayStatus({ kind: "INVOICE", status: "ISSUED", dueDate: new Date("2026-06-14T22:00:00Z"), total: 100 })).toBe("ISSUED"); // 00:00 Madrid, 15 Jun
    expect(displayStatus({ kind: "INVOICE", status: "ISSUED", dueDate: new Date("2026-06-20T12:00:00Z"), total: 100 })).toBe("ISSUED");
  });

  it("flips to overdue at midnight in Madrid, not at midnight UTC", () => {
    const d = { kind: "INVOICE", status: "ISSUED", dueDate: new Date("2026-06-15T12:00:00Z"), total: 50 };
    expect(displayStatus(d)).toBe("ISSUED");
    vi.setSystemTime(new Date("2026-06-15T21:59:59Z")); // 23:59:59 Madrid, still the 15th
    expect(displayStatus(d)).toBe("ISSUED");
    vi.setSystemTime(new Date("2026-06-15T22:00:01Z")); // 00:00:01 Madrid on the 16th (still the 15th in UTC)
    expect(displayStatus(d)).toBe("OVERDUE");
  });

  it("uses the Madrid day in winter time too (UTC+1)", () => {
    const d = { kind: "INVOICE", status: "ISSUED", dueDate: "2026-12-01T12:00:00.000Z", total: 50 };
    vi.setSystemTime(new Date("2026-12-01T22:59:00Z")); // 23:59 Madrid, 1 Dec
    expect(displayStatus(d)).toBe("ISSUED");
    vi.setSystemTime(new Date("2026-12-01T23:30:00Z")); // 00:30 Madrid, 2 Dec
    expect(displayStatus(d)).toBe("OVERDUE");
  });

  it("never marks negative or zero (rectifying) invoices as overdue", () => {
    const past = new Date("2026-01-01T12:00:00Z");
    expect(displayStatus({ kind: "INVOICE", status: "ISSUED", dueDate: past, total: -121 })).toBe("ISSUED");
    expect(displayStatus({ kind: "INVOICE", status: "ISSUED", dueDate: past, total: 0 })).toBe("ISSUED");
  });

  it("only applies to ISSUED invoices with a due date", () => {
    const past = new Date("2026-01-01T12:00:00Z");
    for (const status of ["DRAFT", "PAID", "CANCELLED"]) {
      expect(displayStatus({ kind: "INVOICE", status, dueDate: past, total: 10 })).toBe(status);
    }
    expect(displayStatus({ kind: "INVOICE", status: "ISSUED", dueDate: null, total: 10 })).toBe("ISSUED");
    expect(displayStatus({ kind: "INVOICE", status: "ISSUED", total: 10 })).toBe("ISSUED");
  });

  it("marks a sent quote expired once validUntil is before today", () => {
    expect(displayStatus({ kind: "QUOTE", status: "SENT", validUntil: new Date("2026-06-14T12:00:00Z") })).toBe("EXPIRED");
    expect(displayStatus({ kind: "QUOTE", status: "SENT", validUntil: new Date("2026-06-15T12:00:00Z") })).toBe("SENT");
    expect(displayStatus({ kind: "QUOTE", status: "SENT", validUntil: null })).toBe("SENT");
    for (const status of ["DRAFT", "ACCEPTED", "REJECTED", "INVOICED"]) {
      expect(displayStatus({ kind: "QUOTE", status, validUntil: new Date("2026-01-01T12:00:00Z") })).toBe(status);
    }
  });

  it("does not mix up invoice and quote dates", () => {
    const past = new Date("2026-01-01T12:00:00Z");
    expect(displayStatus({ kind: "QUOTE", status: "SENT", dueDate: past })).toBe("SENT");
    expect(displayStatus({ kind: "INVOICE", status: "ISSUED", validUntil: past, total: 10 })).toBe("ISSUED");
  });
});

describe("numbering and labels", () => {
  it("formatFullNumber pads to 4 digits and keeps larger numbers intact", () => {
    expect(formatFullNumber("F", 2026, 1)).toBe("F2026-0001");
    expect(formatFullNumber("P", 2026, 42)).toBe("P2026-0042");
    expect(formatFullNumber("R", 2027, 9999)).toBe("R2027-9999");
    expect(formatFullNumber("F", 2026, 12345)).toBe("F2026-12345");
    expect(formatFullNumber("", 2026, 7)).toBe("2026-0007");
  });

  it("docLabel / docNumber", () => {
    expect(docLabel({ kind: "QUOTE" })).toBe("Presupuesto");
    expect(docLabel({ kind: "INVOICE", type: "RECTIFYING" })).toBe("Factura rectificativa");
    expect(docLabel({ kind: "INVOICE", type: "ORDINARY" })).toBe("Factura");
    expect(docLabel({ kind: "INVOICE", type: null })).toBe("Factura");
    expect(docNumber({ fullNumber: "F2026-0001" })).toBe("F2026-0001");
    expect(docNumber({ fullNumber: null })).toBe("Borrador");
    expect(docNumber({})).toBe("Borrador");
  });

  it("money formats euros in es-ES and dashes nullish values", () => {
    // Thousands are always grouped (es-ES CLDR would print "1234,50 €" for 4-digit amounts).
    expect(plain(money(1234.5))).toBe("1.234,50 €");
    expect(plain(money(-3333.31))).toBe("-3.333,31 €");
    expect(plain(money(12345.678))).toBe("12.345,68 €");
    expect(plain(money(-12.3))).toBe("-12,30 €");
    expect(money(null)).toBe("—");
    expect(money(undefined)).toBe("—");
    expect(plain(money(0))).toBe("0,00 €");
  });

  it("dateInput returns the Madrid yyyy-mm-dd (the day fmtDate shows) or empty for invalid dates", () => {
    expect(dateInput("2026-03-05T10:00:00.000Z")).toBe("2026-03-05");
    expect(dateInput("2026-12-30T23:30:00.000Z")).toBe("2026-12-31"); // 00:30 in Madrid
    expect(dateInput(null)).toBe("");
    expect(dateInput("not a date")).toBe("");
  });
});
