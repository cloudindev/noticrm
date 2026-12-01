import React from "react";
import { computeTotals, fmtDate, lineAmounts, money, num, unitMoney } from "../calc";
import { CoverPage } from "./cover-preview";

export type PrintData = {
  kind: "INVOICE" | "QUOTE";
  type: "ORDINARY" | "RECTIFYING";
  status: string;
  fullNumber: string | null;
  issueDate: string | null;
  dueDate: string | null;
  validUntil: string | null;
  title: string | null;
  notes: string | null;
  terms: string | null;
  paymentMethod: string | null;
  irpfRate: number;
  currency: string;
  rectifies: { fullNumber: string | null; issueDate: string | null } | null;
  rectificationReason: string | null;
  issuer: { name: string | null; taxId: string | null; address: string | null; email: string | null; phone: string | null; website: string | null; iban: string | null; logoUrl: string | null };
  client: { name: string | null; taxId: string | null; address: string | null; email: string | null };
  lines: { description: string; quantity: number; unitPrice: number; discountPct: number; vatRate: number }[];
  footer: string | null;
  cover: { showCover: boolean; title: string; subtitle: string; imageUrl: string; color: string; intro: string };
  hash: string | null;
  verification: string | null;
};

/** A4 printable invoice/quote. Layout follows the content required by the Spanish invoicing regulation (RD 1619/2012, art. 6). */
export function PrintDocument({ d }: { d: PrintData }) {
  const totals = computeTotals(d.lines, d.irpfRate);
  const isQuote = d.kind === "QUOTE";
  const isRect = d.type === "RECTIFYING";
  const heading = isQuote ? "PRESUPUESTO" : isRect ? "FACTURA RECTIFICATIVA" : d.status === "DRAFT" ? "BORRADOR DE FACTURA" : "FACTURA";
  const showDiscount = d.lines.some((l) => l.discountPct);
  const accent = isQuote && /^#[0-9a-fA-F]{6}$/.test(d.cover.color) ? d.cover.color : "#18181b";

  return (
    <div className="print-root flex flex-col items-center gap-8 py-8 print:gap-0 print:py-0">
      {isQuote && d.cover.showCover && (
        <div className="print-page print-cover shadow-lg print:shadow-none">
          <CoverPage
            cover={d.cover}
            issuerName={d.issuer.name}
            logoUrl={d.issuer.logoUrl}
            clientName={d.client.name}
            number={d.fullNumber}
            date={d.issueDate ? fmtDate(d.issueDate) : null}
            scale="page"
          />
        </div>
      )}

      <div className="print-page print-sheet relative flex min-h-[297mm] w-[210mm] flex-col bg-white px-[16mm] py-[14mm] text-[9.5pt] leading-snug text-zinc-900 shadow-lg print:shadow-none">
        {d.status === "DRAFT" && !isQuote && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden print:fixed">
            <span className="rotate-[-30deg] text-[80pt] font-black tracking-widest text-zinc-100">BORRADOR</span>
          </div>
        )}

        {/* Header */}
        <header className="relative flex items-start justify-between gap-8">
          <div className="min-w-0">
            {d.issuer.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={d.issuer.logoUrl} alt="" className="mb-3 h-12 max-w-[60mm] object-contain object-left" />
            ) : null}
            <div className="text-[12pt] font-semibold">{d.issuer.name || "—"}</div>
            <div className="mt-1 space-y-0.5 text-zinc-600">
              <div>NIF: {d.issuer.taxId || "—"}</div>
              {d.issuer.address && <div>{d.issuer.address}</div>}
              {(d.issuer.email || d.issuer.phone) && <div>{[d.issuer.email, d.issuer.phone].filter(Boolean).join(" · ")}</div>}
              {d.issuer.website && <div>{d.issuer.website}</div>}
            </div>
          </div>
          <div className="shrink-0 text-right">
            <div className="text-[15pt] font-bold tracking-wide" style={{ color: accent }}>
              {heading}
            </div>
            <table className="mt-2 ml-auto text-[9pt]">
              <tbody>
                <tr>
                  <td className="pr-3 text-zinc-500">Número</td>
                  <td className="font-semibold">{d.fullNumber ?? "Pendiente de emisión"}</td>
                </tr>
                <tr>
                  <td className="pr-3 text-zinc-500">{isQuote ? "Fecha" : "Fecha de expedición"}</td>
                  <td>{fmtDate(d.issueDate)}</td>
                </tr>
                {!isQuote && d.dueDate && (
                  <tr>
                    <td className="pr-3 text-zinc-500">Vencimiento</td>
                    <td>{fmtDate(d.dueDate)}</td>
                  </tr>
                )}
                {isQuote && d.validUntil && (
                  <tr>
                    <td className="pr-3 text-zinc-500">Válido hasta</td>
                    <td>{fmtDate(d.validUntil)}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </header>

        {/* Client */}
        <section className="relative mt-8 grid grid-cols-2 gap-6">
          <div className="rounded-md border border-zinc-200 px-4 py-3">
            <div className="mb-1 text-[7.5pt] font-semibold uppercase tracking-wider text-zinc-400">{isQuote ? "Cliente" : "Destinatario"}</div>
            <div className="text-[10.5pt] font-semibold">{d.client.name || "—"}</div>
            <div className="mt-0.5 space-y-0.5 text-zinc-600">
              <div>NIF: {d.client.taxId || "—"}</div>
              {d.client.address && <div>{d.client.address}</div>}
              {d.client.email && <div>{d.client.email}</div>}
            </div>
          </div>
          {isRect && (
            <div className="rounded-md border border-amber-300 bg-amber-50 px-4 py-3">
              <div className="mb-1 text-[7.5pt] font-semibold uppercase tracking-wider text-amber-700">Rectifica a</div>
              <div className="font-semibold">
                Factura {d.rectifies?.fullNumber ?? "—"}
                {d.rectifies?.issueDate ? ` de ${fmtDate(d.rectifies.issueDate)}` : ""}
              </div>
              <div className="mt-1 text-zinc-700">Motivo: {d.rectificationReason || "—"}</div>
              <div className="mt-1 text-[8pt] text-zinc-500">Rectificación por diferencias (art. 15 RD 1619/2012)</div>
            </div>
          )}
        </section>

        {d.title && <div className="relative mt-6 text-[11pt] font-semibold">{d.title}</div>}

        {/* Lines */}
        <table className="relative mt-4 w-full border-collapse text-[9pt]">
          <thead>
            <tr className="border-b-2 text-left text-[7.5pt] uppercase tracking-wider text-zinc-500" style={{ borderColor: accent }}>
              <th className="py-2 pr-2 font-semibold">Descripción</th>
              <th className="w-[16mm] py-2 px-1 text-right font-semibold">Cant.</th>
              <th className="w-[24mm] py-2 px-1 text-right font-semibold">Precio</th>
              {showDiscount && <th className="w-[14mm] py-2 px-1 text-right font-semibold">Dto.</th>}
              <th className="w-[13mm] py-2 px-1 text-right font-semibold">IVA</th>
              <th className="w-[26mm] py-2 pl-1 text-right font-semibold">Importe</th>
            </tr>
          </thead>
          <tbody>
            {d.lines.map((l, i) => (
              <tr key={i} className="break-inside-avoid border-b border-zinc-200 align-top">
                <td className="whitespace-pre-line py-2 pr-2">{l.description}</td>
                <td className="py-2 px-1 text-right tabular-nums">{num(l.quantity)}</td>
                <td className="py-2 px-1 text-right tabular-nums">{unitMoney(l.unitPrice, d.currency)}</td>
                {showDiscount && <td className="py-2 px-1 text-right tabular-nums">{l.discountPct ? `${num(l.discountPct)} %` : ""}</td>}
                <td className="py-2 px-1 text-right tabular-nums">{l.vatRate} %</td>
                <td className="py-2 pl-1 text-right tabular-nums">{money(lineAmounts(l).net / 100, d.currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Totals */}
        <section className="relative mt-5 flex justify-end break-inside-avoid">
          <table className="w-[86mm] text-[9pt]">
            <tbody>
              {totals.discountTotal !== 0 && (
                <>
                  <tr>
                    <td className="py-0.5 text-zinc-500">Suma</td>
                    <td className="py-0.5 text-right tabular-nums">{money(totals.subtotal, d.currency)}</td>
                  </tr>
                  <tr>
                    <td className="py-0.5 text-zinc-500">Descuentos</td>
                    <td className="py-0.5 text-right tabular-nums">{money(-totals.discountTotal, d.currency)}</td>
                  </tr>
                </>
              )}
              <tr>
                <td className="py-0.5 text-zinc-500">Base imponible</td>
                <td className="py-0.5 text-right tabular-nums">{money(totals.taxBase, d.currency)}</td>
              </tr>
              {totals.vatBreakdown.map((b) => (
                <tr key={b.rate}>
                  <td className="py-0.5 text-zinc-500">
                    IVA {b.rate} % sobre {money(b.base, d.currency)}
                  </td>
                  <td className="py-0.5 text-right tabular-nums">{money(b.vat, d.currency)}</td>
                </tr>
              ))}
              {d.irpfRate > 0 && (
                <tr>
                  <td className="py-0.5 text-zinc-500">Retención IRPF {d.irpfRate} %</td>
                  <td className="py-0.5 text-right tabular-nums">{money(-totals.irpfTotal, d.currency)}</td>
                </tr>
              )}
              <tr className="border-t-2" style={{ borderColor: accent }}>
                <td className="pt-2 text-[11pt] font-bold">Total</td>
                <td className="pt-2 text-right text-[11pt] font-bold tabular-nums">{money(totals.total, d.currency)}</td>
              </tr>
            </tbody>
          </table>
        </section>

        {totals.vatBreakdown.some((b) => b.rate === 0) && (
          <p className="relative mt-3 text-[8pt] text-zinc-500">
            Operación exenta o no sujeta a IVA en las líneas al 0 % (indíquese el artículo de la Ley 37/1992 aplicable en las notas).
          </p>
        )}

        {/* Payment / notes / terms */}
        <section className="relative mt-8 space-y-4 break-inside-avoid text-[8.5pt]">
          {!isQuote && (d.paymentMethod || d.issuer.iban) && (
            <div>
              <div className="mb-0.5 text-[7.5pt] font-semibold uppercase tracking-wider text-zinc-400">Forma de pago</div>
              <div>
                {[
                  d.paymentMethod,
                  d.issuer.iban && (!d.paymentMethod || /transfer/i.test(d.paymentMethod)) ? `IBAN ${d.issuer.iban.replace(/\s+/g, "").replace(/(.{4})/g, "$1 ").trim()}` : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </div>
            </div>
          )}
          {d.notes && (
            <div>
              <div className="mb-0.5 text-[7.5pt] font-semibold uppercase tracking-wider text-zinc-400">Notas</div>
              <div className="whitespace-pre-line text-zinc-700">{d.notes}</div>
            </div>
          )}
          {isQuote && d.terms && (
            <div>
              <div className="mb-0.5 text-[7.5pt] font-semibold uppercase tracking-wider text-zinc-400">Condiciones</div>
              <div className="whitespace-pre-line text-zinc-700">{d.terms}</div>
            </div>
          )}
          {isQuote && (
            <div className="grid grid-cols-2 gap-10 pt-6">
              <div className="border-t border-zinc-300 pt-1.5 text-zinc-500">Aceptado por el cliente (firma y fecha)</div>
              <div className="border-t border-zinc-300 pt-1.5 text-zinc-500">{d.issuer.name}</div>
            </div>
          )}
        </section>

        {/* Footer */}
        <footer className="relative mt-auto space-y-2 pt-8 text-[7.5pt] text-zinc-500">
          {d.hash && d.verification && (
            <div className="break-inside-avoid rounded border border-zinc-200 px-3 py-2">
              <div className="font-semibold text-zinc-600">
                Registro de facturación encadenado · Huella {d.hash.slice(0, 8)}…{d.hash.slice(-8)}
              </div>
              <div className="mt-0.5 break-all font-mono text-[6.5pt] leading-tight">{d.verification}</div>
              <div className="mt-0.5 break-all font-mono text-[6.5pt] leading-tight">SHA-256: {d.hash}</div>
            </div>
          )}
          {d.footer && <div className="whitespace-pre-line">{d.footer}</div>}
        </footer>
      </div>
    </div>
  );
}
