import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, ChevronDown, ChevronRight, Clock, ListChecks, Puzzle, ShieldCheck } from "lucide-react";
import { ArticleFeedback } from "@/features/help/components/article-feedback";
import { ArticleToc } from "@/features/help/components/article-toc";
import { CategoryIcon } from "@/features/help/components/category-icon";
import { Breadcrumbs, Callout, ContactCard, Paragraphs, UiPath } from "@/features/help/components/help-ui";
import { HelpSidebar } from "@/features/help/components/help-sidebar";
import { RichText } from "@/features/help/components/rich-text";
import { plainText } from "@/features/help/markup";
import { cn } from "@/lib/utils";
import {
  articleHref,
  articleId,
  categoryHref,
  getArticle,
  getArticles,
  getCategory,
  getRelated,
  getSiblings,
  readingMinutes,
} from "@/features/help/registry";
import { CONTACT_EMAIL, Container, SITE_URL } from "../../../_components/ui";

export const dynamicParams = false;

type Params = { categoria: string; articulo: string };

export function generateStaticParams(): Params[] {
  return getArticles().map((a) => ({ categoria: a.category, articulo: a.slug }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { categoria, articulo } = await params;
  const article = getArticle(categoria, articulo);
  if (!article) return {};
  const title = `${article.title} · Ayuda de NotiCRM`;
  const url = articleHref(article);
  return {
    title: { absolute: title },
    description: article.summary,
    alternates: { canonical: url },
    openGraph: { type: "article", url, title, description: article.summary, images: ["/opengraph-image"] },
  };
}

export default async function HelpArticlePage({ params }: { params: Promise<Params> }) {
  const { categoria, articulo } = await params;
  const article = getArticle(categoria, articulo);
  const category = getCategory(categoria);
  if (!article || !category) notFound();

  const { prev, next } = getSiblings(article);
  const related = getRelated(article);
  const minutes = readingMinutes(article);

  const toc = [
    ...(article.before?.length ? [{ id: "antes-de-empezar", label: "Antes de empezar" }] : []),
    ...article.steps.map((s, i) => ({ id: `paso-${i + 1}`, label: `${i + 1}. ${s.title}` })),
    ...(article.result ? [{ id: "resultado", label: "Resultado" }] : []),
    ...(article.faq?.length ? [{ id: "preguntas", label: "Preguntas frecuentes" }] : []),
  ];

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "HowTo",
        name: article.title,
        description: article.summary,
        totalTime: `PT${minutes}M`,
        step: article.steps.map((s, i) => ({
          "@type": "HowToStep",
          position: i + 1,
          name: s.title,
          text: [s.body].flat().map(plainText).join(" "),
          url: `${SITE_URL}${articleHref(article)}#paso-${i + 1}`,
        })),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Ayuda", item: `${SITE_URL}/ayuda` },
          { "@type": "ListItem", position: 2, name: category.title, item: `${SITE_URL}${categoryHref(category)}` },
          { "@type": "ListItem", position: 3, name: article.title, item: `${SITE_URL}${articleHref(article)}` },
        ],
      },
    ],
  };

  return (
    <Container className="py-10 sm:py-14">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <div className="grid gap-10 lg:grid-cols-[250px_minmax(0,1fr)] lg:gap-14 xl:grid-cols-[250px_minmax(0,1fr)_200px]">
        <HelpSidebar category={category.slug} article={article.slug} contactEmail={CONTACT_EMAIL} />

        <article className="min-w-0 max-w-[720px]">
          <Breadcrumbs
            items={[{ label: "Ayuda", href: "/ayuda" }, { label: category.title, href: categoryHref(category) }, { label: article.title }]}
          />

          <header className="mt-6 border-b border-border pb-7">
            <h1 className="text-[28px] leading-[1.15] font-semibold tracking-[-0.03em] text-balance text-foreground sm:text-[36px]">
              {article.title}
            </h1>
            <p className="mt-3 text-[16.5px] leading-relaxed text-pretty text-muted-foreground">{article.summary}</p>
            <div className="mt-5 flex flex-wrap items-center gap-2 text-[12.5px]">
              <Link
                href={categoryHref(category)}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background py-0.5 pr-2.5 pl-1 font-medium text-foreground/80 transition-colors hover:text-foreground"
              >
                <CategoryIcon category={category} size="sm" className="size-[18px] rounded-full" />
                {category.title}
              </Link>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-0.5 text-muted-foreground">
                <Clock className="size-3.5" aria-hidden />
                {minutes} min de lectura
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-0.5 text-muted-foreground">
                <ListChecks className="size-3.5" aria-hidden />
                {article.steps.length} pasos
              </span>
              {article.audience && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/10 px-2.5 py-0.5 font-medium text-amber-700 dark:text-amber-400">
                  <ShieldCheck className="size-3.5" aria-hidden />
                  {article.audience}
                </span>
              )}
              {article.requires && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#2f6bff]/10 px-2.5 py-0.5 font-medium text-[#1f5af0] dark:text-[#8eb0ff]">
                  <Puzzle className="size-3.5" aria-hidden />
                  Requiere {article.requires}
                </span>
              )}
            </div>
          </header>

          <div className="mt-7 space-y-8 text-[15.5px] leading-[1.7] text-foreground/85">
            <p>
              <RichText text={article.intro} />
            </p>

            {article.before?.length ? (
              <section id="antes-de-empezar" aria-labelledby="antes-title" className="scroll-mt-24 rounded-xl border border-border bg-[#f7f8fa] px-5 py-4 dark:bg-muted/20">
                <h2 id="antes-title" className="text-[14px] font-semibold text-foreground">
                  Antes de empezar necesitas
                </h2>
                <ul className="mt-2 space-y-1.5 text-[14.5px]">
                  {article.before.map((b) => (
                    <li key={b} className="flex gap-2.5">
                      <span aria-hidden className="mt-[0.7em] size-1.5 shrink-0 rounded-full bg-muted-foreground/60" />
                      <span>
                        <RichText text={b} />
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            <section aria-labelledby="pasos-title">
              <h2 id="pasos-title" className="text-[20px] font-semibold tracking-[-0.02em] text-foreground">
                Paso a paso
              </h2>
              <ol className="mt-6">
                {article.steps.map((s, i) => {
                  const last = i === article.steps.length - 1;
                  return (
                    <li key={s.title} id={`paso-${i + 1}`} className="relative flex scroll-mt-24 gap-4 sm:gap-5">
                      <div className="flex flex-col items-center">
                        <span className="z-10 flex size-8 shrink-0 items-center justify-center rounded-full bg-[#2f6bff] text-[13.5px] font-semibold text-white tabular-nums shadow-[0_0_0_4px_var(--background)]">
                          {i + 1}
                        </span>
                        {!last && <span aria-hidden className="-mt-px w-px flex-1 bg-border" />}
                      </div>
                      <div className={cn("min-w-0 flex-1 pt-0.5", last ? "pb-2" : "pb-9")}>
                        <h3 className="text-[16.5px] leading-snug font-semibold text-foreground">{s.title}</h3>
                        {s.path && (
                          <div className="mt-2">
                            <UiPath path={s.path} />
                          </div>
                        )}
                        <Paragraphs body={s.body} className="mt-2" />
                        {s.tip && (
                          <div className="mt-4">
                            <Callout kind="tip">
                              <RichText text={s.tip} />
                            </Callout>
                          </div>
                        )}
                        {s.warning && (
                          <div className="mt-4">
                            <Callout kind="warning">
                              <RichText text={s.warning} />
                            </Callout>
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </section>

            {article.result && (
              <Callout kind="result" id="resultado">
                <RichText text={article.result} />
              </Callout>
            )}

            {article.faq?.length ? (
              <section id="preguntas" aria-labelledby="faq-title" className="scroll-mt-24">
                <h2 id="faq-title" className="text-[20px] font-semibold tracking-[-0.02em] text-foreground">
                  Preguntas frecuentes
                </h2>
                <div className="mt-4 divide-y divide-border rounded-xl border border-border">
                  {article.faq.map((f) => (
                    <details key={f.q} className="group px-4 [&_summary::-webkit-details-marker]:hidden">
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-3.5 text-[15px] font-medium text-foreground">
                        {f.q}
                        <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
                      </summary>
                      <p className="pb-4 text-[14.5px] leading-relaxed text-muted-foreground">
                        <RichText text={f.a} />
                      </p>
                    </details>
                  ))}
                </div>
              </section>
            ) : null}
          </div>

          <div className="mt-12">
            <ArticleFeedback article={articleId(article)} contactEmail={CONTACT_EMAIL} />
          </div>

          {(prev || next) && (
            <nav aria-label="Más artículos de este tema" className="mt-8 grid gap-3 sm:grid-cols-2">
              {prev ? (
                <Link
                  href={articleHref(prev)}
                  className="group rounded-xl border border-border p-4 transition-colors hover:border-foreground/15 hover:bg-muted/40"
                >
                  <span className="flex items-center gap-1 text-[12.5px] text-muted-foreground">
                    <ArrowLeft className="size-3.5 transition-transform group-hover:-translate-x-0.5" aria-hidden /> Anterior
                  </span>
                  <span className="mt-1 block text-[14.5px] font-medium text-foreground">{prev.title}</span>
                </Link>
              ) : (
                <span className="hidden sm:block" />
              )}
              {next && (
                <Link
                  href={articleHref(next)}
                  className="group rounded-xl border border-border p-4 text-right transition-colors hover:border-foreground/15 hover:bg-muted/40"
                >
                  <span className="flex items-center justify-end gap-1 text-[12.5px] text-muted-foreground">
                    Siguiente <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
                  </span>
                  <span className="mt-1 block text-[14.5px] font-medium text-foreground">{next.title}</span>
                </Link>
              )}
            </nav>
          )}

          {related.length > 0 && (
            <section aria-labelledby="related-title" className="mt-12">
              <h2 id="related-title" className="text-[16px] font-semibold text-foreground">
                Artículos relacionados
              </h2>
              <ul className="mt-3 divide-y divide-border rounded-xl border border-border">
                {related.map((r) => {
                  const rc = getCategory(r.category)!;
                  return (
                    <li key={articleHref(r)}>
                      <Link href={articleHref(r)} className="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/40">
                        <CategoryIcon category={rc} size="sm" />
                        <span className="min-w-0 flex-1">
                          <span className="block text-[14.5px] font-medium text-foreground">{r.title}</span>
                          <span className="block truncate text-[12.5px] text-muted-foreground">{r.summary}</span>
                        </span>
                        <ChevronRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          <ContactCard email={CONTACT_EMAIL} className="mt-12" />
        </article>

        <div className="hidden xl:block">
          <div className="sticky top-20">
            <ArticleToc items={toc} />
          </div>
        </div>
      </div>
    </Container>
  );
}
