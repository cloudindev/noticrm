import React from "react";

/** Contact address shown on the legal pages. Change it here if the mailbox changes. */
export const LEGAL_EMAIL = "privacidad@noticrm.com";

export type LegalSection = { id: string; title: string; body: React.ReactNode };

export function LegalDoc({
  eyebrow,
  title,
  updated,
  intro,
  sections,
}: {
  eyebrow: string;
  title: string;
  updated: string;
  intro: React.ReactNode;
  sections: LegalSection[];
}) {
  return (
    <div className="mx-auto grid w-full max-w-[1080px] gap-10 px-5 py-10 sm:px-8 sm:py-14 lg:grid-cols-[200px_minmax(0,1fr)] lg:gap-16">
      <aside className="hidden lg:block">
        <nav aria-label="Contenido" className="sticky top-24 flex flex-col gap-0.5 text-[12.5px]">
          <p className="mb-2 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">Contenido</p>
          {sections.map((s, i) => (
            <a
              key={s.id}
              href={`#${s.id}`}
              className="rounded-md px-2 py-1 text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:bg-muted focus-visible:text-foreground"
            >
              {i + 1}. {s.title}
            </a>
          ))}
        </nav>
      </aside>

      <article className="min-w-0 max-w-[720px]">
        <header className="border-b border-border pb-8">
          <p className="text-[12px] font-medium tracking-wide text-[#2f6bff] uppercase dark:text-[#8eb0ff]">{eyebrow}</p>
          <h1 className="mt-2 text-[30px] leading-[1.15] font-semibold tracking-[-0.025em] sm:text-[36px]">{title}</h1>
          <p className="mt-3 text-[13px] text-muted-foreground">Última actualización: {updated}</p>
          <div className="mt-6 space-y-3 text-[15px] leading-[1.7] text-foreground/85">{intro}</div>
        </header>

        <div className="divide-y divide-border">
          {sections.map((s, i) => (
            <section key={s.id} id={s.id} className="scroll-mt-24 py-8">
              <h2 className="text-[18px] font-semibold tracking-[-0.01em]">
                <span className="mr-2 text-muted-foreground tabular-nums">{i + 1}.</span>
                {s.title}
              </h2>
              <div className="mt-3 space-y-3 text-[14.5px] leading-[1.7] text-foreground/85 [&_a]:font-medium [&_a]:text-[#2f6bff] [&_a]:underline-offset-4 hover:[&_a]:underline dark:[&_a]:text-[#8eb0ff] [&_li]:pl-1 [&_strong]:font-semibold [&_strong]:text-foreground [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5">
                {s.body}
              </div>
            </section>
          ))}
        </div>
      </article>
    </div>
  );
}
