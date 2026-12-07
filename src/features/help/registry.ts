import { CATEGORIES } from "./categories";
import { ARTICLES } from "./content";
import { plainText } from "./markup";
import type { HelpArticle, HelpCategory, HelpSearchEntry } from "./types";

/* Lookup helpers over the static help content. Everything here is build-time data. */

export const articleId = (a: Pick<HelpArticle, "category" | "slug">) => `${a.category}/${a.slug}`;
export const articleHref = (a: Pick<HelpArticle, "category" | "slug">) => `/ayuda/${a.category}/${a.slug}`;
export const categoryHref = (c: Pick<HelpCategory, "slug">) => `/ayuda/${c.slug}`;

export function getCategories() {
  return CATEGORIES;
}

export function getCategory(slug: string) {
  return CATEGORIES.find((c) => c.slug === slug) ?? null;
}

export function getArticles(category?: string) {
  return category ? ARTICLES.filter((a) => a.category === category) : ARTICLES;
}

export function getArticle(category: string, slug: string) {
  return ARTICLES.find((a) => a.category === category && a.slug === slug) ?? null;
}

export function getArticleById(id: string) {
  const [category, slug] = id.split("/");
  return category && slug ? getArticle(category, slug) : null;
}

export function getPopularArticles() {
  return ARTICLES.filter((a) => a.popular);
}

/** Previous / next article inside the same category (reading order). */
export function getSiblings(article: HelpArticle) {
  const list = getArticles(article.category);
  const i = list.findIndex((a) => a.slug === article.slug);
  return { prev: i > 0 ? list[i - 1] : null, next: i >= 0 && i < list.length - 1 ? list[i + 1] : null };
}

export function getRelated(article: HelpArticle) {
  const explicit = (article.related ?? []).map(getArticleById).filter((a): a is HelpArticle => a !== null);
  if (explicit.length >= 3) return explicit.slice(0, 3);
  const fill = getArticles(article.category).filter((a) => a.slug !== article.slug && !explicit.includes(a));
  return [...explicit, ...fill].slice(0, 3);
}

/** Minutes to read, from the visible text. */
export function readingMinutes(a: HelpArticle) {
  const text = [a.intro, ...(a.before ?? []), ...a.steps.flatMap((s) => [s.title, ...[s.body].flat(), s.tip ?? "", s.warning ?? ""]), a.result ?? ""]
    .concat((a.faq ?? []).flatMap((f) => [f.q, f.a]))
    .join(" ");
  return Math.max(1, Math.round(text.split(/\s+/).length / 200));
}

/** Lower-case and strip accents so "facturacion" matches "Facturación". */
export function normalize(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

export function getSearchIndex(): HelpSearchEntry[] {
  return ARTICLES.map((a) => {
    const category = getCategory(a.category)?.title ?? "";
    const text = normalize(
      [a.title, a.summary, category, ...(a.keywords ?? []), ...a.steps.map((s) => s.title), plainText(a.intro)].join(" ")
    );
    return { href: articleHref(a), title: a.title, summary: a.summary, category, text };
  });
}
