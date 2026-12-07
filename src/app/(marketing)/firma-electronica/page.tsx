import React from "react";
import type { Metadata } from "next";
import {
  BadgeCheck,
  BellRing,
  Clock,
  FileCheck2,
  FileSignature,
  Gift,
  Lock,
  Mail,
  MonitorSmartphone,
  Send,
  ShieldCheck,
  Smartphone,
  Tablet,
} from "lucide-react";
import { DocuFirmaLogo } from "@/features/docufirma/components/docufirma-logo";
import { CardGrid, CtaBanner, FeatureBlock, HelpGuides, MorePages, PageHero, StepsRow } from "../_components/feature-kit";
import { SignTrackMock } from "../_components/feature-visuals";
import { SignatureMock } from "../_components/visuals";
import { Container } from "../_components/ui";

const TITLE = "Firma electrónica de presupuestos · NotiCRM";
const DESCRIPTION =
  "Envía tus presupuestos a firmar con DocuFirma desde NotiCRM, por email o en persona: firma electrónica avanzada, sello de tiempo cualificado y verificación por SMS.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: "/firma-electronica" },
  openGraph: { type: "website", url: "/firma-electronica", title: TITLE, description: DESCRIPTION, images: ["/opengraph-image"] },
};

const ACCENT = "#1f4fe0";

const TRUST = [
  { icon: ShieldCheck, title: "Firma electrónica avanzada", text: "Vinculada al firmante y al documento, para que cualquier cambio posterior sea detectable." },
  { icon: Clock, title: "Sello de tiempo cualificado", text: "Deja constancia exacta de cuándo se firmó." },
  { icon: FileCheck2, title: "Informe de evidencias", text: "Cada paso queda documentado y se guarda junto al PDF firmado." },
  { icon: Smartphone, title: "Verificación por SMS", text: "Opcional: el firmante confirma su identidad con un código en el móvil." },
];

export default function SignaturePage() {
  return (
    <>
      <PageHero
        eyebrow="Firma electrónica con DocuFirma"
        icon={<FileSignature aria-hidden />}
        accent={ACCENT}
        title={
          <>
            Presupuestos firmados <span className="text-[#1f4fe0] dark:text-[#8eb0ff]">en minutos, no en días.</span>
          </>
        }
        description="Envía el presupuesto a firmar desde NotiCRM, por email o en persona, y sigue cada paso. Cuando se firma, el presupuesto se marca como aceptado y el PDF firmado se guarda solo."
        secondary={{ href: "/ayuda/firma-electronica", label: "Ver las guías" }}
        aside={<SignatureMock />}
      />

      <StepsRow
        eyebrow="Cómo funciona"
        icon={<Send aria-hidden />}
        title="Del presupuesto enviado al presupuesto firmado."
        accent={ACCENT}
        steps={[
          { icon: FileSignature, title: "Elige el firmante", text: "Desde el presupuesto, escoge el contacto de la oportunidad o de la empresa." },
          { icon: Mail, title: "Envía o firma aquí", text: "DocuFirma le envía el documento, o lo firma en tu tablet en ese momento." },
          { icon: BellRing, title: "Recordatorios", text: "Recordatorios automáticos hasta que firme; si lo rechaza o caduca, lo verás en el presupuesto." },
          { icon: BadgeCheck, title: "Firmado y archivado", text: "El presupuesto pasa a aceptado con el PDF firmado y las evidencias." },
        ]}
      />

      <FeatureBlock
        eyebrow="Seguimiento en tiempo real"
        icon={<BellRing aria-hidden />}
        title="Sabe en todo momento en qué punto está cada firma."
        description="Enviado, visto, firmado o rechazado: el panel del presupuesto muestra el estado de cada firmante. Envía un recordatorio, cancela para corregir algo o consulta el historial completo."
        points={["Estados por firmante y por presupuesto", "Recordar, cancelar y reenviar en un clic", "Código de verificación para comprobar la firma"]}
        visual={<SignTrackMock />}
      />

      <section aria-labelledby="modes-title" className="border-y border-border bg-[#f7f8fa] py-16 sm:py-24 dark:bg-muted/20">
        <Container>
          <h2 id="modes-title" className="mx-auto max-w-[640px] text-center text-[26px] leading-[1.15] font-semibold tracking-[-0.03em] text-balance text-foreground sm:text-[34px]">
            Firma a distancia o en la misma reunión.
          </h2>
          <div className="mt-10 grid gap-4 md:grid-cols-2">
            {[
              {
                icon: MonitorSmartphone,
                title: "Por email",
                text: "El firmante recibe el documento de DocuFirma y lo firma desde el móvil o el ordenador, con verificación por SMS si quieres.",
              },
              {
                icon: Tablet,
                title: "En persona",
                text: "Al final de una visita, abre la firma en tu tablet o portátil y el cliente firma en ese momento, sin esperar a que abra un email.",
              },
            ].map(({ icon: Icon, title, text }) => (
              <div key={title} className="rounded-2xl border border-border bg-card p-7 shadow-xs">
                <span className="flex size-11 items-center justify-center rounded-[12px] bg-[#1f4fe0]/10 text-[#1f4fe0] dark:text-[#8eb0ff]">
                  <Icon className="size-5" aria-hidden />
                </span>
                <h3 className="mt-5 text-[18px] font-semibold text-foreground">{title}</h3>
                <p className="mt-2 text-[14.5px] leading-relaxed text-muted-foreground">{text}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      <CardGrid eyebrow="Con garantías" icon={<Lock aria-hidden />} title="Una firma con la que puedes contar." items={TRUST} columns={4} />

      <section aria-labelledby="docufirma-title" className="pb-16 sm:pb-24">
        <Container>
          <div className="grid items-center gap-8 rounded-2xl border border-border bg-card p-7 shadow-xs sm:p-10 lg:grid-cols-[auto_1fr_auto]">
            <DocuFirmaLogo className="size-14" />
            <div>
              <h2 id="docufirma-title" className="text-[20px] font-semibold tracking-[-0.02em] text-foreground">
                Funciona con{" "}
                <a href="https://docufirma.es/" target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">
                  DocuFirma
                </a>
              </h2>
              <p className="mt-2 max-w-[620px] text-[14.5px] leading-relaxed text-muted-foreground">
                Necesitas su Plan Pro (9 €/mes) para enviar documentos y puedes comprar packs de firmas y de SMS cuando los necesites. NotiCRM no cobra
                ni intermedia estos pagos. Requiere el módulo de Facturación.
              </p>
            </div>
            <p className="flex items-center gap-2 rounded-xl bg-emerald-500/10 px-4 py-3 text-[14px] font-medium text-emerald-700 dark:text-emerald-400">
              <Gift className="size-4" aria-hidden />5 firmas de bienvenida
            </p>
          </div>
        </Container>
      </section>

      <HelpGuides
        guides={[
          { href: "/ayuda/firma-electronica/activar-firma-electronica", title: "Activar la firma electrónica" },
          { href: "/ayuda/firma-electronica/enviar-a-firmar", title: "Enviar un presupuesto a firmar" },
          { href: "/ayuda/firma-electronica/firma-presencial", title: "Firmar un presupuesto en persona" },
          { href: "/ayuda/firma-electronica/seguimiento-de-firma", title: "Seguimiento de una firma" },
          { href: "/ayuda/firma-electronica/plan-pro-y-packs", title: "Plan Pro, packs de firmas y SMS" },
          { href: "/ayuda/facturacion/crear-presupuesto", title: "Crear un presupuesto con portada" },
        ]}
      />
      <MorePages current="/firma-electronica" />
      <CtaBanner title="Cierra ventas más rápido." text="Envía tu próximo presupuesto a firmar desde NotiCRM. 14 días gratis, sin tarjeta." />
    </>
  );
}
