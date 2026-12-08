import "server-only";

import React from "react";
import { Document, Page, renderToBuffer, StyleSheet, Text, View } from "@react-pdf/renderer";
import { formatCents, ISSUER, type InvoiceLine } from "./invoice";

export type PlatformInvoicePdfData = {
  fullNumber: string;
  issueDate: Date;
  operationDate: Date;
  customerName: string;
  customerTaxId: string | null;
  customerAddress: string | null;
  customerEmail: string | null;
  lines: InvoiceLine[];
  subtotalCents: number;
  discountCents: number;
  taxBaseCents: number;
  vatRate: number;
  vatCents: number;
  totalCents: number;
  currency: string;
  taxNote: string | null;
};

const C = { ink: "#18181b", body: "#3f3f46", muted: "#71717a", line: "#e4e4e7", soft: "#f4f4f5", brand: "#2f6bff" };

const s = StyleSheet.create({
  page: { paddingTop: "16mm", paddingBottom: "18mm", paddingHorizontal: "16mm", fontFamily: "Helvetica", fontSize: 9.5, color: C.ink },
  row: { flexDirection: "row" },
  label: { fontSize: 7.5, fontFamily: "Helvetica-Bold", textTransform: "uppercase", letterSpacing: 0.8, color: C.muted, marginBottom: 4 },
  bold: { fontFamily: "Helvetica-Bold" },
  muted: { color: C.muted },
  th: { fontSize: 7.5, fontFamily: "Helvetica-Bold", textTransform: "uppercase", letterSpacing: 0.8, color: C.muted, paddingVertical: 6 },
  td: { paddingVertical: 7 },
  right: { textAlign: "right" },
  line: { marginTop: 2.5 },
});

const day = (d: Date) => d.toLocaleDateString("es-ES", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Madrid" });
const vat = (r: number) => `${r.toLocaleString("es-ES", { maximumFractionDigits: 2 })} %`;

function PlatformInvoicePdf({ d }: { d: PlatformInvoicePdfData }) {
  const m = (c: number) => formatCents(c, d.currency);
  const sameDay = day(d.issueDate) === day(d.operationDate);
  return (
    <Document title={`Factura ${d.fullNumber}`} author={ISSUER.name} creator="NotiCRM" producer="NotiCRM" language="es">
      <Page size="A4" style={s.page}>
        <View style={[s.row, { justifyContent: "space-between", alignItems: "flex-start" }]}>
          <View>
            <Text style={{ fontSize: 18, fontFamily: "Helvetica-Bold", color: C.brand }}>NotiCRM</Text>
            <Text style={[s.bold, { marginTop: 8 }]}>{ISSUER.name}</Text>
            <Text style={s.line}>NIF: {ISSUER.taxId}</Text>
            {ISSUER.address.map((l) => (
              <Text key={l} style={[s.line, s.muted]}>
                {l}
              </Text>
            ))}
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={{ fontSize: 20, fontFamily: "Helvetica-Bold", letterSpacing: 1 }}>FACTURA</Text>
            <Text style={[s.bold, { marginTop: 8, fontSize: 11 }]}>{d.fullNumber}</Text>
            <Text style={[s.line, s.muted]}>Fecha de expedición: {day(d.issueDate)}</Text>
            {!sameDay && <Text style={[s.line, s.muted]}>Fecha de operación: {day(d.operationDate)}</Text>}
          </View>
        </View>

        <View style={{ marginTop: 26, padding: 12, backgroundColor: C.soft, borderRadius: 6 }}>
          <Text style={s.label}>Facturar a</Text>
          <Text style={s.bold}>{d.customerName}</Text>
          {d.customerTaxId && <Text style={s.line}>NIF/CIF: {d.customerTaxId}</Text>}
          {d.customerAddress?.split("\n").map((l) => (
            <Text key={l} style={[s.line, s.muted]}>
              {l}
            </Text>
          ))}
          {d.customerEmail && <Text style={[s.line, s.muted]}>{d.customerEmail}</Text>}
        </View>

        <View style={{ marginTop: 22 }}>
          <View style={[s.row, { borderBottomWidth: 1, borderBottomColor: C.ink }]}>
            <Text style={[s.th, { flex: 1 }]}>Concepto</Text>
            <Text style={[s.th, s.right, { width: "16mm" }]}>Cant.</Text>
            <Text style={[s.th, s.right, { width: "26mm" }]}>Precio</Text>
            <Text style={[s.th, s.right, { width: "28mm" }]}>Importe</Text>
          </View>
          {d.lines.map((l, i) => (
            <View key={i} wrap={false} style={[s.row, { borderBottomWidth: 0.5, borderBottomColor: C.line }]}>
              <Text style={[s.td, { flex: 1, paddingRight: 8 }]}>{l.description}</Text>
              <Text style={[s.td, s.right, { width: "16mm" }]}>{l.quantity}</Text>
              <Text style={[s.td, s.right, { width: "26mm" }]}>{m(l.unitCents)}</Text>
              <Text style={[s.td, s.right, { width: "28mm" }]}>{m(l.amountCents)}</Text>
            </View>
          ))}
        </View>

        <View style={{ marginTop: 14, alignSelf: "flex-end", width: "80mm" }}>
          {d.discountCents > 0 && (
            <>
              <Row label="Subtotal" value={m(d.subtotalCents)} />
              <Row label="Descuento" value={`−${m(d.discountCents)}`} />
            </>
          )}
          <Row label="Base imponible" value={m(d.taxBaseCents)} />
          <Row label={`IVA ${vat(d.vatRate)}`} value={m(d.vatCents)} />
          <View style={[s.row, { justifyContent: "space-between", borderTopWidth: 1, borderTopColor: C.ink, marginTop: 4, paddingTop: 6 }]}>
            <Text style={[s.bold, { fontSize: 11 }]}>Total</Text>
            <Text style={[s.bold, { fontSize: 11 }]}>{m(d.totalCents)}</Text>
          </View>
        </View>

        {d.taxNote && <Text style={{ marginTop: 18, fontSize: 8.5, color: C.body }}>{d.taxNote}</Text>}
        <Text style={{ marginTop: 10, fontSize: 8.5, color: C.muted }}>Factura pagada a través de Stripe. Gracias por confiar en NotiCRM.</Text>

        <Text fixed style={{ position: "absolute", bottom: "8mm", left: "16mm", right: "16mm", fontSize: 7.5, color: C.muted, textAlign: "center" }}>
          {ISSUER.name} · NIF {ISSUER.taxId} · {ISSUER.address.join(" · ")}
        </Text>
      </Page>
    </Document>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={[s.row, { justifyContent: "space-between", paddingVertical: 3 }]}>
      <Text style={s.muted}>{label}</Text>
      <Text>{value}</Text>
    </View>
  );
}

export function renderPlatformInvoicePdf(d: PlatformInvoicePdfData): Promise<Buffer> {
  return renderToBuffer(<PlatformInvoicePdf d={d} />);
}
