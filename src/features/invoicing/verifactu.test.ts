import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { composeAddress, isSpanishTaxId, normalizeTaxId, sha256, verificationFor, verificationString } from "./server";

// server.ts pulls in Prisma and the tenant/auth stack; the hash-chain helpers are pure (vi.mock is hoisted).
vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("@/lib/tenant", () => ({ ownerScope: vi.fn(() => ({})), isAdmin: vi.fn(() => true) }));

const base = {
  issuerTaxId: "b-12.345 678",
  fullNumber: "F2026-0001",
  issueDate: new Date("2026-03-10T10:00:00Z"),
  type: "ORDINARY",
  vatTotal: 42,
  total: 242,
  previousHash: null as string | null,
};

describe("normalizeTaxId / isSpanishTaxId", () => {
  it("uppercases and strips spaces, dots and dashes", () => {
    expect(normalizeTaxId(" b-12.345 678 ")).toBe("B12345678");
    expect(normalizeTaxId("es b12345678")).toBe("ESB12345678");
    expect(normalizeTaxId(null)).toBe("");
    expect(normalizeTaxId(undefined)).toBe("");
  });

  it.each([
    ["12345678Z", "NIF"],
    ["12.345.678-z", "NIF with punctuation"],
    ["X1234567L", "NIE"],
    ["Y1234567X", "NIE (Y)"],
    ["Z1234567R", "NIE (Z)"],
    ["B12345678", "CIF (numeric control)"],
    ["Q2826000H", "CIF (letter control)"],
    ["ESB12345678", "ES-prefixed CIF"],
    ["es 12345678z", "ES-prefixed NIF, lowercase"],
  ])("accepts %s (%s)", (v) => {
    expect(isSpanishTaxId(v)).toBe(true);
  });

  it.each<[string | null, string]>([
    ["", "empty"],
    [null, "null"],
    ["1234567Z", "NIF too short"],
    ["123456789", "NIF without letter"],
    ["X12345678", "NIE with 8 digits"],
    ["I1234567A", "CIF with invalid letter I"],
    ["O1234567A", "CIF with invalid letter O"],
    ["B1234567K", "CIF with control letter outside A–J"],
    ["FR12345678901", "foreign VAT id"],
    ["DE123456789", "German VAT id"],
  ])("rejects %s (%s)", (v) => {
    expect(isSpanishTaxId(v)).toBe(false);
  });
});

describe("verificationString", () => {
  it("serialises the record fields in a fixed order", () => {
    expect(verificationString(base)).toBe(
      "IDEmisorFactura=B12345678&NumSerieFactura=F2026-0001&FechaExpedicionFactura=10-03-2026&TipoFactura=F1&CuotaTotal=42.00&ImporteTotal=242.00&Huella="
    );
  });

  it("is deterministic and independent of the input object order", () => {
    const shuffled = { previousHash: null, total: 242, vatTotal: 42, type: "ORDINARY", issueDate: new Date(base.issueDate), fullNumber: "F2026-0001", issuerTaxId: "B12345678" };
    expect(verificationString(shuffled)).toBe(verificationString(base));
  });

  it("uses R1 for rectifying invoices and keeps the sign of negative amounts", () => {
    const s = verificationString({ ...base, type: "RECTIFYING", fullNumber: "R2026-0001", vatTotal: -4.41, total: -25.41 });
    expect(s).toContain("TipoFactura=R1");
    expect(s).toContain("CuotaTotal=-4.41&ImporteTotal=-25.41");
  });

  it("always prints two decimals", () => {
    const s = verificationString({ ...base, vatTotal: 0, total: 1234.5 });
    expect(s).toContain("CuotaTotal=0.00&ImporteTotal=1234.50");
  });

  it("includes the previous hash (Huella) to chain records", () => {
    expect(verificationString({ ...base, previousHash: "ABC123" }).endsWith("&Huella=ABC123")).toBe(true);
  });

  describe("FechaExpedicionFactura uses the Europe/Madrid calendar day", () => {
    it.each([
      // Winter (UTC+1)
      ["2026-01-15T22:59:59Z", "15-01-2026"],
      ["2026-01-15T23:00:00Z", "16-01-2026"],
      ["2026-01-15T23:30:00Z", "16-01-2026"],
      // Summer (UTC+2)
      ["2026-07-15T21:59:59Z", "15-07-2026"],
      ["2026-07-15T22:00:00Z", "16-07-2026"],
      // Year boundary
      ["2026-12-31T22:59:59Z", "31-12-2026"],
      ["2026-12-31T23:00:00Z", "01-01-2027"],
      // DST transition days (29 Mar 2026: +1 → +2; 25 Oct 2026: +2 → +1)
      ["2026-03-28T23:30:00Z", "29-03-2026"],
      ["2026-03-29T21:59:59Z", "29-03-2026"],
      ["2026-03-29T22:00:00Z", "30-03-2026"],
      ["2026-10-24T22:30:00Z", "25-10-2026"],
      ["2026-10-25T22:30:00Z", "25-10-2026"],
      ["2026-10-25T23:00:00Z", "26-10-2026"],
      // Midnight UTC is already the same day in Madrid
      ["2026-06-01T00:00:00Z", "01-06-2026"],
    ])("%s → %s", (iso, expected) => {
      expect(verificationString({ ...base, issueDate: new Date(iso) })).toContain(`FechaExpedicionFactura=${expected}&`);
    });
  });
});

describe("sha256", () => {
  it("returns the uppercase hex digest", () => {
    expect(sha256("abc")).toBe("BA7816BF8F01CFEA414140DE5DAE2223B00361A396177A9CB410FF61F20015AD");
    expect(sha256("")).toBe("E3B0C44298FC1C149AFBF4C8996FB92427AE41E4649B934CA495991B7852B855");
  });

  it("hashes the UTF-8 bytes", () => {
    expect(sha256("Señal €")).toBe(createHash("sha256").update(Buffer.from("Señal €", "utf8")).digest("hex").toUpperCase());
    expect(sha256("Señal €")).toMatch(/^[0-9A-F]{64}$/);
  });
});

describe("hash chain", () => {
  const chain = (records: Omit<typeof base, "previousHash">[]) => {
    let prev: string | null = null;
    return records.map((r) => {
      const hash = sha256(verificationString({ ...r, previousHash: prev }));
      const row = { ...r, previousHash: prev, hash };
      prev = hash;
      return row;
    });
  };

  const invoices = [
    { ...base, fullNumber: "F2026-0001" },
    { ...base, fullNumber: "F2026-0002", total: 121, vatTotal: 21 },
    { ...base, fullNumber: "R2026-0001", type: "RECTIFYING", total: -121, vatTotal: -21 },
  ];

  it("links each record to the previous hash and verifies end to end", () => {
    const rows = chain(invoices);
    expect(rows[0].previousHash).toBeNull();
    expect(rows[1].previousHash).toBe(rows[0].hash);
    expect(rows[2].previousHash).toBe(rows[1].hash);
    for (const r of rows) {
      const s = verificationFor(r);
      expect(s).not.toBeNull();
      expect(sha256(s!)).toBe(r.hash);
    }
  });

  it("detects tampering of a stored amount", () => {
    const rows = chain(invoices);
    const tampered = { ...rows[1], total: 1210 };
    expect(sha256(verificationFor(tampered)!)).not.toBe(rows[1].hash);
  });

  it("changing an earlier record changes every later hash", () => {
    const a = chain(invoices);
    const b = chain([{ ...invoices[0], total: 243 }, invoices[1], invoices[2]]);
    expect(b[0].hash).not.toBe(a[0].hash);
    expect(b[1].hash).not.toBe(a[1].hash);
    expect(b[2].hash).not.toBe(a[2].hash);
  });

  it("verificationFor returns null for records not yet sealed", () => {
    const r = chain(invoices)[0];
    expect(verificationFor({ ...r, hash: null })).toBeNull();
    expect(verificationFor({ ...r, issuerTaxId: null })).toBeNull();
    expect(verificationFor({ ...r, fullNumber: null })).toBeNull();
    expect(verificationFor({ ...r, issueDate: null })).toBeNull();
  });
});

describe("composeAddress", () => {
  it("joins the parts and adds the province when different from the city", () => {
    expect(composeAddress({ address: "Calle Mayor 1", zip: "28001", city: "Madrid", province: "Madrid", country: "España" })).toBe("Calle Mayor 1, 28001 Madrid, España");
    expect(composeAddress({ address: "Av. Diagonal 1", zip: "08960", city: "Sant Just Desvern", province: "Barcelona", country: "España" })).toBe(
      "Av. Diagonal 1, 08960 Sant Just Desvern (Barcelona), España"
    );
  });

  it("skips empty parts and returns null when nothing is left", () => {
    expect(composeAddress({ province: "Sevilla" })).toBe("(Sevilla)");
    expect(composeAddress({ address: "  ", city: null })).toBeNull();
    expect(composeAddress({})).toBeNull();
  });
});
