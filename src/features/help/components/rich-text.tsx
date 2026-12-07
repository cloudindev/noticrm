import React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { TOKEN } from "../markup";

const linkClass =
  "font-medium text-[#1f5af0] underline decoration-[#2f6bff]/30 underline-offset-[3px] transition-colors hover:decoration-[#2f6bff] dark:text-[#8eb0ff]";

/** Renders the help center's inline markup (see src/features/help/types.ts). */
export function RichText({ text, className }: { text: string; className?: string }) {
  const out: React.ReactNode[] = [];
  let last = 0;
  let key = 0;
  for (const m of text.matchAll(TOKEN)) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const [, ui, bold, kbd, linkText, href] = m;
    if (ui) {
      out.push(
        <span
          key={key++}
          className="mx-px inline-flex items-center rounded-[5px] border border-border bg-muted/70 px-1.5 py-px align-baseline text-[0.9em] leading-snug font-medium whitespace-nowrap text-foreground"
        >
          {ui}
        </span>
      );
    } else if (bold) {
      out.push(
        <strong key={key++} className="font-semibold text-foreground">
          {bold}
        </strong>
      );
    } else if (kbd) {
      out.push(
        <kbd
          key={key++}
          className="mx-px inline-flex min-w-[1.5em] items-center justify-center rounded-[5px] border border-b-2 border-border bg-background px-1 font-sans text-[0.85em] font-medium text-foreground"
        >
          {kbd}
        </kbd>
      );
    } else if (linkText && href) {
      out.push(
        href.startsWith("/") ? (
          <Link key={key++} href={href} className={linkClass}>
            {linkText}
          </Link>
        ) : (
          <a key={key++} href={href} className={linkClass} target="_blank" rel="noopener noreferrer">
            {linkText}
          </a>
        )
      );
    }
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return <span className={cn(className)}>{out}</span>;
}
