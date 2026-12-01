// Server-only: builds the data shown on the printable document / PDF (shared by the
// browser print page and the server-side PDF generator so both always match).
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { composeAddress, getBillingSettings, issuerSnapshot, verificationFor } from "./server";
import { docLabel } from "./calc";
import type { PrintData } from "./components/print-document";

export const printInclude = {
  lines: { orderBy: { position: "asc" } },
  rectifies: { select: { fullNumber: true, issueDate: true } },
} satisfies Prisma.InvoiceInclude;

export type PrintableDoc = Prisma.InvoiceGetPayload<{ include: typeof printInclude }>;

const iso = (d: Date | null) => (d ? d.toISOString() : null);

const squash = (t: string) => t.replace(/\s+/g, " ").trim().toLowerCase();

/**
 * The settings footer is printed at the bottom of every invoice. Older documents (and the demo
 * seeds) copied that same text into the invoice notes: never print it twice. Identical text stays
 * in the footer; notes that merely contain it keep it and drop the footer.
 */
export function dedupeNotesFooter(notes: string | null | undefined, footer: string | null | undefined) {
  const n = notes?.trim() ? notes : null;
  const f = footer?.trim() ? footer : null;
  if (!n || !f) return { notes: n, footer: f };
  if (squash(n) === squash(f)) return { notes: null, footer: f };
  if (squash(n).includes(squash(f))) return { notes: n, footer: null };
  return { notes: n, footer: f };
}

export async function buildPrintData(inv: PrintableDoc): Promise<PrintData> {
  const settings = await getBillingSettings(inv.tenantId);
  // Issued invoices (and sent quotes) use the frozen issuer snapshot; drafts show current settings.
  const frozen = !!inv.issuerName || !!inv.issuerTaxId;
  const live = issuerSnapshot(settings);
  const text = dedupeNotesFooter(inv.notes, inv.kind === "INVOICE" ? settings.invoiceFooter : null);
  return {
    kind: inv.kind as PrintData["kind"],
    type: inv.type as PrintData["type"],
    status: inv.status,
    fullNumber: inv.fullNumber,
    issueDate: iso(inv.issueDate),
    dueDate: iso(inv.dueDate),
    validUntil: iso(inv.validUntil),
    title: inv.title,
    notes: text.notes,
    terms: inv.terms,
    paymentMethod: inv.paymentMethod || settings.paymentMethod,
    irpfRate: inv.irpfRate,
    currency: inv.currency,
    rectifies: inv.rectifies ? { fullNumber: inv.rectifies.fullNumber, issueDate: iso(inv.rectifies.issueDate) } : null,
    rectificationReason: inv.rectificationReason,
    issuer: {
      name: frozen ? inv.issuerName : live.issuerName,
      taxId: frozen ? inv.issuerTaxId : live.issuerTaxId,
      address: frozen ? inv.issuerAddress : live.issuerAddress,
      email: frozen ? inv.issuerEmail : live.issuerEmail,
      phone: frozen ? inv.issuerPhone : live.issuerPhone,
      iban: frozen ? inv.issuerIban : live.issuerIban,
      website: settings.website,
      logoUrl: settings.logoUrl,
    },
    client: {
      name: inv.clientName,
      taxId: inv.clientTaxId,
      address: composeAddress({ address: inv.clientAddress, zip: inv.clientZip, city: inv.clientCity, province: inv.clientProvince, country: inv.clientCountry }),
      email: inv.clientEmail,
    },
    lines: inv.lines.map((l) => ({ description: l.description, quantity: l.quantity, unitPrice: l.unitPrice, discountPct: l.discountPct, vatRate: l.vatRate })),
    footer: text.footer,
    cover: {
      showCover: inv.showCover,
      title: inv.coverTitle ?? settings.coverTitle,
      subtitle: inv.coverSubtitle ?? "",
      imageUrl: inv.coverImageUrl ?? "",
      color: inv.coverColor ?? settings.coverColor,
      intro: inv.coverIntro ?? "",
    },
    hash: inv.hash,
    verification: verificationFor(inv),
  };
}

/** Loads a tenant's document with everything needed to print it. */
export async function loadPrintableDoc(tenantId: string, id: string) {
  return prisma.invoice.findFirst({ where: { id, tenantId }, include: printInclude });
}

/** "presupuesto-P2026-0042.pdf" / "factura-F2026-0001.pdf" */
export function pdfFilename(d: { kind: string; type?: string | null; fullNumber: string | null }) {
  const label = docLabel(d)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, "-");
  return `${label}-${(d.fullNumber ?? "borrador").replace(/[^\w.-]+/g, "_")}.pdf`;
}
