import React from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, Check, FileSignature, LayoutGrid, Receipt, Sparkles } from "lucide-react";
import { TRIAL_DAYS } from "@/features/billing/plans";
import { cn } from "@/lib/utils";
import { Container, Eyebrow, IconTile, primaryLink, secondaryLink } from "./ui";

/* Building blocks for the product pages (/funcionalidades, /crm-con-ia, /facturacion, /firma-electronica). */

type Icon = React.ComponentType<{ className?: string }>;

/** Big page hero with a soft glow in the page's accent colour. */
export function PageHero({
  eyebrow,
  icon,
  title,
  description,
  accent = "#2f6bff",
  secondary,
  children,
  aside,
}: {
  eyebrow: string;
  icon: React.ReactNode;
  title: React.ReactNode;
  description: React.ReactNode;
  accent?: string;
  secondary?: { href: string; label: string };
  /** Content under the CTAs (e.g. quick links). */
  children?: React.ReactNode;
  /** Visual next to (lg) or under the copy. When absent the hero is centred. */
  aside?: React.ReactNode;
}) {
  const centred = !aside;
  return (
    <section aria-labelledby="page-title" className="relative overflow-hidden border-b border-border">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 [background-image:radial-gradient(var(--border)_1px,transparent_1px)] [background-size:20px_20px] [mask-image:radial-gradient(ellipse_70%_60%_at_50%_10%,black,transparent)]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -top-72 left-1/2 h-[600px] w-[1000px] -translate-x-1/2 rounded-full opacity-[0.11] blur-3xl"
        style={{ background: accent }}
      />
      <Container className={cn("relative pt-14 pb-16 sm:pt-20 sm:pb-24", aside && "grid items-center gap-12 lg:grid-cols-[1fr_1.05fr] lg:gap-14")}>
        <div className={cn(centred && "mx-auto max-w-[820px] text-center")}>
          <Eyebrow icon={icon}>{eyebrow}</Eyebrow>
          <h1
            id="page-title"
            className="mt-4 text-[36px] leading-[1.06] font-semibold tracking-[-0.035em] text-balance text-foreground sm:text-[50px] lg:text-[56px]"
          >
            {title}
          </h1>
          <p
            className={cn(
              "mt-5 text-[16px] leading-relaxed text-pretty text-muted-foreground sm:text-[18px]",
              centred ? "mx-auto max-w-[640px]" : "max-w-[540px]"
            )}
          >
            {description}
          </p>
          <div className={cn("mt-8 flex flex-col gap-2.5 sm:flex-row sm:items-center", centred && "justify-center")}>
            <Link href="/register" className={cn(primaryLink, "h-11 px-5 text-[15px]")}>
              Empieza gratis
              <ArrowRight className="size-4" aria-hidden />
            </Link>
            {secondary && (
              <Link href={secondary.href} className={cn(secondaryLink, "h-11 px-5 text-[15px]")}>
                {secondary.label}
              </Link>
            )}
          </div>
          <p className={cn("mt-4 text-[13px] text-muted-foreground", centred && "text-center")}>
            {TRIAL_DAYS} días gratis · Sin tarjeta · Datos en la UE
          </p>
          {children}
        </div>
        {aside && <div aria-hidden>{aside}</div>}
      </Container>
    </section>
  );
}

/** Alternating copy + visual block. */
export function FeatureBlock({
  id,
  eyebrow,
  icon,
  title,
  description,
  points,
  visual,
  reverse,
  links,
  className,
}: {
  id?: string;
  eyebrow: string;
  icon: React.ReactNode;
  title: string;
  description: string;
  points?: string[];
  visual: React.ReactNode;
  reverse?: boolean;
  links?: { href: string; label: string }[];
  className?: string;
}) {
  const headingId = id ? `${id}-title` : undefined;
  return (
    <section id={id} aria-labelledby={headingId} className={cn("scroll-mt-20 py-16 sm:py-24", className)}>
      <Container className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
        <div className={cn(reverse && "lg:order-2")}>
          <Eyebrow icon={icon}>{eyebrow}</Eyebrow>
          <h2 id={headingId} className="mt-3 text-[26px] leading-[1.15] font-semibold tracking-[-0.03em] text-balance text-foreground sm:text-[34px]">
            {title}
          </h2>
          <p className="mt-4 text-[15.5px] leading-relaxed text-pretty text-muted-foreground">{description}</p>
          {points && (
            <ul className="mt-6 space-y-2.5">
              {points.map((p) => (
                <li key={p} className="flex items-start gap-2.5 text-[14.5px] leading-snug text-foreground/85">
                  <span aria-hidden className="mt-px flex size-[18px] shrink-0 items-center justify-center rounded-full bg-[#2f6bff]/10 text-[#2f6bff] dark:text-[#8eb0ff]">
                    <Check className="size-3" strokeWidth={2.5} />
                  </span>
                  {p}
                </li>
              ))}
            </ul>
          )}
          {links && (
            <div className="mt-7 flex flex-wrap gap-x-5 gap-y-2">
              {links.map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  className="group inline-flex items-center gap-1.5 text-[14px] font-medium text-[#1f5af0] dark:text-[#8eb0ff]"
                >
                  {l.label}
                  <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
                </Link>
              ))}
            </div>
          )}
        </div>
        <div aria-hidden className={cn("min-w-0", reverse && "lg:order-1")}>
          {visual}
        </div>
      </Container>
    </section>
  );
}

/** Numbered "how it works" strip. */
export function StepsRow({ title, eyebrow, icon, steps, accent = "#2f6bff" }: { title: string; eyebrow: string; icon: React.ReactNode; steps: { icon: Icon; title: string; text: string }[]; accent?: string }) {
  return (
    <section aria-labelledby="steps-title" className="border-y border-border bg-[#f7f8fa] py-16 sm:py-24 dark:bg-muted/20">
      <Container>
        <div className="mx-auto max-w-[640px] text-center">
          <Eyebrow icon={icon}>{eyebrow}</Eyebrow>
          <h2 id="steps-title" className="mt-3 text-[26px] leading-[1.15] font-semibold tracking-[-0.03em] text-balance text-foreground sm:text-[34px]">
            {title}
          </h2>
        </div>
        <ol className={cn("relative mt-12 grid gap-4", steps.length === 4 ? "sm:grid-cols-2 lg:grid-cols-4" : "sm:grid-cols-3")}>
          {steps.map(({ icon: StepIcon, title: t, text }, i) => (
            <li key={t} className="relative rounded-2xl border border-border bg-card p-6 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="flex size-10 items-center justify-center rounded-[11px] text-white" style={{ background: accent }}>
                  <StepIcon className="size-5" />
                </span>
                <span className="text-[34px] leading-none font-semibold tracking-[-0.04em] text-foreground/[0.07] tabular-nums">{String(i + 1).padStart(2, "0")}</span>
              </div>
              <h3 className="mt-5 text-[16px] font-semibold text-foreground">{t}</h3>
              <p className="mt-1.5 text-[14px] leading-relaxed text-muted-foreground">{text}</p>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  );
}

/** Grid of small feature cards. */
export function CardGrid({
  eyebrow,
  icon,
  title,
  description,
  items,
  columns = 3,
}: {
  eyebrow: string;
  icon: React.ReactNode;
  title: string;
  description?: string;
  items: { icon: Icon; title: string; text: string }[];
  columns?: 3 | 4;
}) {
  return (
    <section aria-labelledby="grid-title" className="py-16 sm:py-24">
      <Container>
        <div className="max-w-[640px]">
          <Eyebrow icon={icon}>{eyebrow}</Eyebrow>
          <h2 id="grid-title" className="mt-3 text-[26px] leading-[1.15] font-semibold tracking-[-0.03em] text-balance text-foreground sm:text-[34px]">
            {title}
          </h2>
          {description && <p className="mt-4 text-[15.5px] leading-relaxed text-muted-foreground">{description}</p>}
        </div>
        <ul
          className={cn(
            "mt-10 grid gap-px overflow-hidden rounded-2xl border border-border bg-border sm:grid-cols-2",
            columns === 4 ? "lg:grid-cols-4" : "lg:grid-cols-3"
          )}
        >
          {items.map(({ icon: ItemIcon, title: t, text }) => (
            <li key={t} className="bg-background p-6 sm:p-7">
              <IconTile>
                <ItemIcon />
              </IconTile>
              <h3 className="mt-4 text-[15px] font-semibold text-foreground">{t}</h3>
              <p className="mt-1.5 text-[14px] leading-relaxed text-muted-foreground">{text}</p>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}

/** "Aprende a usarlo": links to help center guides. */
export function HelpGuides({ guides }: { guides: { href: string; title: string }[] }) {
  return (
    <section aria-labelledby="guides-title" className="pb-16 sm:pb-20">
      <Container>
        <div className="rounded-2xl border border-border bg-card p-6 shadow-xs sm:p-8">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <Eyebrow icon={<BookOpen aria-hidden />}>Centro de ayuda</Eyebrow>
              <h2 id="guides-title" className="mt-2 text-[20px] font-semibold tracking-[-0.02em] text-foreground">
                Aprende a usarlo, paso a paso
              </h2>
            </div>
            <Link href="/ayuda" className="group inline-flex items-center gap-1.5 text-[14px] font-medium text-[#1f5af0] dark:text-[#8eb0ff]">
              Ver todas las guías
              <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
            </Link>
          </div>
          <ul className="mt-6 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {guides.map((g) => (
              <li key={g.href}>
                <Link
                  href={g.href}
                  className="group flex h-full items-center justify-between gap-3 rounded-xl border border-border px-4 py-3 text-[14px] font-medium text-foreground transition-colors hover:border-foreground/15 hover:bg-muted/40"
                >
                  {g.title}
                  <ArrowRight className="size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </Container>
    </section>
  );
}

const PRODUCT_PAGES = [
  { href: "/funcionalidades", icon: LayoutGrid, title: "Funcionalidades", text: "Todo lo que incluye NotiCRM.", color: "#2f6bff" },
  { href: "/crm-con-ia", icon: Sparkles, title: "CRM con IA", text: "Un asistente que conoce tus datos.", color: "#6366f1" },
  { href: "/facturacion", icon: Receipt, title: "Facturación", text: "Presupuestos, facturas y cobros.", color: "#0f766e" },
  { href: "/firma-electronica", icon: FileSignature, title: "Firma electrónica", text: "Presupuestos firmados en minutos.", color: "#1f4fe0" },
];

/** Cross-links to the other product pages. */
export function MorePages({ current }: { current: string }) {
  return (
    <section aria-labelledby="more-title" className="pb-16 sm:pb-20">
      <Container>
        <h2 id="more-title" className="text-[18px] font-semibold tracking-[-0.02em] text-foreground">
          Sigue descubriendo NotiCRM
        </h2>
        <ul className="mt-5 grid gap-3 sm:grid-cols-3">
          {PRODUCT_PAGES.filter((p) => p.href !== current).map(({ href, icon: PageIcon, title, text, color }) => (
            <li key={href}>
              <Link
                href={href}
                className="group flex h-full items-center gap-3.5 rounded-xl border border-border bg-card p-4 shadow-xs transition-all hover:-translate-y-0.5 hover:border-foreground/15 hover:shadow-[0_12px_28px_-14px_rgb(16_24_40/0.22)]"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-[11px] text-white" style={{ background: color }}>
                  <PageIcon className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[14.5px] font-semibold text-foreground">{title}</span>
                  <span className="block text-[13px] text-muted-foreground">{text}</span>
                </span>
                <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}

/** Dark closing call to action (shared with the landing). */
export function CtaBanner({
  title = "Ordena tu proceso comercial desde hoy.",
  text = `Crea tu espacio de trabajo, importa tus contactos desde un CSV e invita a tu equipo. ${TRIAL_DAYS} días gratis, sin tarjeta.`,
}: {
  title?: string;
  text?: string;
}) {
  return (
    <section aria-labelledby="cta-title" className="pb-20 sm:pb-28">
      <Container>
        <div className="relative overflow-hidden rounded-2xl bg-[#0f1115] px-6 py-14 text-center sm:px-12 sm:py-20">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 opacity-50 [background-image:radial-gradient(rgb(255_255_255/0.12)_1px,transparent_1px)] [background-size:18px_18px] [mask-image:radial-gradient(ellipse_60%_70%_at_50%_0%,black,transparent)]"
          />
          <div aria-hidden className="pointer-events-none absolute -top-40 left-1/2 h-[360px] w-[640px] -translate-x-1/2 rounded-full bg-[#2f6bff]/30 blur-3xl" />
          <div className="relative mx-auto max-w-[560px]">
            <h2 id="cta-title" className="text-[28px] leading-[1.12] font-semibold tracking-[-0.03em] text-balance text-white sm:text-[38px]">
              {title}
            </h2>
            <p className="mt-4 text-[15px] leading-relaxed text-white/70 sm:text-[16px]">{text}</p>
            <div className="mt-8 flex flex-col items-stretch justify-center gap-2.5 sm:flex-row sm:items-center">
              <Link href="/register" className={cn(primaryLink, "h-11 px-5 text-[15px] focus-visible:ring-offset-[#0f1115]")}>
                Empieza gratis
                <ArrowRight className="size-4" aria-hidden />
              </Link>
              <Link
                href="/contacto?motivo=ventas"
                className="inline-flex h-11 items-center justify-center rounded-lg border border-white/15 bg-white/5 px-5 text-[15px] font-medium text-white outline-none transition-colors hover:bg-white/10 focus-visible:ring-3 focus-visible:ring-white/40"
              >
                Hablar con ventas
              </Link>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
