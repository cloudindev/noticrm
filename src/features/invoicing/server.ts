// Server-only invoicing helpers (Prisma, hashing, numbering).
import { createHash } from "crypto";
import type { BillingSettings, Company, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { formatFullNumber } from "./calc";
import type { CompanyOption, DocDTO, DocInput, DocListItem, EditorSettings, LeadOption } from "./types";
import { ownerScope, isAdmin, type TenantContext } from "@/lib/tenant";

export const BILLING_MODULE = "billing";

export const isBillingInstalled = (tenant: { modules: string[] }) => tenant.modules.includes(BILLING_MODULE);

/** Returns the tenant's billing settings, or an unsaved object with the schema defaults. */
export async function getBillingSettings(tenantId: string): Promise<BillingSettings> {
  const s = await prisma.billingSettings.findUnique({ where: { tenantId } });
  if (s) return s;
  const now = new Date();
  return {
    id: "",
    tenantId,
    legalName: null,
    taxId: null,
    address: null,
    city: null,
    province: null,
    zip: null,
    country: "España",
    email: null,
    phone: null,
    website: null,
    iban: null,
    logoUrl: null,
    invoiceSeries: "F",
    rectifyingSeries: "R",
    quoteSeries: "P",
    defaultVatRate: 21,
    defaultIrpfRate: 0,
    paymentTermsDays: 30,
    paymentMethod: "Transferencia bancaria",
    invoiceFooter: null,
    quoteTerms: null,
    quoteValidityDays: 30,
    coverTitle: "Propuesta comercial",
    coverSubtitle: null,
    coverImageUrl: null,
    coverColor: "#2f6bff",
    coverIntro: null,
    createdAt: now,
    updatedAt: now,
  };
}

/** "Calle Mayor 1, 28001 Madrid (Madrid), España" */
export function composeAddress(parts: { address?: string | null; zip?: string | null; city?: string | null; province?: string | null; country?: string | null }) {
  const cityLine = [parts.zip, parts.city].filter(Boolean).join(" ");
  const withProvince = parts.province && parts.province !== parts.city ? `${cityLine}${cityLine ? " " : ""}(${parts.province})` : cityLine;
  return [parts.address, withProvince, parts.country].filter((x) => x && String(x).trim()).join(", ") || null;
}

export function issuerSnapshot(s: BillingSettings) {
  return {
    issuerName: s.legalName,
    issuerTaxId: s.taxId,
    issuerAddress: composeAddress({ address: s.address, zip: s.zip, city: s.city, province: s.province, country: s.country }),
    issuerEmail: s.email,
    issuerPhone: s.phone,
    issuerIban: s.iban,
  };
}

/** Fiscal snapshot of a CRM company to store on the invoice. */
export function clientSnapshotFromCompany(c: Company) {
  const individualName = [c.firstName, c.lastName, c.secondLastName].filter(Boolean).join(" ").trim();
  return {
    clientName: c.legalName || (c.entityType === "INDIVIDUAL" && individualName ? individualName : null) || c.name,
    clientTaxId: c.taxId,
    clientAddress: c.address,
    clientCity: c.addressCity,
    clientZip: c.addressZip,
    clientProvince: c.addressProvince,
    clientCountry: c.addressCountry || "España",
    clientEmail: c.email,
  };
}

export const normalizeTaxId = (v: string | null | undefined) => (v ?? "").toUpperCase().replace(/[\s.\-]/g, "");

/** Spanish NIF/NIE/CIF shape (optionally prefixed with "ES"). Shape only, not the check digit. */
export const isSpanishTaxId = (v: string | null | undefined) =>
  /^(ES)?([0-9]{8}[A-Z]|[XYZ][0-9]{7}[A-Z]|[A-HJ-NP-SUVW][0-9]{7}[0-9A-J])$/.test(normalizeTaxId(v));

/** Serializes concurrent numbering/hash-chaining for a tenant inside a transaction. */
export async function lockTenantBilling(tx: Prisma.TransactionClient, tenantId: string) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${"billing:" + tenantId}::text))`;
}

/** Next correlative number for series+year (call inside a transaction after lockTenantBilling). */
export async function nextNumber(tx: Prisma.TransactionClient, tenantId: string, series: string, year: number) {
  const agg = await tx.invoice.aggregate({ where: { tenantId, series, year }, _max: { number: true } });
  const number = (agg._max.number ?? 0) + 1;
  return { series, year, number, fullNumber: formatFullNumber(series, year, number) };
}

const madridDate = (d: Date) => {
  const parts = new Intl.DateTimeFormat("es-ES", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Madrid" }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("day")}-${get("month")}-${get("year")}`;
};

/**
 * VeriFactu-style record string. Each invoice's hash covers its key fields and the
 * previous invoice's hash for the tenant, forming a tamper-evident chain.
 */
export function verificationString(inv: {
  issuerTaxId: string;
  fullNumber: string;
  issueDate: Date;
  type: string;
  vatTotal: number;
  total: number;
  previousHash: string | null;
}) {
  return [
    `IDEmisorFactura=${normalizeTaxId(inv.issuerTaxId)}`,
    `NumSerieFactura=${inv.fullNumber}`,
    `FechaExpedicionFactura=${madridDate(inv.issueDate)}`,
    `TipoFactura=${inv.type === "RECTIFYING" ? "R1" : "F1"}`,
    `CuotaTotal=${inv.vatTotal.toFixed(2)}`,
    `ImporteTotal=${inv.total.toFixed(2)}`,
    `Huella=${inv.previousHash ?? ""}`,
  ].join("&");
}

export const sha256 = (s: string) => createHash("sha256").update(s, "utf8").digest("hex").toUpperCase();

// ---------------------------------------------------------------------------
// DTO mapping
// ---------------------------------------------------------------------------

export const docInclude = {
  lines: { orderBy: { position: "asc" } },
  payments: { orderBy: { date: "asc" } },
  rectifies: { select: { id: true, fullNumber: true, issueDate: true } },
  rectifiedBy: { select: { id: true, fullNumber: true, status: true, total: true }, orderBy: { createdAt: "asc" } },
} satisfies Prisma.InvoiceInclude;

type DocWithIncludes = Prisma.InvoiceGetPayload<{ include: typeof docInclude }>;

const iso = (d: Date | null | undefined) => (d ? d.toISOString() : null);
const s = (v: string | null | undefined) => v ?? "";

export function verificationFor(inv: { hash: string | null; issuerTaxId: string | null; fullNumber: string | null; issueDate: Date | null; type: string; vatTotal: number; total: number; previousHash: string | null }) {
  if (!inv.hash || !inv.issuerTaxId || !inv.fullNumber || !inv.issueDate) return null;
  return verificationString({
    issuerTaxId: inv.issuerTaxId,
    fullNumber: inv.fullNumber,
    issueDate: inv.issueDate,
    type: inv.type,
    vatTotal: inv.vatTotal,
    total: inv.total,
    previousHash: inv.previousHash,
  });
}

export function docToInput(inv: DocWithIncludes | (Prisma.InvoiceGetPayload<{ include: { lines: true } }>)): DocInput {
  return {
    companyId: inv.companyId,
    leadId: inv.leadId,
    client: {
      name: s(inv.clientName),
      taxId: s(inv.clientTaxId),
      address: s(inv.clientAddress),
      zip: s(inv.clientZip),
      city: s(inv.clientCity),
      province: s(inv.clientProvince),
      country: s(inv.clientCountry),
      email: s(inv.clientEmail),
    },
    title: s(inv.title),
    notes: s(inv.notes),
    internalNotes: s(inv.internalNotes),
    terms: s(inv.terms),
    paymentMethod: s(inv.paymentMethod),
    irpfRate: inv.irpfRate,
    dueDate: inv.dueDate ? inv.dueDate.toISOString().slice(0, 10) : null,
    validUntil: inv.validUntil ? inv.validUntil.toISOString().slice(0, 10) : null,
    rectificationReason: s(inv.rectificationReason),
    cover: {
      showCover: inv.showCover,
      title: s(inv.coverTitle),
      subtitle: s(inv.coverSubtitle),
      imageUrl: s(inv.coverImageUrl),
      color: inv.coverColor || "#2f6bff",
      intro: s(inv.coverIntro),
    },
    lines: [...inv.lines]
      .sort((a, b) => a.position - b.position)
      .map((l) => ({ description: l.description, quantity: l.quantity, unitPrice: l.unitPrice, discountPct: l.discountPct, vatRate: l.vatRate })),
  };
}

export async function toDocDTO(inv: DocWithIncludes): Promise<DocDTO> {
  const [sourceQuote, invoicesFromQuote] = await Promise.all([
    inv.sourceQuoteId
      ? prisma.invoice.findFirst({ where: { id: inv.sourceQuoteId, tenantId: inv.tenantId }, select: { id: true, fullNumber: true } })
      : null,
    inv.kind === "QUOTE"
      ? prisma.invoice.findMany({
          where: { tenantId: inv.tenantId, sourceQuoteId: inv.id },
          select: { id: true, fullNumber: true, status: true },
          orderBy: { createdAt: "asc" },
        })
      : [],
  ]);
  return {
    id: inv.id,
    kind: inv.kind as DocDTO["kind"],
    type: inv.type as DocDTO["type"],
    status: inv.status,
    series: inv.series,
    fullNumber: inv.fullNumber,
    issueDate: iso(inv.issueDate),
    dueDate: iso(inv.dueDate),
    validUntil: iso(inv.validUntil),
    sentAt: iso(inv.sentAt),
    companyId: inv.companyId,
    leadId: inv.leadId,
    rectifies: inv.rectifies ? { id: inv.rectifies.id, fullNumber: inv.rectifies.fullNumber, issueDate: iso(inv.rectifies.issueDate) } : null,
    rectifiedBy: inv.rectifiedBy,
    sourceQuote,
    invoicesFromQuote,
    rectificationReason: inv.rectificationReason,
    currency: inv.currency,
    total: inv.total,
    paidAmount: inv.paidAmount,
    hash: inv.hash,
    previousHash: inv.previousHash,
    verification: verificationFor(inv),
    payments: inv.payments.map((p) => ({ id: p.id, amount: p.amount, date: p.date.toISOString(), method: p.method, notes: p.notes })),
    input: docToInput(inv),
  };
}

export const listSelect = {
  id: true,
  kind: true,
  type: true,
  status: true,
  fullNumber: true,
  clientName: true,
  title: true,
  issueDate: true,
  dueDate: true,
  validUntil: true,
  createdAt: true,
  total: true,
  paidAmount: true,
  companyId: true,
  leadId: true,
} satisfies Prisma.InvoiceSelect;

export function toListItem(r: Prisma.InvoiceGetPayload<{ select: typeof listSelect }>): DocListItem {
  return {
    ...r,
    kind: r.kind as DocListItem["kind"],
    issueDate: iso(r.issueDate),
    dueDate: iso(r.dueDate),
    validUntil: iso(r.validUntil),
    createdAt: r.createdAt.toISOString(),
  };
}

export function companyOption(c: Company): CompanyOption {
  const snap = clientSnapshotFromCompany(c);
  return {
    id: c.id,
    name: c.name,
    client: {
      name: s(snap.clientName),
      taxId: s(snap.clientTaxId),
      address: s(snap.clientAddress),
      zip: s(snap.clientZip),
      city: s(snap.clientCity),
      province: s(snap.clientProvince),
      country: s(snap.clientCountry),
      email: s(snap.clientEmail),
    },
  };
}

// ---------------------------------------------------------------------------
// Page loaders
// ---------------------------------------------------------------------------

export async function loadEditorData(ctx: TenantContext) {
  const tenantId = ctx.tenant.id;
  const [companies, leads, settings] = await Promise.all([
    prisma.company.findMany({ where: { tenantId, ...ownerScope(ctx) }, orderBy: { name: "asc" }, take: 1000 }),
    prisma.lead.findMany({
      where: { tenantId, ...ownerScope(ctx) },
      select: { id: true, name: true, companyId: true },
      orderBy: { updatedAt: "desc" },
      take: 500,
    }),
    getBillingSettings(tenantId),
  ]);
  const editorSettings: EditorSettings = {
    defaultVatRate: settings.defaultVatRate,
    paymentTermsDays: settings.paymentTermsDays,
    issuerReady: !!settings.legalName?.trim() && isSpanishTaxId(settings.taxId) && !!settings.address?.trim(),
    issuerName: settings.legalName,
    logoUrl: settings.logoUrl,
    canManageSettings: isAdmin(ctx.membership),
  };
  return { companies: companies.map(companyOption), leads: leads as LeadOption[], settings, editorSettings };
}
