import React from "react";
import { describe, expect, it } from "vitest";
import { renderToBuffer } from "@react-pdf/renderer";
import type { PrintData } from "../components/print-document";
import { PdfDocument } from "./pdf-document";
import { pdfText } from "./text";

const base: PrintData = {
  kind: "QUOTE",
  type: "ORDINARY",
  status: "SENT",
  fullNumber: "P2026-0042",
  issueDate: "2026-11-30T10:00:00.000Z",
  dueDate: null,
  validUntil: "2026-12-30T10:00:00.000Z",
  title: "Reforma de oficina",
  notes: "Notas",
  terms: "Condiciones",
  paymentMethod: "Transferencia bancaria",
  irpfRate: 0,
  currency: "EUR",
  rectifies: null,
  rectificationReason: null,
  issuer: { name: "Acme Corp S.L.", taxId: "B12345678", address: "Calle Mayor 1, Madrid", email: "hola@acme.com", phone: null, website: null, iban: null, logoUrl: null },
  client: { name: "Cliente S.A.", taxId: "A87654321", address: "Barcelona", email: "pablo@cliente.com" },
  lines: [{ description: "Instalación ✓ → 120 m²", quantity: 2, unitPrice: 100, discountPct: 0, vatRate: 21 }],
  footer: null,
  cover: { showCover: true, title: "Propuesta comercial", subtitle: "", imageUrl: "", color: "#2f6bff", intro: "" },
  hash: null,
  verification: null,
};

const pageCount = (pdf: Buffer) => (pdf.toString("latin1").match(/\/Type \/Page\b/g) ?? []).length;

describe("PDF generator", () => {
  it("renders a quote with its cover page", async () => {
    const pdf = await renderToBuffer(<PdfDocument d={base} images={{ logo: null, cover: null }} />);
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    expect(pageCount(pdf)).toBe(2);
  });

  it("omits the cover when disabled and paginates long documents", async () => {
    const lines = Array.from({ length: 60 }, (_, i) => ({ description: `Concepto ${i}\nDetalle`, quantity: 1, unitPrice: 10, discountPct: 0, vatRate: 21 }));
    const pdf = await renderToBuffer(<PdfDocument d={{ ...base, lines, cover: { ...base.cover, showCover: false } }} images={{ logo: null, cover: null }} />);
    expect(pageCount(pdf)).toBeGreaterThanOrEqual(2);
  });

  it("renders a draft invoice", async () => {
    const pdf = await renderToBuffer(<PdfDocument d={{ ...base, kind: "INVOICE", status: "DRAFT", fullNumber: null }} images={{ logo: null, cover: null }} />);
    expect(pageCount(pdf)).toBe(1);
  });
});

describe("pdfText", () => {
  it("keeps Spanish characters and the euro sign", () => {
    expect(pdfText("Añadir «niño» — 1.234,56 € ¿sí?")).toBe("Añadir «niño» — 1.234,56 € ¿sí?");
  });
  it("replaces characters outside WinAnsi", () => {
    expect(pdfText("a → b ≥ c ✓ 🚀 x")).toBe("a -> b >= c v  x");
    expect(pdfText("1 234")).toBe("1 234");
    expect(pdfText("Łódź")).toBe("?ódz");
    expect(pdfText("Dvořák")).toBe("Dvorák");
  });
});
