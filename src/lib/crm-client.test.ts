import { describe, expect, it } from "vitest";
import { compactMoney, ENTITY_LABEL, entityPath, formatMoney } from "./crm-client";
import { initialsOf } from "./initials";

describe("compactMoney (hand-built, ICU-independent)", () => {
  it.each<[number, string]>([
    [0, "0 €"],
    [999, "999 €"],
    [12.34, "12,3 €"],
    [1000, "1 mil €"],
    [1500, "1,5 mil €"],
    [51000, "51 mil €"],
    [51040, "51 mil €"],
    [51050, "51,1 mil €"],
    [999_000, "999 mil €"],
    [1_000_000, "1 M€"],
    [1_200_000, "1,2 M€"],
    [1_250_000, "1,3 M€"],
    [12_000_000, "12 M€"],
    [1_234_567_890, "1234,6 M€"],
    [-51000, "-51 mil €"],
    [-1_200_000, "-1,2 M€"],
  ])("%d → %s", (value, expected) => {
    expect(compactMoney(value)).toBe(expected);
  });

  it("never emits a trailing ',0' (the Node vs browser ICU difference it avoids)", () => {
    for (const v of [1000, 2000, 51000, 1_000_000, 3_000_000]) expect(compactMoney(v)).not.toMatch(/,0\b/);
  });

  it("uses regular spaces only (stable for hydration)", () => {
    expect(compactMoney(51000)).not.toMatch(/[  ]/);
  });

  it("uses the currency code for non-euro currencies", () => {
    expect(compactMoney(1050, "USD")).toBe("1,1 mil USD");
    expect(compactMoney(2_000_000, "GBP")).toBe("2 MGBP");
  });

  it("rolls over to the next unit when rounding reaches 1000", () => {
    expect(compactMoney(999_950)).toBe("1 M€");
    expect(compactMoney(999.95)).toBe("1 mil €");
    expect(compactMoney(-999_950)).toBe("-1 M€");
  });
});

describe("formatMoney", () => {
  const plain = (s: string) => s.replace(/[  ]/g, " ");

  it("formats whole euros in es-ES", () => {
    expect(plain(formatMoney(12345))).toBe("12.345 €");
    expect(plain(formatMoney(1234.5))).toBe("1235 €");
    expect(plain(formatMoney(-500))).toBe("-500 €");
    expect(plain(formatMoney(0))).toBe("0 €");
  });

  it("dashes nullish values", () => {
    expect(formatMoney(null)).toBe("—");
    expect(formatMoney(undefined)).toBe("—");
  });

  it("supports other currencies", () => {
    expect(plain(formatMoney(1000, "USD"))).toBe("1000 US$");
  });
});

describe("entityPath / ENTITY_LABEL", () => {
  it("builds tenant-scoped record URLs", () => {
    expect(entityPath("acme", "COMPANY", "c1")).toBe("/acme/companies/c1");
    expect(entityPath("acme", "PERSON", "p1")).toBe("/acme/people/p1");
    expect(entityPath("acme", "LEAD", "l1")).toBe("/acme/leads/l1");
    expect(ENTITY_LABEL).toEqual({ COMPANY: "Empresa", PERSON: "Persona", LEAD: "Oportunidad" });
  });
});

describe("initialsOf", () => {
  it.each<[string, string]>([
    ["Ana García", "AG"],
    ["ana garcía lópez", "AG"],
    ["Madonna", "M"],
    ["  Luis   Pérez  ", "LP"],
    ["Ángel Ñúñez", "ÁÑ"],
    ["", "?"],
    ["   ", "?"],
    ["élodie\tmartin", "ÉM"],
  ])("%j → %s", (name, expected) => {
    expect(initialsOf(name)).toBe(expected);
  });
});
