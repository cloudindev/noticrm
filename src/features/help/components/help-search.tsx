"use client";

import React, { useDeferredValue, useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CornerDownLeft, FileText, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { HelpSearchEntry } from "../types";

const normalize = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

function search(entries: HelpSearchEntry[], query: string) {
  const terms = normalize(query).split(/\s+/).filter((t) => t.length > 1);
  if (!terms.length) return [];
  return entries
    .map((e) => {
      const title = normalize(e.title);
      let score = 0;
      for (const t of terms) {
        if (!e.text.includes(t)) return null;
        if (title.includes(t)) score += title.startsWith(t) || title.includes(` ${t}`) ? 6 : 4;
        else if (normalize(e.summary).includes(t)) score += 2;
        else score += 1;
      }
      return { entry: e, score };
    })
    .filter((r): r is { entry: HelpSearchEntry; score: number } => r !== null)
    .sort((a, b) => b.score - a.score)
    .slice(0, 8)
    .map((r) => r.entry);
}

/** Bolds the parts of `text` that match the query (accent-insensitive). */
function Highlight({ text, query }: { text: string; query: string }) {
  const terms = normalize(query).split(/\s+/).filter((t) => t.length > 1);
  if (!terms.length) return <>{text}</>;
  const hay = normalize(text);
  const marks = new Array<boolean>(text.length).fill(false);
  for (const t of terms) {
    let i = hay.indexOf(t);
    while (i !== -1) {
      for (let k = i; k < i + t.length; k++) marks[k] = true;
      i = hay.indexOf(t, i + t.length);
    }
  }
  const parts: React.ReactNode[] = [];
  let start = 0;
  for (let i = 1; i <= text.length; i++) {
    if (i === text.length || marks[i] !== marks[start]) {
      const chunk = text.slice(start, i);
      parts.push(
        marks[start] ? (
          <mark key={start} className="rounded-[3px] bg-[#2f6bff]/15 px-px text-inherit">
            {chunk}
          </mark>
        ) : (
          chunk
        )
      );
      start = i;
    }
  }
  return <>{parts}</>;
}

export function HelpSearch({
  entries,
  size = "lg",
  contactEmail,
  className,
}: {
  entries: HelpSearchEntry[];
  size?: "lg" | "sm";
  contactEmail: string;
  className?: string;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const deferred = useDeferredValue(query);
  const results = useMemo(() => search(entries, deferred), [entries, deferred]);
  const showPanel = open && deferred.trim().length > 1;

  // "/" focuses the search from anywhere on the page.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (e.key !== "/" || e.metaKey || e.ctrlKey || target?.closest("input, textarea, [contenteditable=true]")) return;
      e.preventDefault();
      inputRef.current?.focus();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") {
      if (query) setQuery("");
      else inputRef.current?.blur();
      return;
    }
    if (!showPanel || !results.length) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => (a + 1) % results.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => (a - 1 + results.length) % results.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      router.push(results[Math.min(active, results.length - 1)].href);
      setOpen(false);
    }
  }

  const lg = size === "lg";

  return (
    <div
      className={cn("relative", className)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false);
      }}
    >
      <div
        className={cn(
          "flex items-center gap-3 rounded-xl border border-border bg-background shadow-xs transition-shadow focus-within:border-[#2f6bff]/50 focus-within:ring-4 focus-within:ring-[#2f6bff]/10",
          lg ? "h-14 px-4 shadow-[0_8px_24px_-12px_rgb(16_24_40/0.18)]" : "h-10 px-3"
        )}
      >
        <Search className={cn("shrink-0 text-muted-foreground", lg ? "size-5" : "size-4")} aria-hidden />
        <input
          ref={inputRef}
          type="search"
          role="combobox"
          aria-expanded={showPanel}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showPanel && results.length ? `${listId}-${active}` : undefined}
          aria-label="Buscar en la ayuda"
          placeholder={lg ? "Busca una funcionalidad: «crear factura», «invitar», «ChatGPT»…" : "Buscar en la ayuda…"}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          className={cn(
            "min-w-0 flex-1 bg-transparent text-foreground outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden",
            lg ? "text-[16px]" : "text-[14px]"
          )}
        />
        {query ? (
          <button
            type="button"
            aria-label="Borrar búsqueda"
            onClick={() => {
              setQuery("");
              inputRef.current?.focus();
            }}
            className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        ) : (
          <kbd className="hidden rounded-md border border-border bg-muted px-1.5 py-0.5 font-sans text-[11px] font-medium text-muted-foreground sm:inline">
            /
          </kbd>
        )}
      </div>

      {showPanel && (
        <div
          className={cn(
            "absolute inset-x-0 top-full z-40 mt-2 overflow-hidden rounded-xl border border-border bg-popover text-left shadow-[0_24px_48px_-16px_rgb(16_24_40/0.25)] dark:shadow-[0_24px_48px_-12px_rgb(0_0_0/0.6)]"
          )}
        >
          {results.length ? (
            <ul id={listId} role="listbox" aria-label="Resultados" className="max-h-[420px] overflow-y-auto p-1.5">
              {results.map((r, i) => (
                <li key={r.href} id={`${listId}-${i}`} role="option" aria-selected={i === active}>
                  <Link
                    href={r.href}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => setOpen(false)}
                    className={cn(
                      "flex items-start gap-3 rounded-lg px-3 py-2.5 transition-colors",
                      i === active ? "bg-muted" : "hover:bg-muted/60"
                    )}
                  >
                    <FileText className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[14px] font-medium text-foreground">
                        <Highlight text={r.title} query={deferred} />
                      </span>
                      <span className="mt-0.5 block truncate text-[12.5px] text-muted-foreground">
                        {r.category} · {r.summary}
                      </span>
                    </span>
                    {i === active && <CornerDownLeft className="mt-1 size-3.5 shrink-0 text-muted-foreground" aria-hidden />}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div id={listId} className="px-4 py-6 text-center">
              <p className="text-[14px] font-medium text-foreground">Sin resultados para «{deferred.trim()}»</p>
              <p className="mt-1 text-[13px] text-muted-foreground">
                Prueba con otras palabras o{" "}
                <a href={`mailto:${contactEmail}`} className="inline-flex items-center gap-1 font-medium text-foreground underline underline-offset-4">
                  escríbenos <ArrowRight className="size-3" />
                </a>
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
