"use server";

import { Prisma, type Invoice } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { actionError, requireActionContext, type TenantContext } from "@/lib/tenant";
import { EMAIL_RE, assertEntityInTenant, logActivity, revalidateTenant } from "@/lib/crm";
import { deliverEmail, type EmailAttachment } from "@/features/emails/send";
import { buildPrintData, loadPrintableDoc, pdfFilename } from "./print-data";
import { renderDocumentPdf } from "./pdf/render";
import { IRPF_RATES, VAT_RATES, computeTotals, madridDay, madridYear, money, round2, type DocKind } from "./calc";
import type { DocInput, LineInput } from "./types";
import { ACTIVE_SIGNATURE_STATUSES } from "@/features/docufirma/types";
import { isDocuFirmaConfigured } from "@/lib/docufirma/config";
import {
  BILLING_MODULE,
  getBillingSettings,
  isBillingInstalled,
  isSpanishTaxId,
  issuerSnapshot,
  lockTenantBilling,
  nextNumber,
  normalizeTaxId,
  sha256,
  verificationString,
} from "./server";

/** User-facing validation error (message is safe to show). */
class BillingError extends Error {}

function fail(err: unknown, fallback: string) {
  if (err instanceof BillingError) return { error: err.message };
  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002")
    return { error: "Conflicto de numeración: otro documento ha tomado ese número. Inténtalo de nuevo." };
  return actionError(err, fallback);
}

async function billingContext(tenantSlug: string, opts: Parameters<typeof requireActionContext>[1] = {}) {
  const ctx = await requireActionContext(tenantSlug, opts);
  if (!isBillingInstalled(ctx.tenant)) throw new BillingError("El módulo de Facturación no está instalado");
  return ctx;
}

const str = (v: unknown, max = 500) => {
  const t = typeof v === "string" ? v.trim() : "";
  return t ? t.slice(0, max) : null;
};

const parseDay = (v: string | null | undefined) => {
  if (!v || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  const d = new Date(`${v}T12:00:00.000Z`);
  return Number.isNaN(d.getTime()) ? null : d;
};

const addDays = (d: Date, days: number) => new Date(d.getTime() + days * 86_400_000);

/** Noon UTC of the Europe/Madrid calendar day `days` after `from` (same storage as parseDay). */
const madridDayPlus = (from: Date, days: number) => parseDay(madridDay(addDays(from, days)))!;

function parseLines(lines: LineInput[] | undefined): LineInput[] {
  if (!Array.isArray(lines)) return [];
  if (lines.length > 200) throw new BillingError("Máximo 200 líneas por documento");
  const out: LineInput[] = [];
  for (const l of lines) {
    const description = typeof l.description === "string" ? l.description.trim().slice(0, 2000) : "";
    const quantity = Number(l.quantity);
    const unitPrice = Number(l.unitPrice);
    const discountPct = Number(l.discountPct) || 0;
    const vatRate = Number(l.vatRate);
    if (!description && !unitPrice) continue; // empty row
    if (!description) throw new BillingError("Todas las líneas necesitan una descripción");
    if (!Number.isFinite(quantity) || Math.abs(quantity) > 1e7) throw new BillingError(`Cantidad no válida en «${description}»`);
    if (!Number.isFinite(unitPrice) || Math.abs(unitPrice) > 1e9) throw new BillingError(`Precio no válido en «${description}»`);
    if (discountPct < 0 || discountPct > 100) throw new BillingError(`El descuento debe estar entre 0 y 100 en «${description}»`);
    if (!(VAT_RATES as readonly number[]).includes(vatRate)) throw new BillingError(`Tipo de IVA no válido en «${description}»`);
    out.push({ description, quantity: Math.round(quantity * 10_000) / 10_000, unitPrice: Math.round(unitPrice * 10_000) / 10_000, discountPct: round2(discountPct), vatRate });
  }
  return out;
}

function totalsData(lines: LineInput[], irpfRate: number) {
  const t = computeTotals(lines, irpfRate);
  return { subtotal: t.subtotal, discountTotal: t.discountTotal, taxBase: t.taxBase, vatTotal: t.vatTotal, irpfTotal: t.irpfTotal, total: t.total };
}

const linesCreate = (lines: LineInput[]) => lines.map((l, position) => ({ ...l, position }));

/** Validates and normalizes editor input into Prisma fields (everything except numbering/status). */
async function parseDocInput(ctx: TenantContext, kind: DocKind, input: DocInput) {
  const tenantId = ctx.tenant.id;
  const irpfRate = Number(input.irpfRate) || 0;
  if (!(IRPF_RATES as readonly number[]).includes(irpfRate)) throw new BillingError("Tipo de IRPF no válido");
  const companyId = input.companyId || null;
  const leadId = input.leadId || null;
  if (companyId) await assertEntityInTenant(tenantId, "COMPANY", companyId).catch(() => { throw new BillingError("Cliente no encontrado"); });
  if (leadId) await assertEntityInTenant(tenantId, "LEAD", leadId).catch(() => { throw new BillingError("Oportunidad no encontrada"); });
  const c = input.client ?? ({} as DocInput["client"]);
  const clientEmail = str(c.email, 200);
  if (clientEmail && !EMAIL_RE.test(clientEmail)) throw new BillingError("Email del cliente no válido");
  const color = str(input.cover?.color, 20);
  const lines = parseLines(input.lines);

  const data = {
    companyId,
    leadId,
    clientName: str(c.name, 300),
    clientTaxId: c.taxId ? normalizeTaxId(c.taxId).slice(0, 30) || null : null,
    clientAddress: str(c.address, 300),
    clientZip: str(c.zip, 20),
    clientCity: str(c.city, 120),
    clientProvince: str(c.province, 120),
    clientCountry: str(c.country, 120),
    clientEmail,
    title: str(input.title, 300),
    notes: str(input.notes, 5000),
    internalNotes: str(input.internalNotes, 5000),
    paymentMethod: str(input.paymentMethod, 120),
    irpfRate,
    ...(kind === "INVOICE"
      ? { dueDate: parseDay(input.dueDate), rectificationReason: str(input.rectificationReason, 1000) }
      : {
          validUntil: parseDay(input.validUntil),
          terms: str(input.terms, 10000),
          showCover: !!input.cover?.showCover,
          coverTitle: str(input.cover?.title, 200),
          coverSubtitle: str(input.cover?.subtitle, 300),
          coverImageUrl: str(input.cover?.imageUrl, 1000),
          coverColor: color && /^#[0-9a-fA-F]{6}$/.test(color) ? color : "#2f6bff",
          coverIntro: str(input.cover?.intro, 5000),
        }),
    ...totalsData(lines, irpfRate),
  };
  return { data, lines };
}

async function logDocActivity(ctx: TenantContext, doc: { id: string; companyId: string | null; leadId: string | null }, summary: string) {
  const targets: ["COMPANY" | "LEAD", string | null][] = [
    ["COMPANY", doc.companyId],
    ["LEAD", doc.leadId],
  ];
  for (const [entityType, entityId] of targets) {
    if (entityId)
      await logActivity({ tenantId: ctx.tenant.id, entityType, entityId, type: "INVOICE", actorId: ctx.userId, summary, data: { invoiceId: doc.id } });
  }
}

/** A quote out for e-signature (DocuFirma) is frozen until the request is cancelled or finished. */
async function hasActiveSignature(tenantId: string, invoiceId: string) {
  // Without DocuFirma credentials the request can be neither tracked nor cancelled: do not lock the quote forever.
  if (!isDocuFirmaConfigured()) return false;
  const r = await prisma.signatureRequest.findFirst({ where: { tenantId, invoiceId, status: { in: ACTIVE_SIGNATURE_STATUSES } }, select: { id: true } });
  return !!r;
}

const ref = (d: { kind: string; fullNumber: string | null }) =>
  `${d.kind === "QUOTE" ? "el presupuesto" : "la factura"} ${d.fullNumber ?? "(borrador)"}`;

// ---------------------------------------------------------------------------
// Create / update / delete
// ---------------------------------------------------------------------------

export async function createDocument(tenantSlug: string, kind: DocKind, input: DocInput) {
  try {
    if (kind !== "INVOICE" && kind !== "QUOTE") return { error: "Tipo de documento no válido" };
    const ctx = await billingContext(tenantSlug, { operation: "create" });
    const tenantId = ctx.tenant.id;
    const settings = await getBillingSettings(tenantId);
    const { data, lines } = await parseDocInput(ctx, kind, input);

    const doc = await prisma.$transaction(async (tx) => {
      let numbering = {};
      if (kind === "QUOTE") {
        // Quotes are numbered on creation (correlative per series/year).
        await lockTenantBilling(tx, tenantId);
        numbering = await nextNumber(tx, tenantId, settings.quoteSeries, madridYear());
      }
      return tx.invoice.create({
        data: {
          ...data,
          ...numbering,
          tenantId,
          kind,
          type: "ORDINARY",
          status: "DRAFT",
          series: kind === "QUOTE" ? settings.quoteSeries : settings.invoiceSeries,
          ...(kind === "QUOTE"
            ? { issueDate: new Date(), validUntil: parseDay(input.validUntil) ?? madridDayPlus(new Date(), settings.quoteValidityDays) }
            : {}),
          createdById: ctx.userId,
          lines: { create: linesCreate(lines) },
        },
      });
    });

    await logDocActivity(ctx, doc, `creó ${ref(doc)} (${money(doc.total)})`);
    revalidateTenant(tenantSlug);
    return { success: true as const, id: doc.id };
  } catch (err) {
    return fail(err, "No se pudo crear el documento");
  }
}

export async function updateDocument(tenantSlug: string, id: string, input: DocInput) {
  try {
    const ctx = await billingContext(tenantSlug, { operation: "edit" });
    const doc = await prisma.invoice.findFirst({ where: { id, tenantId: ctx.tenant.id } });
    if (!doc) return { error: "Documento no encontrado" };
    const editable = doc.kind === "INVOICE" ? doc.status === "DRAFT" : ["DRAFT", "SENT", "REJECTED"].includes(doc.status);
    if (!editable)
      return { error: doc.kind === "INVOICE" ? "Una factura emitida no se puede modificar. Emite una rectificativa." : "Este presupuesto ya no se puede modificar" };
    if (doc.kind === "QUOTE" && (await hasActiveSignature(ctx.tenant.id, id)))
      return { error: "El presupuesto está pendiente de firma: cancela la solicitud de firma para modificarlo." };
    const { data, lines } = await parseDocInput(ctx, doc.kind as DocKind, input);
    if (doc.type === "RECTIFYING") {
      // A rectification always targets the same recipient/records as the original.
      data.companyId = doc.companyId;
      data.leadId = doc.leadId;
    }
    await prisma.$transaction([
      prisma.invoiceLine.deleteMany({ where: { invoiceId: id } }),
      prisma.invoice.update({ where: { id }, data: { ...data, lines: { create: linesCreate(lines) } } }),
    ]);
    revalidateTenant(tenantSlug);
    return { success: true as const, id };
  } catch (err) {
    return fail(err, "No se pudo guardar el documento");
  }
}

export async function deleteDocument(tenantSlug: string, id: string) {
  try {
    const ctx = await billingContext(tenantSlug, { operation: "delete" });
    const doc = await prisma.invoice.findFirst({ where: { id, tenantId: ctx.tenant.id } });
    if (!doc) return { error: "Documento no encontrado" };
    if (doc.kind === "INVOICE" && doc.status !== "DRAFT")
      return { error: "Las facturas emitidas no se pueden eliminar. Para anularla, emite una factura rectificativa." };
    if (doc.kind === "QUOTE" && doc.status === "INVOICED") return { error: "Este presupuesto ya está facturado y no se puede eliminar" };
    if (doc.kind === "QUOTE" && (await hasActiveSignature(ctx.tenant.id, id)))
      return { error: "El presupuesto está pendiente de firma: cancela la solicitud de firma antes de eliminarlo." };
    await prisma.invoice.delete({ where: { id } });
    await logDocActivity(ctx, doc, `eliminó ${ref(doc)}`);
    revalidateTenant(tenantSlug);
    return { success: true as const };
  } catch (err) {
    return fail(err, "No se pudo eliminar el documento");
  }
}

// ---------------------------------------------------------------------------
// Issue (numbering + hash chain)
// ---------------------------------------------------------------------------

export async function issueInvoice(tenantSlug: string, id: string) {
  try {
    const ctx = await billingContext(tenantSlug, { operation: "edit" });
    const tenantId = ctx.tenant.id;
    const settings = await getBillingSettings(tenantId);
    if (!settings.legalName?.trim()) return { error: "Falta la razón social del emisor. Complétala en Ajustes de facturación." };
    if (!isSpanishTaxId(settings.taxId)) return { error: "El NIF del emisor no es válido. Revísalo en Ajustes de facturación." };
    // Factura completa (art. 6.1.e RD 1619/2012): domicilio del emisor y del destinatario.
    if (!settings.address?.trim()) return { error: "Falta el domicilio fiscal del emisor. Complétalo en Ajustes de facturación." };

    const issued = await prisma.$transaction(async (tx) => {
      await lockTenantBilling(tx, tenantId);
      const inv = await tx.invoice.findFirst({ where: { id, tenantId, kind: "INVOICE" }, include: { lines: true } });
      if (!inv) throw new BillingError("Factura no encontrada");
      if (inv.status !== "DRAFT") throw new BillingError("La factura ya está emitida");
      if (!inv.clientName?.trim()) throw new BillingError("Falta el nombre o razón social del cliente");
      if (!normalizeTaxId(inv.clientTaxId)) throw new BillingError("Falta el NIF del cliente");
      if (!inv.clientAddress?.trim()) throw new BillingError("Falta el domicilio del cliente");
      if (inv.lines.length === 0) throw new BillingError("Añade al menos una línea");
      if (inv.type === "RECTIFYING" && (!inv.rectifiesId || !inv.rectificationReason?.trim()))
        throw new BillingError("Indica el motivo de la rectificación");

      const now = new Date();
      // The series year is the Spanish calendar year of the issue date (not the server's UTC year).
      const numbering = await nextNumber(tx, tenantId, inv.series, madridYear(now));
      const prev = await tx.invoice.findFirst({
        where: { tenantId, kind: "INVOICE", hash: { not: null } },
        orderBy: [{ issueDate: "desc" }, { createdAt: "desc" }],
        select: { hash: true },
      });
      const totals = totalsData(inv.lines, inv.irpfRate);
      const issuer = { ...issuerSnapshot(settings), issuerTaxId: normalizeTaxId(settings.taxId) };
      const previousHash = prev?.hash ?? null;
      const hash = sha256(
        verificationString({
          issuerTaxId: issuer.issuerTaxId,
          fullNumber: numbering.fullNumber,
          issueDate: now,
          type: inv.type,
          vatTotal: totals.vatTotal,
          total: totals.total,
          previousHash,
        })
      );
      // Keep a chosen due date from today on (calendar days in Madrid); otherwise apply the default terms.
      const dueDate = inv.dueDate && madridDay(inv.dueDate) >= madridDay(now) ? inv.dueDate : madridDayPlus(now, settings.paymentTermsDays);

      const updated = await tx.invoice.update({
        where: { id },
        data: {
          ...numbering,
          ...issuer,
          ...totals,
          status: "ISSUED",
          issueDate: now,
          dueDate,
          paymentMethod: inv.paymentMethod || settings.paymentMethod,
          hash,
          previousHash,
        },
      });

      // A rectification that brings the original to zero cancels it ("anulada").
      if (inv.type === "RECTIFYING" && inv.rectifiesId) {
        const original = await tx.invoice.findFirst({ where: { id: inv.rectifiesId, tenantId }, select: { id: true, total: true } });
        const agg = await tx.invoice.aggregate({
          where: { tenantId, rectifiesId: inv.rectifiesId, status: { in: ["ISSUED", "PAID"] } },
          _sum: { total: true },
        });
        if (original && Math.abs(original.total + (agg._sum.total ?? 0)) < 0.005)
          await tx.invoice.update({ where: { id: original.id }, data: { status: "CANCELLED" } });
      }
      return updated;
    });

    await logDocActivity(ctx, issued, `emitió ${ref(issued)} por ${money(issued.total)}`);
    revalidateTenant(tenantSlug);
    return { success: true as const, fullNumber: issued.fullNumber };
  } catch (err) {
    return fail(err, "No se pudo emitir la factura");
  }
}

// ---------------------------------------------------------------------------
// Payments
// ---------------------------------------------------------------------------

async function refreshPaid(invoiceId: string) {
  const inv = await prisma.invoice.findUnique({ where: { id: invoiceId }, include: { payments: true } });
  if (!inv) return;
  const paid = round2(inv.payments.reduce((s, p) => s + p.amount, 0));
  const fullyPaid = paid > 0 && paid + 0.005 >= Math.abs(inv.total);
  const lastDate = inv.payments.reduce<Date | null>((m, p) => (!m || p.date > m ? p.date : m), null);
  let status = inv.status;
  if (inv.status === "ISSUED" && fullyPaid) status = "PAID";
  if (inv.status === "PAID" && !fullyPaid) status = "ISSUED";
  await prisma.invoice.update({ where: { id: invoiceId }, data: { paidAmount: paid, status, paidAt: fullyPaid ? lastDate : null } });
  return { status, paid };
}

export async function registerPayment(tenantSlug: string, id: string, input: { amount: number; date: string; method?: string; notes?: string }) {
  try {
    const ctx = await billingContext(tenantSlug, { operation: "edit" });
    const inv = await prisma.invoice.findFirst({ where: { id, tenantId: ctx.tenant.id, kind: "INVOICE" } });
    if (!inv) return { error: "Factura no encontrada" };
    if (inv.status !== "ISSUED" && inv.status !== "PAID") return { error: "Solo se pueden registrar cobros en facturas emitidas" };
    const amount = round2(Number(input.amount));
    if (!Number.isFinite(amount) || amount <= 0) return { error: "El importe debe ser mayor que cero" };
    const pending = round2(Math.abs(inv.total) - inv.paidAmount);
    if (amount > pending + 0.005)
      return { error: pending > 0 ? `El importe supera lo pendiente de cobro (${money(pending)})` : "La factura ya está cobrada por completo" };
    const date = parseDay(input.date) ?? parseDay(madridDay())!;
    await prisma.invoicePayment.create({
      data: { invoiceId: id, amount, date, method: str(input.method, 120), notes: str(input.notes, 500) },
    });
    const res = await refreshPaid(id);
    await logDocActivity(ctx, inv, `registró un cobro de ${money(amount)} en ${ref(inv)}${res?.status === "PAID" ? " (cobrada)" : ""}`);
    revalidateTenant(tenantSlug);
    return { success: true as const };
  } catch (err) {
    return fail(err, "No se pudo registrar el cobro");
  }
}

export async function deletePayment(tenantSlug: string, paymentId: string) {
  try {
    const ctx = await billingContext(tenantSlug, { operation: "edit" });
    const p = await prisma.invoicePayment.findFirst({ where: { id: paymentId, invoice: { tenantId: ctx.tenant.id } } });
    if (!p) return { error: "Cobro no encontrado" };
    await prisma.invoicePayment.delete({ where: { id: paymentId } });
    await refreshPaid(p.invoiceId);
    revalidateTenant(tenantSlug);
    return { success: true as const };
  } catch (err) {
    return fail(err, "No se pudo eliminar el cobro");
  }
}

// ---------------------------------------------------------------------------
// Rectify / duplicate / quote flow
// ---------------------------------------------------------------------------

const copyClient = (d: Invoice) => ({
  companyId: d.companyId,
  leadId: d.leadId,
  clientName: d.clientName,
  clientTaxId: d.clientTaxId,
  clientAddress: d.clientAddress,
  clientCity: d.clientCity,
  clientZip: d.clientZip,
  clientProvince: d.clientProvince,
  clientCountry: d.clientCountry,
  clientEmail: d.clientEmail,
});

export async function createRectifying(tenantSlug: string, id: string, reason: string) {
  try {
    const ctx = await billingContext(tenantSlug, { operation: "create" });
    const tenantId = ctx.tenant.id;
    const why = str(reason, 1000);
    if (!why) return { error: "Indica el motivo de la rectificación" };
    const inv = await prisma.invoice.findFirst({ where: { id, tenantId, kind: "INVOICE" }, include: { lines: { orderBy: { position: "asc" } } } });
    if (!inv) return { error: "Factura no encontrada" };
    if (inv.type !== "ORDINARY" || !["ISSUED", "PAID"].includes(inv.status))
      return { error: "Solo se pueden rectificar facturas ordinarias emitidas" };
    const settings = await getBillingSettings(tenantId);
    const lines = inv.lines.map((l) => ({ description: l.description, quantity: -l.quantity, unitPrice: l.unitPrice, discountPct: l.discountPct, vatRate: l.vatRate }));
    const doc = await prisma.invoice.create({
      data: {
        ...copyClient(inv),
        ...totalsData(lines, inv.irpfRate),
        tenantId,
        kind: "INVOICE",
        type: "RECTIFYING",
        status: "DRAFT",
        series: settings.rectifyingSeries,
        rectifiesId: inv.id,
        rectificationReason: why,
        irpfRate: inv.irpfRate,
        paymentMethod: inv.paymentMethod,
        title: `Rectificación de ${inv.fullNumber}`,
        createdById: ctx.userId,
        lines: { create: linesCreate(lines) },
      },
    });
    await logDocActivity(ctx, doc, `creó una rectificativa de la factura ${inv.fullNumber}`);
    revalidateTenant(tenantSlug);
    return { success: true as const, id: doc.id };
  } catch (err) {
    return fail(err, "No se pudo crear la rectificativa");
  }
}

export async function duplicateDocument(tenantSlug: string, id: string) {
  try {
    const ctx = await billingContext(tenantSlug, { operation: "create" });
    const tenantId = ctx.tenant.id;
    const src = await prisma.invoice.findFirst({ where: { id, tenantId }, include: { lines: { orderBy: { position: "asc" } } } });
    if (!src) return { error: "Documento no encontrado" };
    // Copying a rectification would create an ordinary invoice with negative amounts and no original.
    if (src.type === "RECTIFYING") return { error: "Las facturas rectificativas no se pueden duplicar" };
    const settings = await getBillingSettings(tenantId);
    const lines = src.lines.map((l) => ({ description: l.description, quantity: l.quantity, unitPrice: l.unitPrice, discountPct: l.discountPct, vatRate: l.vatRate }));
    const isQuote = src.kind === "QUOTE";
    const doc = await prisma.$transaction(async (tx) => {
      let numbering = {};
      if (isQuote) {
        await lockTenantBilling(tx, tenantId);
        numbering = await nextNumber(tx, tenantId, settings.quoteSeries, madridYear());
      }
      return tx.invoice.create({
        data: {
          ...copyClient(src),
          ...totalsData(lines, src.irpfRate),
          ...numbering,
          tenantId,
          kind: src.kind,
          type: "ORDINARY",
          status: "DRAFT",
          series: isQuote ? settings.quoteSeries : settings.invoiceSeries,
          irpfRate: src.irpfRate,
          paymentMethod: src.paymentMethod,
          title: src.title,
          notes: src.notes,
          terms: src.terms,
          ...(isQuote
            ? {
                issueDate: new Date(),
                validUntil: madridDayPlus(new Date(), settings.quoteValidityDays),
                showCover: src.showCover,
                coverTitle: src.coverTitle,
                coverSubtitle: src.coverSubtitle,
                coverImageUrl: src.coverImageUrl,
                coverColor: src.coverColor,
                coverIntro: src.coverIntro,
              }
            : {}),
          createdById: ctx.userId,
          lines: { create: linesCreate(lines) },
        },
      });
    });
    revalidateTenant(tenantSlug);
    return { success: true as const, id: doc.id };
  } catch (err) {
    return fail(err, "No se pudo duplicar el documento");
  }
}

const QUOTE_STATUS_LABEL: Record<string, string> = { DRAFT: "borrador", SENT: "enviado", ACCEPTED: "aceptado", REJECTED: "rechazado" };

export async function setQuoteStatus(tenantSlug: string, id: string, status: "DRAFT" | "SENT" | "ACCEPTED" | "REJECTED") {
  try {
    if (!QUOTE_STATUS_LABEL[status]) return { error: "Estado no válido" };
    const ctx = await billingContext(tenantSlug, { operation: "edit" });
    const q = await prisma.invoice.findFirst({ where: { id, tenantId: ctx.tenant.id, kind: "QUOTE" } });
    if (!q) return { error: "Presupuesto no encontrado" };
    if (q.status === "INVOICED") return { error: "Este presupuesto ya está facturado" };
    const settings = status === "SENT" ? await getBillingSettings(ctx.tenant.id) : null;
    await prisma.invoice.update({
      where: { id },
      data: { status, ...(settings ? { sentAt: q.sentAt ?? new Date(), ...issuerSnapshot(settings) } : {}) },
    });
    await logDocActivity(ctx, q, `marcó ${ref(q)} como ${QUOTE_STATUS_LABEL[status]}`);
    revalidateTenant(tenantSlug);
    return { success: true as const };
  } catch (err) {
    return fail(err, "No se pudo cambiar el estado");
  }
}

export async function convertQuoteToInvoice(tenantSlug: string, id: string) {
  try {
    const ctx = await billingContext(tenantSlug, { operation: "create" });
    const tenantId = ctx.tenant.id;
    const q = await prisma.invoice.findFirst({ where: { id, tenantId, kind: "QUOTE" }, include: { lines: { orderBy: { position: "asc" } } } });
    if (!q) return { error: "Presupuesto no encontrado" };
    if (q.status === "INVOICED") return { error: "Este presupuesto ya se ha convertido en factura" };
    if (q.status === "REJECTED") return { error: "No se puede facturar un presupuesto rechazado" };
    const settings = await getBillingSettings(tenantId);
    const lines = q.lines.map((l) => ({ description: l.description, quantity: l.quantity, unitPrice: l.unitPrice, discountPct: l.discountPct, vatRate: l.vatRate }));
    const inv = await prisma.$transaction(async (tx) => {
      // Claim the quote first so a double click cannot create two invoices.
      const claimed = await tx.invoice.updateMany({ where: { id: q.id, tenantId, status: { notIn: ["INVOICED", "REJECTED"] } }, data: { status: "INVOICED" } });
      if (claimed.count === 0) throw new BillingError("Este presupuesto ya se ha convertido en factura");
      return tx.invoice.create({
        data: {
          ...copyClient(q),
          ...totalsData(lines, q.irpfRate),
          tenantId,
          kind: "INVOICE",
          type: "ORDINARY",
          status: "DRAFT",
          series: settings.invoiceSeries,
          irpfRate: q.irpfRate,
          paymentMethod: q.paymentMethod || settings.paymentMethod,
          title: q.title,
          notes: q.notes,
          sourceQuoteId: q.id,
          createdById: ctx.userId,
          lines: { create: linesCreate(lines) },
        },
      });
    });
    await logDocActivity(ctx, q, `convirtió ${ref(q)} en factura (${money(inv.total)})`);
    revalidateTenant(tenantSlug);
    return { success: true as const, id: inv.id };
  } catch (err) {
    return fail(err, "No se pudo convertir en factura");
  }
}

// ---------------------------------------------------------------------------
// Email
// ---------------------------------------------------------------------------

export async function sendDocumentEmail(
  tenantSlug: string,
  id: string,
  input: { to: string; subject: string; body: string; mode: "send" | "log"; attachPdf?: boolean }
) {
  try {
    const ctx = await billingContext(tenantSlug, { operation: "edit" });
    const doc = await prisma.invoice.findFirst({ where: { id, tenantId: ctx.tenant.id } });
    if (!doc) return { error: "Documento no encontrado" };
    if (doc.kind === "INVOICE" && doc.status === "DRAFT") return { error: "Emite la factura antes de enviarla" };
    const mode = input.mode === "log" ? "log" : "send";
    // The PDF goes attached only when asked for (and only when actually sending).
    let attachments: EmailAttachment[] | undefined;
    if (input.attachPdf && mode === "send") {
      const printable = await loadPrintableDoc(ctx.tenant.id, id);
      if (!printable) return { error: "Documento no encontrado" };
      const filename = pdfFilename(printable);
      const pdf = await renderDocumentPdf(await buildPrintData(printable), { title: filename.replace(/\.pdf$/, "") });
      attachments = [{ filename, content: pdf, contentType: "application/pdf" }];
    }
    const res = await deliverEmail(ctx, {
      companyId: doc.companyId,
      leadId: doc.leadId,
      to: input.to,
      subject: input.subject,
      body: input.body,
      mode,
      attachments,
    });
    if ("error" in res) return { error: res.error ?? "No se pudo enviar el email" };
    const settings = doc.kind === "QUOTE" && doc.status === "DRAFT" ? await getBillingSettings(ctx.tenant.id) : null;
    await prisma.invoice.update({
      where: { id },
      data: { sentAt: new Date(), ...(settings ? { status: "SENT", ...issuerSnapshot(settings) } : {}) },
    });
    revalidateTenant(tenantSlug);
    return { success: true as const, status: res.status };
  } catch (err) {
    return fail(err, "No se pudo enviar el documento");
  }
}

// ---------------------------------------------------------------------------
// Settings & module install
// ---------------------------------------------------------------------------

export type BillingSettingsInput = {
  legalName: string;
  taxId: string;
  address: string;
  zip: string;
  city: string;
  province: string;
  country: string;
  email: string;
  phone: string;
  website: string;
  iban: string;
  logoUrl: string;
  invoiceSeries: string;
  rectifyingSeries: string;
  quoteSeries: string;
  defaultVatRate: number;
  defaultIrpfRate: number;
  paymentTermsDays: number;
  paymentMethod: string;
  invoiceFooter: string;
  quoteTerms: string;
  quoteValidityDays: number;
  coverTitle: string;
  coverSubtitle: string;
  coverImageUrl: string;
  coverColor: string;
  coverIntro: string;
};

const isUrl = (v: string | null) => !v || /^https?:\/\/\S+$/i.test(v);

export async function saveBillingSettings(tenantSlug: string, input: BillingSettingsInput) {
  try {
    const ctx = await billingContext(tenantSlug, { adminOnly: true });
    const series = [input.invoiceSeries, input.rectifyingSeries, input.quoteSeries].map((x) => (x ?? "").trim().toUpperCase());
    if (series.some((x) => !/^[A-Z0-9]{1,6}$/.test(x))) return { error: "Las series deben tener entre 1 y 6 letras o números" };
    if (new Set(series).size !== 3) return { error: "Las tres series deben ser distintas" };
    const taxId = input.taxId ? normalizeTaxId(input.taxId) : null;
    if (taxId && !isSpanishTaxId(taxId)) return { error: "El NIF/CIF del emisor no tiene un formato válido" };
    const email = str(input.email, 200);
    if (email && !EMAIL_RE.test(email)) return { error: "Email no válido" };
    const iban = input.iban ? input.iban.toUpperCase().replace(/\s/g, "") : null;
    if (iban && !/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(iban)) return { error: "IBAN no válido" };
    const logoUrl = str(input.logoUrl, 1000);
    const coverImageUrl = str(input.coverImageUrl, 1000);
    if (!isUrl(logoUrl) || !isUrl(coverImageUrl)) return { error: "Las URLs de imagen deben empezar por http:// o https://" };
    const vat = Number(input.defaultVatRate);
    const irpf = Number(input.defaultIrpfRate);
    if (!(VAT_RATES as readonly number[]).includes(vat)) return { error: "IVA por defecto no válido" };
    if (!(IRPF_RATES as readonly number[]).includes(irpf)) return { error: "IRPF por defecto no válido" };
    const days = Math.round(Number(input.paymentTermsDays));
    const validity = Math.round(Number(input.quoteValidityDays));
    if (!(days >= 0 && days <= 365)) return { error: "Los días de vencimiento deben estar entre 0 y 365" };
    if (!(validity >= 1 && validity <= 365)) return { error: "La validez del presupuesto debe estar entre 1 y 365 días" };
    const color = (input.coverColor ?? "").trim();

    const data = {
      legalName: str(input.legalName, 300),
      taxId,
      address: str(input.address, 300),
      zip: str(input.zip, 20),
      city: str(input.city, 120),
      province: str(input.province, 120),
      country: str(input.country, 120) ?? "España",
      email,
      phone: str(input.phone, 50),
      website: str(input.website, 300),
      iban,
      logoUrl,
      invoiceSeries: series[0],
      rectifyingSeries: series[1],
      quoteSeries: series[2],
      defaultVatRate: vat,
      defaultIrpfRate: irpf,
      paymentTermsDays: days,
      paymentMethod: str(input.paymentMethod, 120) ?? "Transferencia bancaria",
      invoiceFooter: str(input.invoiceFooter, 5000),
      quoteTerms: str(input.quoteTerms, 10000),
      quoteValidityDays: validity,
      coverTitle: str(input.coverTitle, 200) ?? "Propuesta comercial",
      coverSubtitle: str(input.coverSubtitle, 300),
      coverImageUrl,
      coverColor: /^#[0-9a-fA-F]{6}$/.test(color) ? color : "#2f6bff",
      coverIntro: str(input.coverIntro, 5000),
    };
    await prisma.billingSettings.upsert({ where: { tenantId: ctx.tenant.id }, create: { ...data, tenantId: ctx.tenant.id }, update: data });
    revalidateTenant(tenantSlug);
    return { success: true as const };
  } catch (err) {
    return fail(err, "No se pudieron guardar los ajustes");
  }
}

export async function setBillingModule(tenantSlug: string, installed: boolean) {
  try {
    const ctx = await requireActionContext(tenantSlug, { adminOnly: true });
    const current = ctx.tenant.modules ?? [];
    const modules = installed ? [...new Set([...current, BILLING_MODULE])] : current.filter((m) => m !== BILLING_MODULE);
    await prisma.tenant.update({ where: { id: ctx.tenant.id }, data: { modules } });
    revalidateTenant(tenantSlug);
    return { success: true as const, installed };
  } catch (err) {
    return fail(err, installed ? "No se pudo instalar el módulo" : "No se pudo desinstalar el módulo");
  }
}
