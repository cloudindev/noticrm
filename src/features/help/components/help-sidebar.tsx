import React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { articleHref, categoryHref, getArticles, getCategories, getSearchIndex } from "../registry";
import { CategoryIcon } from "./category-icon";
import { HelpSearch } from "./help-search";

/** Docs-style navigation: every category, with the current one expanded to show its articles. */
export function HelpSidebar({ category, article, contactEmail }: { category: string; article?: string; contactEmail: string }) {
  return (
    <aside className="lg:sticky lg:top-20 lg:max-h-[calc(100svh-6rem)] lg:overflow-y-auto lg:pr-2 lg:pb-6">
      <HelpSearch entries={getSearchIndex()} size="sm" contactEmail={contactEmail} />
      <nav aria-label="Temas de ayuda" className="mt-5 hidden lg:block">
        <ul className="space-y-0.5">
          {getCategories().map((c) => {
            const current = c.slug === category;
            return (
              <li key={c.slug}>
                <Link
                  href={categoryHref(c)}
                  aria-current={current && !article ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-[13.5px] transition-colors",
                    current ? "font-semibold text-foreground" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
                    current && !article && "bg-muted"
                  )}
                >
                  <CategoryIcon category={c} size="sm" />
                  {c.title}
                </Link>
                {current && (
                  <ul className="my-1 ml-[18px] space-y-px border-l border-border pl-3">
                    {getArticles(c.slug).map((a) => {
                      const active = a.slug === article;
                      return (
                        <li key={a.slug}>
                          <Link
                            href={articleHref(a)}
                            aria-current={active ? "page" : undefined}
                            className={cn(
                              "-ml-[13px] block border-l-2 py-1.5 pr-2 pl-3 text-[13px] leading-snug transition-colors",
                              active
                                ? "border-[#2f6bff] font-medium text-foreground"
                                : "border-transparent text-muted-foreground hover:border-foreground/20 hover:text-foreground"
                            )}
                          >
                            {a.title}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      </nav>
    </aside>
  );
}
