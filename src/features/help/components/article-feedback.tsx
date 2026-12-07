"use client";

import React, { useState, useSyncExternalStore, useTransition } from "react";
import { Check, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { submitHelpFeedback } from "../actions";

const RATINGS = [
  { value: 1, emoji: "😞", label: "No" },
  { value: 2, emoji: "😐", label: "A medias" },
  { value: 3, emoji: "😃", label: "Sí" },
] as const;

const VISITOR_KEY = "noticrm-help-visitor";
const voteKey = (article: string) => `noticrm-help-vote:${article}`;

function visitorId() {
  let id = localStorage.getItem(VISITOR_KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(VISITOR_KEY, id);
  }
  return id;
}

// The previous vote lives in localStorage; read it without a hydration mismatch.
const listeners = new Set<() => void>();
function subscribe(cb: () => void) {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
}
function storeVote(article: string, rating: number) {
  localStorage.setItem(voteKey(article), String(rating));
  listeners.forEach((l) => l());
}

type Phase = "idle" | "comment" | "done";

export function ArticleFeedback({ article, contactEmail }: { article: string; contactEmail: string }) {
  const savedVote = useSyncExternalStore(
    subscribe,
    () => Number(localStorage.getItem(voteKey(article))) || 0,
    () => 0
  );
  const [phase, setPhase] = useState<Phase>("idle");
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const selected = rating || savedVote;

  function send(value: number, text?: string) {
    setError(null);
    startTransition(async () => {
      const res = await submitHelpFeedback({ article, rating: value, comment: text, visitorId: visitorId() });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      storeVote(article, value);
      setPhase(value === 3 || text !== undefined ? "done" : "comment");
    });
  }

  function choose(value: number) {
    setRating(value);
    send(value);
  }

  return (
    <section aria-labelledby="feedback-title" className="rounded-2xl border border-border bg-[#f7f8fa] p-5 sm:p-6 dark:bg-muted/20">
      {phase === "done" ? (
        <div className="flex items-start gap-3" role="status">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            <Check className="size-4" strokeWidth={2.5} />
          </span>
          <div>
            <p id="feedback-title" className="text-[15px] font-semibold text-foreground">
              ¡Gracias por tu valoración!
            </p>
            <p className="mt-1 text-[14px] leading-relaxed text-muted-foreground">
              Nos ayuda a mejorar la ayuda de NotiCRM. Si necesitas algo más, escríbenos a{" "}
              <a href={`mailto:${contactEmail}`} className="font-medium text-foreground underline underline-offset-4">
                {contactEmail}
              </a>
              .
            </p>
          </div>
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 id="feedback-title" className="text-[15px] font-semibold text-foreground">
                ¿Te ha resultado útil este artículo?
              </h2>
              {savedVote > 0 && phase === "idle" && (
                <p className="mt-0.5 text-[13px] text-muted-foreground">Ya lo valoraste. Puedes cambiar tu respuesta.</p>
              )}
            </div>
            <div role="radiogroup" aria-label="Valoración" className="flex gap-2">
              {RATINGS.map((r) => {
                const active = selected === r.value;
                return (
                  <button
                    key={r.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    disabled={pending}
                    onClick={() => choose(r.value)}
                    className={cn(
                      "group flex min-w-[76px] flex-col items-center gap-1 rounded-xl border px-3 py-2 text-[12.5px] font-medium whitespace-nowrap transition-all outline-none focus-visible:ring-3 focus-visible:ring-[#2f6bff]/35 disabled:opacity-60",
                      active
                        ? "border-[#2f6bff]/50 bg-[#2f6bff]/[0.06] text-foreground ring-3 ring-[#2f6bff]/10"
                        : "border-border bg-background text-muted-foreground hover:-translate-y-0.5 hover:border-foreground/20 hover:text-foreground"
                    )}
                  >
                    <span aria-hidden className="text-[22px] leading-none transition-transform group-hover:scale-110">
                      {r.emoji}
                    </span>
                    {r.label}
                  </button>
                );
              })}
            </div>
          </div>

          {phase === "comment" && (
            <form
              className="mt-5 border-t border-border pt-5"
              onSubmit={(e) => {
                e.preventDefault();
                send(rating, comment);
              }}
            >
              <label htmlFor="feedback-comment" className="text-[14px] font-medium text-foreground">
                ¿Qué podemos mejorar?
              </label>
              <textarea
                id="feedback-comment"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                maxLength={1000}
                rows={3}
                placeholder="Cuéntanos qué faltaba o qué no quedaba claro (opcional)"
                className="mt-2 w-full resize-y rounded-lg border border-border bg-background px-3 py-2 text-[14px] text-foreground outline-none placeholder:text-muted-foreground focus-visible:border-[#2f6bff]/60 focus-visible:ring-3 focus-visible:ring-[#2f6bff]/20"
              />
              <div className="mt-3 flex items-center gap-2">
                <button
                  type="submit"
                  disabled={pending || !comment.trim()}
                  className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#2f6bff] px-3.5 text-[13.5px] font-medium text-white transition-colors hover:bg-[#1f5af0] disabled:opacity-50"
                >
                  {pending && <Loader2 className="size-3.5 animate-spin" />}
                  Enviar comentario
                </button>
                <button
                  type="button"
                  onClick={() => setPhase("done")}
                  className="h-9 rounded-lg px-3 text-[13.5px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  Omitir
                </button>
              </div>
            </form>
          )}

          {error && (
            <p role="alert" className="mt-3 text-[13px] text-red-600 dark:text-red-400">
              {error}
            </p>
          )}
        </>
      )}
    </section>
  );
}
