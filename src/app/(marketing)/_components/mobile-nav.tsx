"use client";

import React, { useRef } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { primaryLink, secondaryLink } from "./ui";

/*
 * Mobile menu built on <details>: works without JS; the only client logic closes it
 * after following a link (anchors don't navigate away, so it would stay open).
 */
export function MobileNav({ links }: { links: { href: string; label: string }[] }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const close = () => ref.current?.removeAttribute("open");

  return (
    <details ref={ref} className="group md:hidden">
      <summary
        aria-label="Abrir menú"
        className="flex size-9 cursor-pointer list-none items-center justify-center rounded-lg border border-border bg-background text-foreground shadow-xs outline-none focus-visible:ring-3 focus-visible:ring-[#2f6bff]/35 [&::-webkit-details-marker]:hidden"
      >
        <Menu className="size-4 group-open:hidden" aria-hidden />
        <X className="hidden size-4 group-open:block" aria-hidden />
      </summary>
      <div
        className="absolute inset-x-0 top-full border-b border-border bg-background px-4 pt-2 pb-5 shadow-[0_16px_24px_-12px_rgb(16_24_40/0.12)]"
        onClick={(e) => {
          if ((e.target as HTMLElement).closest("a")) close();
        }}
      >
        <nav aria-label="Menú móvil">
          <ul className="flex flex-col">
            {links.map((l) => (
              <li key={l.href}>
                <a
                  href={l.href}
                  className="flex h-11 items-center border-b border-border/70 text-[15px] font-medium text-foreground outline-none focus-visible:text-[#1f5af0]"
                >
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Link href="/login" className={cn(secondaryLink, "h-10 text-[14px]")}>
            Iniciar sesión
          </Link>
          <Link href="/register" className={cn(primaryLink, "h-10 text-[14px]")}>
            Empieza gratis
          </Link>
        </div>
      </div>
    </details>
  );
}
