import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  prisma: { helpArticleFeedback: { upsert: vi.fn(async (args: unknown) => ({ args })) } },
  rateLimit: vi.fn(async () => ({ ok: true, count: 1, remaining: 10, retryAfterMs: 0 })),
}));
vi.mock("@/lib/prisma", () => ({ prisma: m.prisma }));
vi.mock("@/lib/rate-limit", () => ({
  RATE_LIMITS: { helpFeedbackIp: { name: "help-feedback:ip", limit: 30, windowMs: 3_600_000 } },
  clientIp: async () => "203.0.113.7",
  rateLimit: m.rateLimit,
  rateLimitMessage: () => "Demasiados intentos",
}));

import { CATEGORIES } from "@/features/help/categories";
import { ARTICLES } from "@/features/help/content";
import { plainText } from "@/features/help/markup";
import { articleId, getArticleById, getRelated, getSearchIndex, getSiblings } from "@/features/help/registry";
import { submitHelpFeedback } from "@/features/help/actions";
import type { HelpArticle } from "@/features/help/types";

/** Every marked-up string of an article. */
function texts(a: HelpArticle) {
  return [
    a.intro,
    a.result ?? "",
    ...(a.before ?? []),
    ...a.steps.flatMap((s) => [...[s.body].flat(), s.tip ?? "", s.warning ?? ""]),
    ...(a.faq ?? []).flatMap((f) => [f.q, f.a]),
  ];
}

describe("help center content", () => {
  it("has unique category and article slugs", () => {
    expect(new Set(CATEGORIES.map((c) => c.slug)).size).toBe(CATEGORIES.length);
    const ids = ARTICLES.map(articleId);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("puts every article in an existing category and leaves no category empty", () => {
    const slugs = new Set(CATEGORIES.map((c) => c.slug));
    for (const a of ARTICLES) expect(slugs.has(a.category), articleId(a)).toBe(true);
    for (const c of CATEGORIES) expect(ARTICLES.some((a) => a.category === c.slug), c.slug).toBe(true);
  });

  it("uses URL-safe slugs", () => {
    for (const s of [...CATEGORIES.map((c) => c.slug), ...ARTICLES.map((a) => a.slug)]) expect(s).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it("only relates to articles that exist", () => {
    for (const a of ARTICLES) for (const r of a.related ?? []) expect(getArticleById(r), `${articleId(a)} → ${r}`).not.toBeNull();
  });

  it("only links to help pages that exist", () => {
    const categories = new Set(CATEGORIES.map((c) => `/ayuda/${c.slug}`));
    for (const a of ARTICLES) {
      for (const t of texts(a)) {
        for (const [, href] of t.matchAll(/\]\((\/ayuda[^)]*)\)/g)) {
          const ok = href === "/ayuda" || categories.has(href) || getArticleById(href.replace(/^\/ayuda\//, "")) !== null;
          expect(ok, `${articleId(a)} links to ${href}`).toBe(true);
        }
      }
    }
  });

  it("has balanced inline markup (nothing left over once rendered)", () => {
    for (const a of ARTICLES) {
      for (const t of texts(a)) {
        const plain = plainText(t);
        expect(plain, articleId(a)).not.toMatch(/[«»]|\*\*|\[\[|\]\]/);
      }
    }
  });

  it("gives every article an intro, a summary and at least two steps", () => {
    for (const a of ARTICLES) {
      expect(a.summary.length, articleId(a)).toBeGreaterThan(20);
      expect(a.intro.length, articleId(a)).toBeGreaterThan(20);
      expect(a.steps.length, articleId(a)).toBeGreaterThanOrEqual(2);
    }
  });

  it("finds siblings and related articles", () => {
    const list = ARTICLES.filter((a) => a.category === "facturacion");
    expect(getSiblings(list[0]).prev).toBeNull();
    expect(getSiblings(list[0]).next?.slug).toBe(list[1].slug);
    expect(getSiblings(list.at(-1)!).next).toBeNull();
    const related = getRelated(list[0]);
    expect(related.length).toBeGreaterThan(0);
    expect(related.some((r) => r.slug === list[0].slug && r.category === list[0].category)).toBe(false);
  });

  it("indexes accent-free text for search", () => {
    const entry = getSearchIndex().find((e) => e.href === "/ayuda/facturacion/crear-factura")!;
    expect(entry.text).toContain("facturacion");
    expect(entry.text).not.toMatch(/[áéíóú]/);
  });
});

describe("submitHelpFeedback", () => {
  const visitorId = "0b0c6a9e-5b7e-4a43-9a52-1f0f8e1d7c11";

  beforeEach(() => {
    m.prisma.helpArticleFeedback.upsert.mockClear();
    m.rateLimit.mockClear();
  });

  it("rejects unknown articles, bad ratings and bad visitor ids without writing", async () => {
    expect(await submitHelpFeedback({ article: "nope/nope", rating: 3, visitorId })).toEqual({ ok: false, error: "Artículo no encontrado" });
    expect((await submitHelpFeedback({ article: "facturacion/crear-factura", rating: 7, visitorId })).ok).toBe(false);
    expect((await submitHelpFeedback({ article: "facturacion/crear-factura", rating: 3, visitorId: "x" })).ok).toBe(false);
    expect(m.prisma.helpArticleFeedback.upsert).not.toHaveBeenCalled();
  });

  it("upserts one vote per visitor and article, storing only a hash of the visitor id", async () => {
    const res = await submitHelpFeedback({ article: "facturacion/crear-factura", rating: 1, comment: "  Falta un ejemplo  ", visitorId });
    expect(res).toEqual({ ok: true });
    const arg = m.prisma.helpArticleFeedback.upsert.mock.calls[0][0] as unknown as {
      where: { article_voterHash: { article: string; voterHash: string } };
      create: { rating: number; comment: string | null; voterHash: string };
      update: Record<string, unknown>;
    };
    expect(arg.where.article_voterHash.article).toBe("facturacion/crear-factura");
    expect(arg.create.voterHash).toMatch(/^[0-9a-f]{64}$/);
    expect(arg.create.voterHash).not.toContain(visitorId);
    expect(arg.create).toMatchObject({ rating: 1, comment: "Falta un ejemplo" });
    expect(arg.update).toEqual({ rating: 1, comment: "Falta un ejemplo" });
  });

  it("keeps an earlier comment when the vote changes without one", async () => {
    await submitHelpFeedback({ article: "facturacion/crear-factura", rating: 3, visitorId });
    const arg = m.prisma.helpArticleFeedback.upsert.mock.calls[0][0] as unknown as { update: Record<string, unknown> };
    expect(arg.update).toEqual({ rating: 3 });
  });

  it("is rate limited by IP", async () => {
    m.rateLimit.mockResolvedValueOnce({ ok: false, count: 31, remaining: 0, retryAfterMs: 60_000 });
    expect(await submitHelpFeedback({ article: "facturacion/crear-factura", rating: 3, visitorId })).toEqual({ ok: false, error: "Demasiados intentos" });
    expect(m.prisma.helpArticleFeedback.upsert).not.toHaveBeenCalled();
  });
});
