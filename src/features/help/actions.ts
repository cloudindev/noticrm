"use server";

import { createHash } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { RATE_LIMITS, clientIp, rateLimit, rateLimitMessage } from "@/lib/rate-limit";
import { getArticleById } from "./registry";

export type HelpFeedbackResult = { ok: true } | { ok: false; error: string };

/**
 * Public, anonymous "¿Te ha resultado útil?" vote for a help article.
 * `visitorId` is a random id the browser keeps in localStorage; it is only stored hashed,
 * so a visitor can change their vote (or add a comment) without creating duplicates.
 */
export async function submitHelpFeedback(input: {
  article: string;
  rating: number;
  comment?: string;
  visitorId: string;
}): Promise<HelpFeedbackResult> {
  const rating = Number(input.rating);
  const visitorId = String(input.visitorId ?? "");
  if (!getArticleById(String(input.article ?? ""))) return { ok: false, error: "Artículo no encontrado" };
  if (![1, 2, 3].includes(rating)) return { ok: false, error: "Valoración no válida" };
  if (visitorId.length < 8 || visitorId.length > 64) return { ok: false, error: "Solicitud no válida" };

  const limit = await rateLimit(RATE_LIMITS.helpFeedbackIp, await clientIp());
  if (!limit.ok) return { ok: false, error: rateLimitMessage(limit.retryAfterMs) };

  const comment = input.comment?.trim().slice(0, 1000) || null;
  const voterHash = createHash("sha256")
    .update(`help-feedback:${process.env.AUTH_SECRET ?? ""}:${visitorId}`)
    .digest("hex");

  try {
    await prisma.helpArticleFeedback.upsert({
      where: { article_voterHash: { article: input.article, voterHash } },
      create: { article: input.article, rating, comment, voterHash },
      // A later rating without a comment keeps the comment already sent.
      update: comment ? { rating, comment } : { rating },
    });
    return { ok: true };
  } catch (err) {
    console.error("[help] feedback failed", err);
    return { ok: false, error: "No se pudo guardar tu valoración. Inténtalo de nuevo." };
  }
}
