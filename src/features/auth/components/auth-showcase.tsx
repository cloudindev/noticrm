import React from "react";
import { CreditCard, Globe, LayoutGrid, Receipt, Rows3, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

/*
 * Right-hand panel of the auth screens: value proposition + a stylised, purely decorative
 * preview of the product (pipeline board) built with divs. Hidden below `lg`.
 */

type Deal = { company: string; amount: string; owner: string; tone: string; tag?: string; hot?: boolean };

const COLUMNS: { name: string; dot: string; total: string; deals: Deal[] }[] = [
  {
    name: "Calificado",
    dot: "bg-slate-400",
    total: "18.400 €",
    deals: [
      { company: "Vinos del Duero", amount: "6.200 €", owner: "LM", tone: "bg-rose-500", tag: "Inbound" },
      { company: "Estudio Lumen", amount: "4.900 €", owner: "AG", tone: "bg-amber-500" },
      { company: "Tecnova Labs", amount: "7.300 €", owner: "JR", tone: "bg-cyan-600" },
    ],
  },
  {
    name: "Propuesta",
    dot: "bg-[#2f6bff]",
    total: "31.750 €",
    deals: [
      { company: "Clínica Arenal", amount: "12.500 €", owner: "AG", tone: "bg-emerald-600", tag: "Abierta 3×", hot: true },
      { company: "Mar Azul Hoteles", amount: "19.250 €", owner: "LM", tone: "bg-sky-600" },
    ],
  },
  {
    name: "Negociación",
    dot: "bg-violet-500",
    total: "24.000 €",
    deals: [
      { company: "Iberia Logística", amount: "24.000 €", owner: "JR", tone: "bg-indigo-600", tag: "Cierre 12 dic" },
    ],
  },
  {
    name: "Ganado",
    dot: "bg-emerald-500",
    total: "42.180 €",
    deals: [
      { company: "Taller Norte", amount: "8.680 €", owner: "AG", tone: "bg-orange-500" },
      { company: "Panadería Sol", amount: "3.500 €", owner: "LM", tone: "bg-yellow-500" },
    ],
  },
];

const TRUST = [
  { icon: CreditCard, text: "14 días gratis, sin tarjeta" },
  { icon: Globe, text: "Datos alojados en la UE" },
  { icon: Receipt, text: "Facturación para España incluida" },
  { icon: Sparkles, text: "IA con Claude, ChatGPT o Gemini" },
];

function DealCard({ deal }: { deal: Deal }) {
  return (
    <div className="rounded-md border border-border bg-card p-2 shadow-[0_1px_2px_rgb(16_24_40/0.05)]">
      <div className="flex items-center gap-1.5">
        <span className={cn("flex size-4 shrink-0 items-center justify-center rounded-[4px] text-[8px] font-bold text-white", deal.tone)}>
          {deal.company.charAt(0)}
        </span>
        <span className="truncate text-[11px] font-medium text-foreground">{deal.company}</span>
      </div>
      <div className="mt-1.5 flex items-center justify-between">
        <span className="text-[11px] tabular-nums text-muted-foreground">{deal.amount}</span>
        <span className="flex size-4 items-center justify-center rounded-full bg-muted text-[7px] font-semibold text-muted-foreground ring-1 ring-border">
          {deal.owner}
        </span>
      </div>
      {deal.tag && (
        <span
          className={cn(
            "mt-1.5 inline-flex rounded px-1 py-px text-[9.5px] font-medium",
            deal.hot
              ? "bg-[#2f6bff]/10 text-[#2f6bff] dark:text-[#8eb0ff]"
              : "bg-muted text-muted-foreground"
          )}
        >
          {deal.tag}
        </span>
      )}
    </div>
  );
}

function PipelinePreview() {
  return (
    <div className="relative w-[600px] xl:w-full xl:max-w-[640px]">
      {/* App window */}
      <div className="overflow-hidden rounded-xl border border-border bg-background shadow-[0_24px_48px_-12px_rgb(16_24_40/0.18),0_4px_12px_-4px_rgb(16_24_40/0.08)] dark:shadow-[0_24px_48px_-12px_rgb(0_0_0/0.6)]">
        <div className="flex items-center gap-3 border-b border-border px-3.5 py-2.5">
          <div className="flex gap-1.5" aria-hidden>
            <span className="size-2 rounded-full bg-border" />
            <span className="size-2 rounded-full bg-border" />
            <span className="size-2 rounded-full bg-border" />
          </div>
          <span className="text-[12px] font-semibold text-foreground">Oportunidades</span>
          <span className="rounded bg-muted px-1.5 py-px text-[10px] font-medium tabular-nums text-muted-foreground">8</span>
          <div className="ml-2 flex items-center gap-0.5 rounded-md bg-muted p-0.5 text-[10.5px] font-medium">
            <span className="flex items-center gap-1 rounded-[5px] bg-background px-1.5 py-0.5 text-foreground shadow-xs">
              <LayoutGrid className="size-3" aria-hidden /> Tablero
            </span>
            <span className="flex items-center gap-1 px-1.5 py-0.5 text-muted-foreground">
              <Rows3 className="size-3" aria-hidden /> Tabla
            </span>
          </div>
          <div className="ml-auto flex -space-x-1" aria-hidden>
            {[
              ["AG", "bg-rose-500"],
              ["LM", "bg-sky-500"],
              ["JR", "bg-amber-500"],
            ].map(([i, tone]) => (
              <span
                key={i}
                className={cn(
                  "flex size-[22px] items-center justify-center rounded-full text-[8px] font-semibold text-white ring-2 ring-background",
                  tone
                )}
              >
                {i}
              </span>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-4 gap-2.5 bg-muted/40 p-3">
          {COLUMNS.map((col) => (
            <div key={col.name} className="flex min-w-0 flex-col gap-1.5">
              <div className="flex items-center gap-1.5 px-0.5 pb-0.5">
                <span className={cn("size-1.5 rounded-full", col.dot)} />
                <span className="truncate text-[11px] font-medium text-foreground">{col.name}</span>
                <span className="ml-auto text-[10px] tabular-nums text-muted-foreground">{col.total}</span>
              </div>
              {col.deals.map((d) => (
                <DealCard key={d.company} deal={d} />
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* Floating AI suggestion */}
      <div className="absolute -right-3 -bottom-9 w-[290px] rounded-xl border border-border bg-card p-3 shadow-[0_16px_32px_-8px_rgb(16_24_40/0.2)] dark:shadow-[0_16px_32px_-8px_rgb(0_0_0/0.6)]">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-foreground">
          <span className="flex size-5 items-center justify-center rounded-md bg-[#2f6bff] text-white">
            <Sparkles className="size-3" aria-hidden />
          </span>
          Asistente IA
          <span className="ml-auto text-[10px] font-normal text-muted-foreground">ahora</span>
        </div>
        <p className="mt-2 text-[11.5px] leading-[1.45] text-muted-foreground">
          <span className="font-medium text-foreground">Clínica Arenal</span> ha abierto la propuesta 3 veces hoy.
          ¿Programo una llamada para mañana a las 10:00?
        </p>
        <div className="mt-2.5 flex gap-1.5">
          <span className="rounded-md bg-foreground px-2 py-1 text-[10.5px] font-medium text-background">Programar</span>
          <span className="rounded-md border border-border px-2 py-1 text-[10.5px] font-medium text-muted-foreground">Ahora no</span>
        </div>
      </div>

      {/* Floating invoice chip */}
      <div className="absolute -top-5 right-20 flex items-center gap-2 rounded-lg border border-border bg-card py-1.5 pr-3 pl-1.5 shadow-[0_12px_24px_-8px_rgb(16_24_40/0.18)] dark:shadow-[0_12px_24px_-8px_rgb(0_0_0/0.6)]">
        <span className="flex size-6 items-center justify-center rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
          <Receipt className="size-3.5" aria-hidden />
        </span>
        <div className="leading-tight">
          <div className="text-[10.5px] font-medium text-foreground">Factura F-2026-0142</div>
          <div className="text-[10px] text-muted-foreground">
            <span className="text-emerald-600 dark:text-emerald-400">Pagada</span> · 8.680,00 €
          </div>
        </div>
      </div>
    </div>
  );
}

export function AuthShowcase() {
  return (
    <div className="relative flex h-full flex-col justify-center gap-14 overflow-hidden px-12 py-14 xl:px-16">
      {/* Backdrop: dot grid + soft brand glow */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-60 [background-image:radial-gradient(var(--border)_1px,transparent_1px)] [background-size:18px_18px] [mask-image:radial-gradient(ellipse_80%_70%_at_60%_45%,black,transparent)]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 -right-40 size-[520px] rounded-full bg-[#2f6bff]/10 blur-3xl dark:bg-[#2f6bff]/15"
      />

      <div className="relative max-w-[480px]">
        <p className="text-[12px] font-medium tracking-wide text-[#2f6bff] uppercase dark:text-[#8eb0ff]">CRM para equipos B2B</p>
        <h2 className="mt-3 text-[30px] leading-[1.15] font-semibold tracking-[-0.025em] text-foreground xl:text-[34px]">
          Todo tu proceso comercial, en un solo lugar.
        </h2>
        <p className="mt-3 text-[14.5px] leading-relaxed text-muted-foreground">
          Contactos, oportunidades, presupuestos y facturas, con un asistente de IA que trabaja sobre tus propios datos.
        </p>
      </div>

      <div className="relative -mr-28 pt-2 pb-8 xl:mr-0" aria-hidden>
        <PipelinePreview />
      </div>

      <ul className="relative grid max-w-[520px] grid-cols-2 gap-x-6 gap-y-3">
        {TRUST.map(({ icon: Icon, text }) => (
          <li key={text} className="flex items-center gap-2.5 text-[13px] text-foreground/80">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-md border border-border bg-card text-[#2f6bff] shadow-xs dark:text-[#8eb0ff]">
              <Icon className="size-3.5" aria-hidden />
            </span>
            {text}
          </li>
        ))}
      </ul>
    </div>
  );
}
