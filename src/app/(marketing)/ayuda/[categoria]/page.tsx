import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, Clock, ShieldCheck } from "lucide-react";
import { CategoryIcon } from "@/features/help/components/category-icon";
import { Breadcrumbs, ContactCard } from "@/features/help/components/help-ui";
import { HelpSidebar } from "@/features/help/components/help-sidebar";
import { articleHref, getArticles, getCategories, getCategory, readingMinutes } from "@/features/help/registry";
import { CONTACT_EMAIL, Container } from "../../_components/ui";

export const dynamicParams = false;

export function generateStaticParams() {
  return getCategories().map((c) => ({ categoria: c.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ categoria: string }> }): Promise<Metadata> {
  const { categoria } = await params;
  const category = getCategory(categoria);
  if (!category) return {};
  const title = `${category.title} · Ayuda de NotiCRM`;
  return {
    title: { absolute: title },
    description: category.description,
    alternates: { canonical: `/ayuda/${category.slug}` },
    openGraph: { type: "website", url: `/ayuda/${category.slug}`, title, description: category.description, images: ["/opengraph-image"] },
  };
}

export default async function HelpCategoryPage({ params }: { params: Promise<{ categoria: string }> }) {
  const { categoria } = await params;
  const category = getCategory(categoria);
  if (!category) notFound();
  const articles = getArticles(category.slug);

  return (
    <Container className="py-10 sm:py-14">
      <div className="grid gap-10 lg:grid-cols-[250px_minmax(0,1fr)] lg:gap-14">
        <HelpSidebar category={category.slug} contactEmail={CONTACT_EMAIL} />

        <div className="min-w-0">
          <Breadcrumbs items={[{ label: "Ayuda", href: "/ayuda" }, { label: category.title }]} />
          <header className="mt-6 flex items-start gap-4">
            <CategoryIcon category={category} size="lg" />
            <div>
              <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.03em] text-foreground sm:text-[34px]">{category.title}</h1>
              <p className="mt-2 max-w-[620px] text-[15.5px] leading-relaxed text-muted-foreground">{category.description}</p>
              <p className="mt-2 text-[13px] font-medium text-muted-foreground">
                {articles.length} {articles.length === 1 ? "artículo" : "artículos"}
              </p>
            </div>
          </header>

          <ol className="mt-10 space-y-2.5">
            {articles.map((a, i) => (
              <li key={a.slug}>
                <Link
                  href={articleHref(a)}
                  className="group flex gap-4 rounded-xl border border-border bg-card p-4 shadow-xs transition-all outline-none hover:border-foreground/15 hover:shadow-[0_12px_28px_-16px_rgb(16_24_40/0.22)] focus-visible:ring-3 focus-visible:ring-[#2f6bff]/35 sm:p-5"
                >
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-[12.5px] font-semibold tabular-nums text-muted-foreground transition-colors group-hover:bg-[#2f6bff] group-hover:text-white">
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15.5px] font-semibold text-foreground">{a.title}</span>
                    <span className="mt-1 block text-[14px] leading-relaxed text-muted-foreground">{a.summary}</span>
                    <span className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="size-3.5" aria-hidden />
                        {readingMinutes(a)} min · {a.steps.length} pasos
                      </span>
                      {a.audience && (
                        <span className="inline-flex items-center gap-1">
                          <ShieldCheck className="size-3.5" aria-hidden />
                          {a.audience}
                        </span>
                      )}
                    </span>
                  </span>
                  <ChevronRight className="mt-1 size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
                </Link>
              </li>
            ))}
          </ol>

          <ContactCard email={CONTACT_EMAIL} className="mt-12" />
        </div>
      </div>
    </Container>
  );
}
