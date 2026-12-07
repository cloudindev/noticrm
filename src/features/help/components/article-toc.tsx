"use client";

import React, { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/** "En esta página": anchors to the article sections, highlighting the one being read. */
export function ArticleToc({ items }: { items: { id: string; label: string }[] }) {
  const [active, setActive] = useState<string | null>(null);

  useEffect(() => {
    const els = items.map((i) => document.getElementById(i.id)).filter((e): e is HTMLElement => e !== null);
    if (!els.length) return;
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      // A section is "current" while it sits in the upper part of the viewport.
      { rootMargin: "-80px 0px -65% 0px" }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [items]);

  return (
    <nav aria-label="En esta página">
      <p className="text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">En esta página</p>
      <ul className="mt-3 space-y-px border-l border-border">
        {items.map((i) => (
          <li key={i.id}>
            <a
              href={`#${i.id}`}
              className={cn(
                "-ml-px block border-l-2 py-1 pl-3 text-[13px] leading-snug transition-colors",
                active === i.id
                  ? "border-[#2f6bff] font-medium text-foreground"
                  : "border-transparent text-muted-foreground hover:border-foreground/20 hover:text-foreground"
              )}
            >
              {i.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
