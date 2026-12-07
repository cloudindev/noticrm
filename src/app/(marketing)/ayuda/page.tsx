import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ChevronRight, LifeBuoy } from "lucide-react";
import { CategoryIcon } from "@/features/help/components/category-icon";
import { ContactCard } from "@/features/help/components/help-ui";
import { HelpSearch } from "@/features/help/components/help-search";
import {
  articleHref,
  categoryHref,
  getArticles,
  getCategories,
  getCategory,
  getPopularArticles,
  getSearchIndex,
} from "@/features/help/registry";
import { CONTACT_EMAIL, Container, Eyebrow } from "../_components/ui";

const TITLE = "Centro de ayuda · NotiCRM";
const DESCRIPTION =
  "Guías paso a paso de todas las funcionalidades de NotiCRM: empresas, oportunidades, tareas, correos, asistente de IA, facturación, firma electrónica e integraciones.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: "/ayuda" },
  openGraph: { type: "website", url: "/ayuda", title: TITLE, description: DESCRIPTION, images: ["/opengraph-image"] },
};

export default function HelpHomePage() {
  const categories = getCategories();
  const popular = getPopularArticles();
  const total = getArticles().length;

  return (
    <>
      <section aria-labelledby="help-title" className="relative overflow-hidden border-b border-border">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 [background-image:radial-gradient(var(--border)_1px,transparent_1px)] [background-size:20px_20px] [mask-image:radial-gradient(ellipse_70%_60%_at_50%_20%,black,transparent)]"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -top-64 left-1/2 h-[520px] w-[900px] -translate-x-1/2 rounded-full bg-[#2f6bff]/[0.09] blur-3xl"
        />
        <Container className="relative pt-14 pb-14 sm:pt-20 sm:pb-20">
          <div className="mx-auto max-w-[720px] text-center">
            <Eyebrow icon={<LifeBuoy aria-hidden />}>Centro de ayuda</Eyebrow>
            <h1
              id="help-title"
              className="mt-3 text-[34px] leading-[1.08] font-semibold tracking-[-0.035em] text-balance text-foreground sm:text-[48px]"
            >
              ¿En qué podemos ayudarte?
            </h1>
            <p className="mx-auto mt-4 max-w-[560px] text-[16px] leading-relaxed text-pretty text-muted-foreground sm:text-[17px]">
              {total} guías paso a paso para sacar todo el partido a NotiCRM, de tu primer cliente a tu primera factura.
            </p>
            <HelpSearch entries={getSearchIndex()} contactEmail={CONTACT_EMAIL} className="mx-auto mt-8 max-w-[640px]" />
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-[13px]">
              <span className="text-muted-foreground">Populares:</span>
              {popular.slice(0, 5).map((a) => (
                <Link
                  key={articleHref(a)}
                  href={articleHref(a)}
                  className="rounded-full border border-border bg-background/80 px-3 py-1 text-foreground/80 shadow-xs transition-colors hover:border-foreground/20 hover:text-foreground"
                >
                  {a.title}
                </Link>
              ))}
            </div>
          </div>
        </Container>
      </section>

      <section aria-labelledby="categories-title" className="py-14 sm:py-20">
        <Container>
          <h2 id="categories-title" className="text-[22px] font-semibold tracking-[-0.02em] text-foreground sm:text-[26px]">
            Explora por temas
          </h2>
          <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((c) => {
              const count = getArticles(c.slug).length;
              return (
                <li key={c.slug}>
                  <Link
                    href={categoryHref(c)}
                    className="group flex h-full flex-col rounded-xl border border-border bg-card p-5 shadow-xs transition-all outline-none hover:-translate-y-0.5 hover:border-foreground/15 hover:shadow-[0_12px_28px_-14px_rgb(16_24_40/0.22)] focus-visible:ring-3 focus-visible:ring-[#2f6bff]/35"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <CategoryIcon category={c} />
                      <ArrowRight
                        className="size-4 -translate-x-1 text-muted-foreground opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100"
                        aria-hidden
                      />
                    </div>
                    <h3 className="mt-4 text-[15.5px] font-semibold text-foreground">{c.title}</h3>
                    <p className="mt-1 text-[13.5px] leading-relaxed text-muted-foreground">{c.description}</p>
                    <p className="mt-auto pt-4 text-[12.5px] font-medium text-muted-foreground">
                      {count} {count === 1 ? "artículo" : "artículos"}
                    </p>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Container>
      </section>

      <section aria-labelledby="popular-title" className="border-t border-border bg-[#f7f8fa] py-14 sm:py-20 dark:bg-muted/20">
        <Container>
          <h2 id="popular-title" className="text-[22px] font-semibold tracking-[-0.02em] text-foreground sm:text-[26px]">
            Artículos más consultados
          </h2>
          <ul className="mt-6 grid gap-2 md:grid-cols-2">
            {popular.map((a) => {
              const cat = getCategory(a.category)!;
              return (
                <li key={articleHref(a)}>
                  <Link
                    href={articleHref(a)}
                    className="group flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3.5 shadow-xs transition-colors outline-none hover:border-foreground/15 focus-visible:ring-3 focus-visible:ring-[#2f6bff]/35"
                  >
                    <CategoryIcon category={cat} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14.5px] font-medium text-foreground">{a.title}</span>
                      <span className="block truncate text-[12.5px] text-muted-foreground">{cat.title}</span>
                    </span>
                    <ChevronRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
                  </Link>
                </li>
              );
            })}
          </ul>

          <ContactCard email={CONTACT_EMAIL} className="mt-12" />
        </Container>
      </section>
    </>
  );
}
