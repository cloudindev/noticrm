import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, LifeBuoy, MessageSquare, Rocket } from "lucide-react";
import { ContactForm } from "@/features/contact/components/contact-form";
import { isContactTopic } from "@/features/contact/topics";
import { TRIAL_DAYS } from "@/features/billing/plans";
import { Container, Eyebrow } from "../_components/ui";

const TITLE = "Contacto · NotiCRM";
const DESCRIPTION = "Escríbenos para pedir una demo, resolver dudas sobre NotiCRM o tu suscripción. Te respondemos lo antes posible.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: "/contacto" },
  openGraph: { type: "website", url: "/contacto", title: TITLE, description: DESCRIPTION, images: ["/opengraph-image"] },
};

const SHORTCUTS = [
  {
    href: "/ayuda",
    icon: LifeBuoy,
    title: "Centro de ayuda",
    text: "Guías paso a paso de todas las funcionalidades.",
    tone: "bg-[#2f6bff]/10 text-[#2f6bff] dark:text-[#8eb0ff]",
  },
  {
    href: "/register",
    icon: Rocket,
    title: "Pruébalo gratis",
    text: `${TRIAL_DAYS} días con todo incluido, sin tarjeta.`,
    tone: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  },
];

export default async function ContactPage({ searchParams }: { searchParams: Promise<{ motivo?: string | string[] }> }) {
  const { motivo } = await searchParams;
  const topic = typeof motivo === "string" && isContactTopic(motivo) ? motivo : undefined;

  return (
    <section aria-labelledby="contact-page-title" className="relative overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 [background-image:radial-gradient(var(--border)_1px,transparent_1px)] [background-size:20px_20px] [mask-image:radial-gradient(ellipse_60%_50%_at_30%_10%,black,transparent)]"
      />
      <div aria-hidden className="pointer-events-none absolute -top-64 left-1/4 h-[520px] w-[760px] rounded-full bg-[#2f6bff]/[0.08] blur-3xl" />

      <Container className="relative py-14 sm:py-20">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,560px)] lg:gap-16">
          <div className="max-w-[460px]">
            <Eyebrow icon={<MessageSquare aria-hidden />}>Contacto</Eyebrow>
            <h1
              id="contact-page-title"
              className="mt-3 text-[34px] leading-[1.08] font-semibold tracking-[-0.035em] text-balance text-foreground sm:text-[46px]"
            >
              Hablemos.
            </h1>
            <p className="mt-4 text-[16px] leading-relaxed text-pretty text-muted-foreground sm:text-[17px]">
              ¿Quieres ver NotiCRM con tu equipo, tienes una duda o algo no funciona como esperabas? Escríbenos y te responderemos lo antes
              posible.
            </p>

            <ul className="mt-8 space-y-2.5">
              {SHORTCUTS.map(({ href, icon: Icon, title, text, tone }) => (
                <li key={href}>
                  <Link
                    href={href}
                    className="group flex items-center gap-3.5 rounded-xl border border-border bg-card/80 p-4 shadow-xs transition-colors outline-none hover:border-foreground/15 focus-visible:ring-3 focus-visible:ring-[#2f6bff]/35"
                  >
                    <span className={`flex size-10 shrink-0 items-center justify-center rounded-[11px] ${tone}`}>
                      <Icon className="size-5" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[14.5px] font-semibold text-foreground">{title}</span>
                      <span className="block text-[13.5px] text-muted-foreground">{text}</span>
                    </span>
                    <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5 shadow-[0_24px_48px_-24px_rgb(16_24_40/0.22)] sm:p-7 dark:shadow-[0_24px_48px_-12px_rgb(0_0_0/0.6)]">
            <ContactForm defaultTopic={topic} />
          </div>
        </div>
      </Container>
    </section>
  );
}
