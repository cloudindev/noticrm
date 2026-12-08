import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "@prisma/client";

const m = vi.hoisted(() => ({
  prisma: {
    platformInvoice: { findUnique: vi.fn(), findMany: vi.fn(async () => []), aggregate: vi.fn(), create: vi.fn() },
    tenant: { findUnique: vi.fn(async (): Promise<{ id: string } | null> => ({ id: "t1" })) },
    $transaction: vi.fn(),
  },
}));
vi.mock("@/lib/prisma", () => ({ prisma: m.prisma }));

import { buildPlatformInvoice, NOTE_NOT_SUBJECT, NOTE_REVERSE_CHARGE } from "@/features/platform-billing/invoice";
import { issuePlatformInvoice } from "@/features/platform-billing/server";
import { renderPlatformInvoicePdf } from "@/features/platform-billing/pdf";

const T0 = 1_796_000_000; // seconds
const base = {
  id: "in_1",
  status: "paid",
  customer: "cus_1",
  currency: "eur",
  created: T0,
  status_transitions: { paid_at: T0 + 60 },
  customer_name: "Spacio Soluciones S.L.",
  customer_email: "admin@spacio.es",
  customer_address: { line1: "Calle Uría 10", postal_code: "33003", city: "Oviedo", state: "Asturias", country: "ES" },
  customer_tax_ids: [{ type: "es_cif", value: "B12345678" }],
};
const seatLine = (over: Record<string, unknown> = {}) => ({ amount: 16400, quantity: 4, period: { start: T0, end: T0 + 30 * 86400 }, price: { lookup_key: "noticrm_seat_volume_v1" }, proration: false, ...over });

describe("building the invoice from Stripe", () => {
  it("Spanish customer: base, 21 % IVA on top and total as charged", () => {
    const inv = buildPlatformInvoice({ ...base, subtotal: 16400, tax: 3444, total: 19844, lines: { data: [seatLine()] } })!;
    expect(inv).toMatchObject({ kind: "plan", subtotalCents: 16400, taxBaseCents: 16400, vatRate: 21, vatCents: 3444, totalCents: 19844, taxNote: null, customerTaxId: "B12345678", customerCountry: "ES" });
    expect(inv.lines).toEqual([{ description: expect.stringMatching(/^NotiCRM · plan por usuario \(/), quantity: 4, unitCents: 4100, amountCents: 16400 }]);
    expect(inv.customerAddress).toBe("Calle Uría 10\n33003 Oviedo\nAsturias, España");
    expect(inv.operationDate).toEqual(new Date((T0 + 60) * 1000));
  });

  it("prorations and storage packs get Spanish descriptions", () => {
    const inv = buildPlatformInvoice({
      ...base,
      subtotal: 1000,
      tax: 210,
      total: 1210,
      lines: {
        data: [
          seatLine({ amount: -4100, quantity: 1, proration: true }),
          seatLine({ amount: 4600, quantity: 1, proration: true }),
          { amount: 499, quantity: 1, price: { lookup_key: "noticrm_storage_5gb_v1" }, period: { start: T0, end: T0 + 30 * 86400 } },
        ],
      },
    })!;
    expect(inv.kind).toBe("storage");
    expect(inv.lines[0].description).toMatch(/^Ajuste por tiempo no usado: NotiCRM · 1 usuario/);
    expect(inv.lines[1].description).toMatch(/^Ajuste por tiempo restante/);
    expect(inv.lines[2]).toMatchObject({ description: expect.stringMatching(/^Espacio de documentos \+5 GB/), quantity: 1, unitCents: 499 });
  });

  it("EU business without Spanish VAT: reverse charge; outside the EU: not subject", () => {
    const eu = buildPlatformInvoice({ ...base, customer_address: { country: "FR" }, subtotal: 4900, tax: 0, total: 4900, lines: { data: [seatLine({ amount: 4900, quantity: 1 })] } })!;
    expect(eu).toMatchObject({ vatRate: 0, vatCents: 0, totalCents: 4900, taxNote: NOTE_REVERSE_CHARGE });
    const us = buildPlatformInvoice({ ...base, customer_address: { country: "US" }, subtotal: 4900, tax: 0, total: 4900, lines: { data: [seatLine({ amount: 4900, quantity: 1 })] } })!;
    expect(us.taxNote).toBe(NOTE_NOT_SUBJECT);
  });

  it("promotion codes show as a discount", () => {
    const inv = buildPlatformInvoice({ ...base, subtotal: 4900, total_discount_amounts: [{ amount: 900 }], total_excluding_tax: 4000, tax: 840, total: 4840, lines: { data: [seatLine({ amount: 4900, quantity: 1 })] } })!;
    expect(inv).toMatchObject({ subtotalCents: 4900, discountCents: 900, taxBaseCents: 4000, vatCents: 840, totalCents: 4840 });
  });

  it("nothing to invoice for 0 € (trial) invoices", () => {
    expect(buildPlatformInvoice({ ...base, subtotal: 0, total: 0, lines: { data: [] } })).toBeNull();
  });
});

describe("issuing", () => {
  const stripe = { invoices: { retrieve: vi.fn() } };
  const p2002 = () => new Prisma.PrismaClientKnownRequestError("unique", { code: "P2002", clientVersion: "5" });

  beforeEach(() => {
    vi.clearAllMocks();
    stripe.invoices.retrieve.mockResolvedValue({ ...base, subtotal: 4900, tax: 1029, total: 5929, lines: { data: [seatLine({ amount: 4900, quantity: 1 })] } });
    m.prisma.platformInvoice.findUnique.mockResolvedValue(null);
    m.prisma.$transaction.mockImplementation(async (fn: (tx: unknown) => unknown) => fn(m.prisma));
    m.prisma.platformInvoice.create.mockImplementation(async ({ data }: { data: { fullNumber: string } }) => ({ id: data.fullNumber }));
  });

  it("the first invoice is NOTI-10101 and the next ones follow", async () => {
    m.prisma.platformInvoice.aggregate.mockResolvedValue({ _max: { number: null } });
    expect(await issuePlatformInvoice(stripe as never, "in_1")).toEqual({ id: "NOTI-10101" });
    expect(m.prisma.platformInvoice.create.mock.calls[0][0].data).toMatchObject({ tenantId: "t1", number: 10101, stripeInvoiceId: "in_1", totalCents: 5929, vatCents: 1029 });
    m.prisma.platformInvoice.aggregate.mockResolvedValue({ _max: { number: 10107 } });
    expect(await issuePlatformInvoice(stripe as never, "in_2")).toEqual({ id: "NOTI-10108" });
  });

  it("is idempotent per Stripe invoice and retries a number taken concurrently", async () => {
    m.prisma.platformInvoice.findUnique.mockResolvedValueOnce({ id: "already" });
    expect(await issuePlatformInvoice(stripe as never, "in_1")).toEqual({ id: "already" });
    expect(stripe.invoices.retrieve).not.toHaveBeenCalled();

    m.prisma.platformInvoice.aggregate.mockResolvedValueOnce({ _max: { number: 10101 } }).mockResolvedValueOnce({ _max: { number: 10102 } });
    m.prisma.platformInvoice.create.mockRejectedValueOnce(p2002());
    expect(await issuePlatformInvoice(stripe as never, "in_3")).toEqual({ id: "NOTI-10103" });
  });

  it("skips unpaid invoices and unknown customers", async () => {
    stripe.invoices.retrieve.mockResolvedValueOnce({ ...base, status: "open", total: 100 });
    expect(await issuePlatformInvoice(stripe as never, "in_x")).toBeNull();
    m.prisma.tenant.findUnique.mockResolvedValueOnce(null);
    expect(await issuePlatformInvoice(stripe as never, "in_y")).toBeNull();
    expect(m.prisma.platformInvoice.create).not.toHaveBeenCalled();
  });
});

describe("PDF", () => {
  it("renders a valid PDF", async () => {
    const built = buildPlatformInvoice({ ...base, subtotal: 4900, tax: 1029, total: 5929, lines: { data: [seatLine({ amount: 4900, quantity: 1 })] } })!;
    const pdf = await renderPlatformInvoicePdf({ ...built, fullNumber: "NOTI-10101", issueDate: new Date() });
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
  }, 20_000);
});
