import React from "react";
import Link from "next/link";
import { AlertTriangle, ChevronRight, CircleCheck, Lightbulb, Mail, MessageCircleQuestion } from "lucide-react";
import { cn } from "@/lib/utils";
import { RichText } from "./rich-text";

/* Presentational building blocks for the help center (server components, no hooks). */

export function Breadcrumbs({ items }: { items: { label: string; href?: string }[] }) {
  return (
    <nav aria-label="Ruta de navegación">
      <ol className="flex flex-wrap items-center gap-1 text-[13px] text-muted-foreground">
        {items.map((item, i) => (
          <li key={item.label} className="flex items-center gap-1">
            {i > 0 && <ChevronRight className="size-3.5 opacity-60" aria-hidden />}
            {item.href ? (
              <Link href={item.href} className="rounded-sm transition-colors hover:text-foreground">
                {item.label}
              </Link>
            ) : (
              <span aria-current="page" className="text-foreground/80">
                {item.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

const CALLOUTS = {
  tip: { icon: Lightbulb, title: "Consejo", box: "border-[#2f6bff]/20 bg-[#2f6bff]/[0.05]", icn: "text-[#2f6bff] dark:text-[#8eb0ff]" },
  warning: { icon: AlertTriangle, title: "Importante", box: "border-amber-500/25 bg-amber-500/[0.07]", icn: "text-amber-600 dark:text-amber-400" },
  result: { icon: CircleCheck, title: "Resultado", box: "border-emerald-500/25 bg-emerald-500/[0.06]", icn: "text-emerald-600 dark:text-emerald-400" },
} as const;

export function Callout({ kind, title, children, id }: { kind: keyof typeof CALLOUTS; title?: string; children: React.ReactNode; id?: string }) {
  const c = CALLOUTS[kind];
  const Icon = c.icon;
  return (
    <div id={id} className={cn("flex scroll-mt-24 gap-3 rounded-xl border px-4 py-3.5", c.box)}>
      <Icon className={cn("mt-0.5 size-[18px] shrink-0", c.icn)} aria-hidden />
      <div className="min-w-0 text-[14.5px] leading-relaxed text-foreground/85">
        <p className="font-semibold text-foreground">{title ?? c.title}</p>
        <div className="mt-0.5">{children}</div>
      </div>
    </div>
  );
}

/** "Ajustes › Miembros" — where to click, as UI chips. */
export function UiPath({ path }: { path: string[] }) {
  return (
    <p className="flex flex-wrap items-center gap-1 text-[12.5px]" aria-label={`Ruta: ${path.join(", ")}`}>
      {path.map((p, i) => (
        <React.Fragment key={p + i}>
          {i > 0 && <ChevronRight className="size-3 text-muted-foreground" aria-hidden />}
          <span className="rounded-md border border-border bg-background px-1.5 py-0.5 font-medium text-foreground shadow-xs">{p}</span>
        </React.Fragment>
      ))}
    </p>
  );
}

export function Paragraphs({ body, className }: { body: string | string[]; className?: string }) {
  return (
    <div className={cn("space-y-2.5", className)}>
      {[body].flat().map((p, i) => (
        <p key={i}>
          <RichText text={p} />
        </p>
      ))}
    </div>
  );
}

export function ContactCard({ email, className }: { email: string; className?: string }) {
  return (
    <section
      aria-labelledby="contact-title"
      className={cn(
        "relative overflow-hidden rounded-2xl border border-border bg-card p-6 shadow-xs sm:flex sm:items-center sm:gap-6 sm:p-8",
        className
      )}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute -top-24 -right-20 size-64 rounded-full bg-[#2f6bff]/[0.07] blur-3xl"
      />
      <span className="relative flex size-12 shrink-0 items-center justify-center rounded-[13px] bg-[#2f6bff]/10 text-[#2f6bff] dark:text-[#8eb0ff]">
        <MessageCircleQuestion className="size-6" aria-hidden />
      </span>
      <div className="relative mt-4 flex-1 sm:mt-0">
        <h2 id="contact-title" className="text-[17px] font-semibold text-foreground">
          ¿No encuentras lo que buscas?
        </h2>
        <p className="mt-1 text-[14.5px] leading-relaxed text-muted-foreground">
          Escríbenos contándonos qué necesitas y te ayudamos a resolverlo.
        </p>
      </div>
      <a
        href={`mailto:${email}`}
        className="relative mt-5 inline-flex h-10 items-center gap-2 rounded-lg bg-[#2f6bff] px-4 text-[14px] font-medium text-white shadow-[0_1px_2px_rgb(16_24_40/0.12),inset_0_1px_0_rgb(255_255_255/0.14)] transition-colors hover:bg-[#1f5af0] sm:mt-0"
      >
        <Mail className="size-4" aria-hidden />
        Contactar con soporte
      </a>
    </section>
  );
}
