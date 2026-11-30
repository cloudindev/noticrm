import React from "react";
import { cn } from "@/lib/utils";

export type CoverData = { title: string; subtitle: string; imageUrl: string; color: string; intro: string };

/**
 * The quote cover page. `scale="thumb"` renders the small live preview used in
 * the editor/settings; `scale="page"` is the full A4 page used in the PDF.
 */
export function CoverPage({
  cover,
  issuerName,
  logoUrl,
  clientName,
  number,
  date,
  scale = "thumb",
}: {
  cover: CoverData;
  issuerName: string | null;
  logoUrl?: string | null;
  clientName: string | null;
  number: string | null;
  date?: string | null;
  scale?: "thumb" | "page";
}) {
  const color = /^#[0-9a-fA-F]{6}$/.test(cover.color) ? cover.color : "#2f6bff";
  const page = scale === "page";
  return (
    <div
      className={cn("relative flex flex-col overflow-hidden bg-white text-zinc-900", page ? "h-[297mm] w-[210mm]" : "aspect-[210/297] w-full rounded-md border border-border/60 shadow-sm")}
      style={{ fontSize: page ? undefined : "5px" }}
    >
      <div className="relative" style={{ background: color, height: page ? "48%" : "48%" }}>
        {cover.imageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={cover.imageUrl} alt="" className="absolute inset-0 h-full w-full object-cover opacity-90" />
        )}
        <div className="absolute inset-0" style={{ background: `linear-gradient(180deg, transparent 40%, ${color}cc 100%)` }} />
        <div className={cn("absolute left-0 right-0 flex items-center justify-between", page ? "top-[14mm] px-[18mm]" : "top-[6%] px-[8%]")}>
          {logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logoUrl} alt="" className={cn("rounded bg-white object-contain", page ? "h-12 p-1.5" : "h-[9%] max-h-5 p-0.5")} />
          ) : (
            <span className={cn("font-semibold text-white", page ? "text-lg" : "text-[1.8em]")}>{issuerName}</span>
          )}
        </div>
      </div>
      <div className={cn("flex flex-1 flex-col", page ? "px-[18mm] pt-[16mm] pb-[18mm]" : "px-[8%] pt-[7%] pb-[8%]")}>
        <div className={cn("h-1 rounded-full", page ? "mb-8 w-16" : "mb-[6%] w-[14%]")} style={{ background: color, height: page ? 4 : 2 }} />
        <h1 className={cn("font-bold leading-tight tracking-tight", page ? "text-[34pt]" : "text-[3.6em]")}>{cover.title || "Propuesta comercial"}</h1>
        {cover.subtitle && <p className={cn("mt-2 text-zinc-500", page ? "text-[15pt]" : "text-[1.9em]")}>{cover.subtitle}</p>}
        {cover.intro && (
          <p className={cn("whitespace-pre-line text-zinc-700", page ? "mt-10 max-w-[150mm] text-[11pt] leading-relaxed" : "mt-[6%] line-clamp-6 text-[1.3em] leading-snug")}>
            {cover.intro}
          </p>
        )}
        <div className={cn("mt-auto flex items-end justify-between border-t border-zinc-200 text-zinc-600", page ? "pt-5 text-[10pt]" : "pt-[3%] text-[1.2em]")}>
          <div>
            <div className="uppercase tracking-wider text-zinc-400" style={{ fontSize: page ? "8pt" : "0.9em" }}>
              Preparado para
            </div>
            <div className="font-semibold text-zinc-900">{clientName || "Cliente"}</div>
          </div>
          <div className="text-right">
            <div className="uppercase tracking-wider text-zinc-400" style={{ fontSize: page ? "8pt" : "0.9em" }}>
              Presupuesto
            </div>
            <div className="font-semibold text-zinc-900">
              {number ?? "P—"}
              {date ? ` · ${date}` : ""}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function CoverPreview(props: { cover: CoverData; issuerName: string | null; logoUrl?: string | null; clientName: string | null; number: string | null }) {
  return (
    <div>
      <div className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Vista previa</div>
      <CoverPage {...props} scale="thumb" />
    </div>
  );
}
