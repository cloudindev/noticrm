import React from "react";
// react-pdf's <Image> is imported as PdfImage: it draws into the PDF and has no `alt` prop, so
// jsx-a11y/alt-text (which targets <img>/<Image>) does not apply.
import { Defs, Document, Font, Image as PdfImage, LinearGradient, Page, Rect, Stop, StyleSheet, Svg, Text, View } from "@react-pdf/renderer";
import { computeTotals, fmtDate, lineAmounts, money, num, unitMoney } from "../calc";
import type { PrintData } from "../components/print-document";
import { pdfText as t } from "./text";

// Server-side PDF version of components/print-document.tsx (+ the quote cover of
// components/cover-preview.tsx). Keep both in sync: same blocks, order, labels and rules.
// Note: avoid `lineHeight` on paginated pages: react-pdf 4 measures it taller than it draws,
// which breaks pages early and drops the fixed page-number footer.

export type PdfImages = { logo: string | null; cover: string | null };

// react-pdf hyphenates with English patterns and inserts "-" (e.g. "Consul-toría"), unlike the
// browser. Wrap at spaces only, like the print view; very long tokens (URLs, references…) may
// break after a separator or every 16 characters, without adding a hyphen, so they never overflow.
Font.registerHyphenationCallback((word) => {
  if (word.length <= 24) return [word];
  const parts = word.split(/(?<=[/\-_.?&=,;:])/).flatMap((p) => p.match(/.{1,16}/g) ?? [p]);
  return parts.map((string) => ({ string, hyphen: null }));
});

/** Courier is monospaced (0.6 em per glyph): split long codes into lines ourselves, without hyphens. */
const monoLines = (text: string, width: number, fontSize: number) => {
  const per = Math.max(1, Math.floor(width / (fontSize * 0.6)));
  return text.match(new RegExp(`.{1,${per}}`, "g")) ?? [];
};

const Z = {
  900: "#18181b",
  700: "#3f3f46",
  600: "#52525b",
  500: "#71717a",
  400: "#a1a1aa",
  300: "#d4d4d8",
  200: "#e4e4e7",
  100: "#f4f4f5",
};
const HEX = /^#[0-9a-fA-F]{6}$/;

const s = StyleSheet.create({
  page: { paddingTop: "14mm", paddingBottom: "18mm", paddingHorizontal: "16mm", fontFamily: "Helvetica", fontSize: 9.5, color: Z[900] },
  row: { flexDirection: "row" },
  muted: { color: Z[600] },
  label: { fontSize: 7.5, fontFamily: "Helvetica-Bold", textTransform: "uppercase", letterSpacing: 0.8, color: Z[400], marginBottom: 2 },
  bold: { fontFamily: "Helvetica-Bold" },
  th: { fontSize: 7.5, fontFamily: "Helvetica-Bold", textTransform: "uppercase", letterSpacing: 0.8, color: Z[500], paddingVertical: 6 },
  td: { paddingVertical: 6 },
  right: { textAlign: "right" },
  // ≈ the print view's leading-snug + space-y-0.5 for stacked address lines (no lineHeight: see above).
  line: { marginTop: 2.5 },
});

/** Printable width inside the page padding (A4 = 595.28 pt, 16 mm per side). */
const A4 = { w: 595.28, h: 841.89 };
const CONTENT_WIDTH = A4.w - 2 * (16 * 72) / 25.4;

const COL = { qty: "16mm", price: "24mm", disc: "14mm", vat: "13mm", amount: "26mm" };

export function PdfDocument({ d, images, title }: { d: PrintData; images: PdfImages; title?: string }) {
  const totals = computeTotals(d.lines, d.irpfRate);
  const isQuote = d.kind === "QUOTE";
  const isRect = d.type === "RECTIFYING";
  const heading = isQuote ? "PRESUPUESTO" : isRect ? "FACTURA RECTIFICATIVA" : d.status === "DRAFT" ? "BORRADOR DE FACTURA" : "FACTURA";
  const showDiscount = d.lines.some((l) => l.discountPct);
  const accent = isQuote && HEX.test(d.cover.color) ? d.cover.color : Z[900];
  const m = (n: number) => t(money(n, d.currency));
  const docRef = `${isQuote ? "Presupuesto" : "Factura"} ${d.fullNumber ?? ""}`.trim();

  return (
    <Document title={t(title ?? docRef)} author={t(d.issuer.name ?? "")} creator="NotiCRM" producer="NotiCRM" language="es">
      {isQuote && d.cover.showCover && <CoverPdfPage d={d} images={images} />}

      <Page size="A4" style={s.page}>
        {d.status === "DRAFT" && !isQuote && (
          <View fixed style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ fontSize: 80, fontFamily: "Helvetica-Bold", letterSpacing: 6, color: Z[100], transform: "rotate(-30deg)" }}>BORRADOR</Text>
          </View>
        )}

        {/* Header */}
        <View style={[s.row, { justifyContent: "space-between", alignItems: "flex-start" }]}>
          <View style={{ flexShrink: 1, paddingRight: 24 }}>
            {images.logo && <PdfImage src={images.logo} style={{ height: 36, maxWidth: "60mm", objectFit: "contain", objectPosition: "left", marginBottom: 9 }} />}
            <Text style={[s.bold, { fontSize: 12 }]}>{t(d.issuer.name || "—")}</Text>
            <View style={[s.muted, { marginTop: 1.5 }]}>
              <Text style={s.line}>NIF: {t(d.issuer.taxId || "—")}</Text>
              {d.issuer.address && <Text style={s.line}>{t(d.issuer.address)}</Text>}
              {(d.issuer.email || d.issuer.phone) && <Text style={s.line}>{t([d.issuer.email, d.issuer.phone].filter(Boolean).join(" · "))}</Text>}
              {d.issuer.website && <Text style={s.line}>{t(d.issuer.website)}</Text>}
            </View>
          </View>
          <View style={{ alignItems: "flex-end", flexShrink: 0 }}>
            <Text style={{ fontSize: 15, fontFamily: "Helvetica-Bold", letterSpacing: 0.6, color: accent }}>{heading}</Text>
            {/* Same as the print view's right-aligned two-column table. */}
            <View style={[s.row, { marginTop: 4, fontSize: 9 }]}>
              <View style={{ paddingRight: 9, color: Z[500], alignItems: "flex-end" }}>
                <Text style={s.line}>Número</Text>
                <Text style={s.line}>{isQuote ? "Fecha" : "Fecha de expedición"}</Text>
                {!isQuote && d.dueDate && <Text style={s.line}>Vencimiento</Text>}
                {isQuote && d.validUntil && <Text style={s.line}>Válido hasta</Text>}
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <Text style={[s.bold, s.line]}>{t(d.fullNumber ?? "Pendiente de emisión")}</Text>
                <Text style={s.line}>{fmtDate(d.issueDate)}</Text>
                {!isQuote && d.dueDate && <Text style={s.line}>{fmtDate(d.dueDate)}</Text>}
                {isQuote && d.validUntil && <Text style={s.line}>{fmtDate(d.validUntil)}</Text>}
              </View>
            </View>
          </View>
        </View>

        {/* Client */}
        <View style={[s.row, { marginTop: 24 }]}>
          <View style={{ flex: 1, borderWidth: 1, borderColor: Z[200], borderRadius: 4, paddingVertical: 9, paddingHorizontal: 12, marginRight: 9 }}>
            <Text style={s.label}>{isQuote ? "Cliente" : "Destinatario"}</Text>
            <Text style={[s.bold, { fontSize: 10.5 }]}>{t(d.client.name || "—")}</Text>
            <View style={[s.muted, { marginTop: 0.5 }]}>
              <Text style={s.line}>NIF: {t(d.client.taxId || "—")}</Text>
              {d.client.address && <Text style={s.line}>{t(d.client.address)}</Text>}
              {d.client.email && <Text style={s.line}>{t(d.client.email)}</Text>}
            </View>
          </View>
          {isRect ? (
            <View style={{ flex: 1, borderWidth: 1, borderColor: "#fcd34d", backgroundColor: "#fffbeb", borderRadius: 4, paddingVertical: 9, paddingHorizontal: 12, marginLeft: 9 }}>
              <Text style={[s.label, { color: "#b45309" }]}>Rectifica a</Text>
              <Text style={s.bold}>
                Factura {t(d.rectifies?.fullNumber ?? "—")}
                {d.rectifies?.issueDate ? ` de ${fmtDate(d.rectifies.issueDate)}` : ""}
              </Text>
              <Text style={{ marginTop: 3, color: Z[700] }}>Motivo: {t(d.rectificationReason || "—")}</Text>
              <Text style={{ marginTop: 3, fontSize: 8, color: Z[500] }}>Rectificación por diferencias (art. 15 RD 1619/2012)</Text>
            </View>
          ) : (
            <View style={{ flex: 1, marginLeft: 9 }} />
          )}
        </View>

        {d.title && <Text style={[s.bold, { marginTop: 18, fontSize: 11 }]}>{t(d.title)}</Text>}

        {/* Lines */}
        <View style={{ marginTop: 12, fontSize: 9 }}>
          <View style={[s.row, { borderBottomWidth: 2, borderBottomColor: accent }]} fixed>
            <Text style={[s.th, { flex: 1, paddingRight: 6 }]}>Descripción</Text>
            <Text style={[s.th, s.right, { width: COL.qty, paddingHorizontal: 3 }]}>Cant.</Text>
            <Text style={[s.th, s.right, { width: COL.price, paddingHorizontal: 3 }]}>Precio</Text>
            {showDiscount && <Text style={[s.th, s.right, { width: COL.disc, paddingHorizontal: 3 }]}>Dto.</Text>}
            <Text style={[s.th, s.right, { width: COL.vat, paddingHorizontal: 3 }]}>IVA</Text>
            <Text style={[s.th, s.right, { width: COL.amount, paddingLeft: 3 }]}>Importe</Text>
          </View>
          {d.lines.map((l, i) => (
            <View key={i} wrap={false} style={[s.row, { borderBottomWidth: 1, borderBottomColor: Z[200], alignItems: "flex-start" }]}>
              <Text style={[s.td, { flex: 1, paddingRight: 6 }]}>{t(l.description)}</Text>
              <Text style={[s.td, s.right, { width: COL.qty, paddingHorizontal: 3 }]}>{t(num(l.quantity))}</Text>
              <Text style={[s.td, s.right, { width: COL.price, paddingHorizontal: 3 }]}>{t(unitMoney(l.unitPrice, d.currency))}</Text>
              {showDiscount && <Text style={[s.td, s.right, { width: COL.disc, paddingHorizontal: 3 }]}>{l.discountPct ? t(`${num(l.discountPct)} %`) : ""}</Text>}
              <Text style={[s.td, s.right, { width: COL.vat, paddingHorizontal: 3 }]}>{l.vatRate} %</Text>
              <Text style={[s.td, s.right, { width: COL.amount, paddingLeft: 3 }]}>{m(lineAmounts(l).net / 100)}</Text>
            </View>
          ))}
        </View>

        {/* Totals */}
        <View wrap={false} style={[s.row, { marginTop: 15, justifyContent: "flex-end", fontSize: 9 }]}>
          <View style={{ width: "86mm" }}>
            {totals.discountTotal !== 0 && (
              <>
                <TotalRow label="Suma" value={m(totals.subtotal)} />
                <TotalRow label="Descuentos" value={m(-totals.discountTotal)} />
              </>
            )}
            <TotalRow label="Base imponible" value={m(totals.taxBase)} />
            {totals.vatBreakdown.map((b) => (
              <TotalRow key={b.rate} label={t(`IVA ${b.rate} % sobre ${money(b.base, d.currency)}`)} value={m(b.vat)} />
            ))}
            {d.irpfRate > 0 && <TotalRow label={`Retención IRPF ${d.irpfRate} %`} value={m(-totals.irpfTotal)} />}
            <View style={[s.row, { justifyContent: "space-between", borderTopWidth: 2, borderTopColor: accent, marginTop: 3, paddingTop: 6 }]}>
              <Text style={[s.bold, { fontSize: 11 }]}>Total</Text>
              <Text style={[s.bold, { fontSize: 11 }]}>{m(totals.total)}</Text>
            </View>
          </View>
        </View>

        {totals.vatBreakdown.some((b) => b.rate === 0) && (
          <Text style={{ marginTop: 9, fontSize: 8, color: Z[500] }}>
            Operación exenta o no sujeta a IVA en las líneas al 0 % (indíquese el artículo de la Ley 37/1992 aplicable en las notas).
          </Text>
        )}

        {/* Payment / notes / terms */}
        <View style={{ marginTop: 24, fontSize: 8.5 }}>
          {!isQuote && (d.paymentMethod || d.issuer.iban) && (
            <View wrap={false} style={{ marginBottom: 12 }}>
              <Text style={s.label}>Forma de pago</Text>
              <Text>
                {t(
                  [
                    d.paymentMethod,
                    d.issuer.iban && (!d.paymentMethod || /transfer/i.test(d.paymentMethod))
                      ? `IBAN ${d.issuer.iban.replace(/\s+/g, "").replace(/(.{4})/g, "$1 ").trim()}`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")
                )}
              </Text>
            </View>
          )}
          {d.notes && (
            <View style={{ marginBottom: 12 }}>
              <Text style={s.label}>Notas</Text>
              <Text style={{ color: Z[700] }}>{t(d.notes)}</Text>
            </View>
          )}
          {isQuote && d.terms && (
            <View style={{ marginBottom: 12 }}>
              <Text style={s.label}>Condiciones</Text>
              <Text style={{ color: Z[700] }}>{t(d.terms)}</Text>
            </View>
          )}
          {isQuote && (
            <View wrap={false} style={[s.row, { paddingTop: 18 }]}>
              <View style={{ flex: 1, borderTopWidth: 1, borderTopColor: Z[300], paddingTop: 4, marginRight: 15, color: Z[500] }}>
                <Text>Aceptado por el cliente (firma y fecha)</Text>
              </View>
              <View style={{ flex: 1, borderTopWidth: 1, borderTopColor: Z[300], paddingTop: 4, marginLeft: 15, color: Z[500] }}>
                <Text>{t(d.issuer.name ?? "")}</Text>
              </View>
            </View>
          )}
        </View>

        {/* Footer */}
        {((d.hash && d.verification) || d.footer) && (
        <View style={{ marginTop: "auto", paddingTop: 24, fontSize: 7.5, color: Z[500] }}>
          {d.hash && d.verification && (
            <View wrap={false} style={{ borderWidth: 1, borderColor: Z[200], borderRadius: 3, paddingVertical: 6, paddingHorizontal: 9, marginBottom: 6 }}>
              <Text style={[s.bold, { color: Z[600] }]}>
                Registro de facturación encadenado · Huella {d.hash.slice(0, 8)}…{d.hash.slice(-8)}
              </Text>
              <View style={{ marginTop: 2, fontFamily: "Courier", fontSize: 6.5 }}>
                {monoLines(t(d.verification), CONTENT_WIDTH - 20, 6.5).map((chunk, i) => (
                  <Text key={i}>{chunk}</Text>
                ))}
              </View>
              <Text style={{ marginTop: 2, fontFamily: "Courier", fontSize: 6.5 }}>SHA-256: {d.hash}</Text>
            </View>
          )}
          {d.footer && <Text style={{ marginTop: 3 }}>{t(d.footer)}</Text>}
        </View>
        )}

        <Text
          fixed
          style={{ position: "absolute", bottom: 22, left: 45, right: 45, fontSize: 7, color: Z[400], textAlign: "right" }}
          render={({ pageNumber, totalPages }) => `${t(docRef)} · Página ${pageNumber} de ${totalPages}`}
        />
      </Page>
    </Document>
  );
}

function TotalRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={[s.row, { justifyContent: "space-between", paddingVertical: 1.5 }]}>
      <Text style={{ color: Z[500] }}>{label}</Text>
      <Text>{value}</Text>
    </View>
  );
}

function CoverPdfPage({ d, images }: { d: PrintData; images: PdfImages }) {
  const color = HEX.test(d.cover.color) ? d.cover.color : "#2f6bff";
  const cover = d.cover;
  return (
    <Page size="A4" style={{ fontFamily: "Helvetica", color: Z[900], backgroundColor: "#ffffff" }}>
      <View style={{ height: A4.h * 0.48, backgroundColor: color, position: "relative" }}>
        {images.cover && <PdfImage src={images.cover} style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%", objectFit: "cover", opacity: 0.9 }} />}
        {/* Same gradient as the print view: transparent until 40 %, then the colour at 80 % opacity. */}
        <Svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ position: "absolute", top: 0, left: 0, width: A4.w, height: A4.h * 0.48 }}>
          <Defs>
            {/* react-pdf ignores stop offsets and skews objectBoundingBox gradients: use user space from y=40. */}
            <LinearGradient id="coverFade" x1="0" y1="40" x2="0" y2="100" gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor={color} stopOpacity={0} />
              <Stop offset="1" stopColor={color} stopOpacity={0.8} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100" height="100" fill="url(#coverFade)" />
        </Svg>
        <View style={{ position: "absolute", top: "14mm", left: "18mm", right: "18mm", flexDirection: "row", alignItems: "center" }}>
          {images.logo ? (
            <View style={{ backgroundColor: "#ffffff", borderRadius: 3, padding: 4.5 }}>
              <PdfImage src={images.logo} style={{ height: 27, maxWidth: "60mm", objectFit: "contain" }} />
            </View>
          ) : (
            <Text style={{ fontSize: 13.5, fontFamily: "Helvetica-Bold", color: "#ffffff" }}>{t(d.issuer.name ?? "")}</Text>
          )}
        </View>
      </View>
      <View style={{ flex: 1, paddingTop: "16mm", paddingBottom: "18mm", paddingHorizontal: "18mm", flexDirection: "column" }}>
        <View style={{ width: 48, height: 3, borderRadius: 2, backgroundColor: color, marginBottom: 24 }} />
        <Text style={{ fontSize: 34, fontFamily: "Helvetica-Bold", lineHeight: 1.15 }}>{t(cover.title || "Propuesta comercial")}</Text>
        {cover.subtitle ? <Text style={{ marginTop: 6, fontSize: 15, color: Z[500] }}>{t(cover.subtitle)}</Text> : null}
        {cover.intro ? <Text style={{ marginTop: 30, maxWidth: "150mm", fontSize: 11, lineHeight: 1.6, color: Z[700] }}>{t(cover.intro)}</Text> : null}
        <View style={{ marginTop: "auto", flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", borderTopWidth: 1, borderTopColor: Z[200], paddingTop: 15, fontSize: 10, color: Z[600] }}>
          <View>
            <Text style={{ fontSize: 8, textTransform: "uppercase", letterSpacing: 0.8, color: Z[400] }}>Preparado para</Text>
            <Text style={{ fontFamily: "Helvetica-Bold", color: Z[900] }}>{t(d.client.name || "Cliente")}</Text>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={{ fontSize: 8, textTransform: "uppercase", letterSpacing: 0.8, color: Z[400] }}>Presupuesto</Text>
            <Text style={{ fontFamily: "Helvetica-Bold", color: Z[900] }}>
              {t(d.fullNumber ?? "P—")}
              {d.issueDate ? ` · ${fmtDate(d.issueDate)}` : ""}
            </Text>
          </View>
        </View>
      </View>
    </Page>
  );
}
