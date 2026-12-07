import React from "react";
import type { Metadata } from "next";
import {
  BadgeEuro,
  Banknote,
  Calculator,
  FileClock,
  FileMinus2,
  FileSignature,
  FileText,
  Hash,
  Link2,
  Mail,
  Palette,
  Receipt,
  ShieldCheck,
} from "lucide-react";
import { CardGrid, CtaBanner, FeatureBlock, HelpGuides, MorePages, PageHero, StepsRow } from "../_components/feature-kit";
import { BillingKpisMock, QuoteCoverMock } from "../_components/feature-visuals";
import { InvoiceMock } from "../_components/visuals";
import { Container } from "../_components/ui";

const TITLE = "Facturación integrada en el CRM · NotiCRM";
const DESCRIPTION =
  "Presupuestos con portada, facturas con IVA e IRPF, rectificativas y cobros, vinculados a tus clientes y oportunidades. Incluido en NotiCRM.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: "/facturacion" },
  openGraph: { type: "website", url: "/facturacion", title: TITLE, description: DESCRIPTION, images: ["/opengraph-image"] },
};

const ACCENT = "#0f766e";

const FEATURES = [
  { icon: Hash, title: "Series y numeración", text: "Numeración correlativa por año para facturas, rectificativas y presupuestos, con tus propias series." },
  { icon: Calculator, title: "IVA por línea e IRPF", text: "IVA del 21, 10, 4 o 0 % en cada línea, descuentos y retención de IRPF, con los totales bien calculados." },
  { icon: FileMinus2, title: "Rectificativas", text: "Anula o corrige una factura emitida con una rectificativa total o parcial, enlazada a la original." },
  { icon: Banknote, title: "Cobros parciales", text: "Registra pagos totales o parciales y sabe al momento qué está cobrado, pendiente o vencido." },
  { icon: Mail, title: "Envío por email", text: "Manda el documento al cliente con el PDF adjunto; el envío queda en su historial." },
  { icon: Link2, title: "Todo enlazado", text: "Presupuesto, factura y rectificativas conectados entre sí y con la empresa y la oportunidad." },
];

export default function BillingPage() {
  return (
    <>
      <PageHero
        eyebrow="Facturación"
        icon={<Receipt aria-hidden />}
        accent={ACCENT}
        title={
          <>
            Presupuesta y factura <span className="text-[#0f766e] dark:text-emerald-400">sin salir del CRM.</span>
          </>
        }
        description="Presupuestos con portada, facturas con IVA e IRPF, rectificativas y cobros, conectados con tus clientes y oportunidades. Incluido en tu plan, sin coste extra."
        secondary={{ href: "/ayuda/facturacion", label: "Ver las guías" }}
        aside={<InvoiceMock />}
      />

      <StepsRow
        eyebrow="De la propuesta al cobro"
        icon={<FileClock aria-hidden />}
        title="Un flujo continuo, sin volver a escribir nada."
        accent={ACCENT}
        steps={[
          { icon: FileText, title: "Presupuesta", text: "Crea el presupuesto desde la oportunidad: el cliente y el importe ya vienen rellenos." },
          { icon: FileSignature, title: "Consigue la firma", text: "Envíalo a firmar con DocuFirma; al firmarse se marca como aceptado." },
          { icon: Receipt, title: "Factura", text: "Conviértelo en factura con un clic y emítela con su número definitivo." },
          { icon: BadgeEuro, title: "Cobra", text: "Registra los cobros y controla lo pendiente y lo vencido." },
        ]}
      />

      <FeatureBlock
        eyebrow="Visión de conjunto"
        icon={<BadgeEuro aria-hidden />}
        title="Lo facturado, lo pendiente y lo vencido, de un vistazo."
        description="La cabecera de Facturación te dice cuánto has facturado este año, cuánto falta por cobrar, qué está vencido y cuántos presupuestos siguen abiertos. Filtra por estado o busca por número, cliente o concepto."
        points={["Estados claros: borrador, emitida, vencida, cobrada, anulada", "Presupuestos: enviado, aceptado, rechazado, facturado", "Facturas y presupuestos también en la ficha de cada cliente"]}
        visual={<BillingKpisMock />}
      />

      <FeatureBlock
        reverse
        eyebrow="Presupuestos que venden"
        icon={<Palette aria-hidden />}
        title="Presupuestos con portada, a la altura de tu propuesta."
        description="Añade una portada con título, subtítulo, imagen y el color de tu marca, un texto de introducción y tus condiciones. Define una portada por defecto y ajústala en cada presupuesto."
        points={["Validez, forma de pago y condiciones", "Notas para el cliente y notas internas", "Vinculado a la oportunidad para seguir la venta"]}
        visual={<QuoteCoverMock />}
        className="bg-[#f7f8fa] dark:bg-muted/20"
      />

      <CardGrid
        eyebrow="Todo lo que necesitas"
        icon={<Receipt aria-hidden />}
        title="Pensado para cómo facturas de verdad."
        items={FEATURES}
      />

      <section aria-labelledby="chain-title" className="pb-16 sm:pb-24">
        <Container>
          <div className="relative overflow-hidden rounded-2xl bg-[#0b3b37] p-7 text-white sm:p-10">
            <div aria-hidden className="absolute -top-24 -right-20 size-72 rounded-full bg-emerald-400/20 blur-3xl" />
            <div className="relative grid items-center gap-8 lg:grid-cols-[1.2fr_1fr]">
              <div>
                <p className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-emerald-200">
                  <ShieldCheck className="size-3.5" aria-hidden /> Registro encadenado
                </p>
                <h2 id="chain-title" className="mt-3 text-[24px] leading-tight font-semibold tracking-[-0.02em] sm:text-[30px]">
                  Facturas inalterables, al estilo de VeriFactu.
                </h2>
                <p className="mt-3 max-w-[520px] text-[15px] leading-relaxed text-white/75">
                  Cada factura emitida guarda una huella SHA-256 que incluye la de la anterior. Si alguien alterase una factura antigua, la cadena lo
                  delataría.
                </p>
              </div>
              <div aria-hidden className="space-y-2 font-mono text-[11.5px]">
                {[
                  ["F2026-0140", "9f2c…a81e"],
                  ["F2026-0141", "41d7…0c3b"],
                  ["F2026-0142", "e6a0…7f52"],
                ].map(([n, h], i) => (
                  <div key={n} className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.06] px-4 py-2.5">
                    <span className="font-sans text-[12.5px] font-semibold">{n}</span>
                    <span className="ml-auto text-emerald-200">{h}</span>
                    {i < 2 && <Link2 className="size-3.5 text-white/40" />}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Container>
      </section>

      <HelpGuides
        guides={[
          { href: "/ayuda/facturacion/activar-facturacion", title: "Activar el módulo de Facturación" },
          { href: "/ayuda/facturacion/configurar-datos-fiscales", title: "Configurar datos fiscales y numeración" },
          { href: "/ayuda/facturacion/crear-factura", title: "Crear y emitir una factura" },
          { href: "/ayuda/facturacion/crear-presupuesto", title: "Crear un presupuesto con portada" },
          { href: "/ayuda/facturacion/registrar-cobro", title: "Registrar el cobro de una factura" },
          { href: "/ayuda/facturacion/factura-rectificativa", title: "Hacer una factura rectificativa" },
        ]}
      />
      <MorePages current="/facturacion" />
      <CtaBanner title="Factura desde tu CRM desde hoy." text="Activa Facturación en el Marketplace y emite tu primera factura en minutos. 14 días gratis, sin tarjeta." />
    </>
  );
}
