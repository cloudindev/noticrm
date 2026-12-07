"use client";

import React, { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  BarChart2,
  Blocks,
  Building2,
  CalendarClock,
  CheckSquare,
  ChevronDown,
  Clock,
  FileSignature,
  Home,
  LayoutGrid,
  Mail,
  Plus,
  Receipt,
  Rows3,
  Search,
  Sparkles,
  Target,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Avatar, WindowFrame } from "./ui";

/*
 * Hero product preview: a stylised, purely decorative rendition of the NotiCRM
 * pipeline (sidebar + kanban), built with HTML/CSS. Fictional data.
 *
 * One timeline drives every animation, so only one thing happens at a time:
 * invoice notice → quote notice → the AI assistant opens, the question is typed,
 * it "thinks" and streams its answer → it closes and the loop starts again.
 * Each event highlights the deal it refers to. The loop pauses off-screen and
 * collapses to a static frame for prefers-reduced-motion.
 */

type Deal = { company: string; amount: string; owner: [string, string]; tone: string; date: string; tag?: string; hot?: boolean };

const COLUMNS: { name: string; dot: string; total: string; deals: Deal[] }[] = [
  {
    name: "Prospección",
    dot: "bg-blue-500",
    total: "21.300 €",
    deals: [
      { company: "Bodegas Ribera Alta", amount: "6.800 €", owner: ["MR", "bg-sky-500"], tone: "bg-rose-500", date: "18 dic", tag: "Web" },
      { company: "Grupo Lacasa Obras", amount: "9.200 €", owner: ["AP", "bg-amber-500"], tone: "bg-orange-500", date: "22 dic" },
      { company: "Ópticas Miramar", amount: "5.300 €", owner: ["JL", "bg-emerald-500"], tone: "bg-teal-600", date: "9 ene" },
    ],
  },
  {
    name: "Cualificada",
    dot: "bg-purple-500",
    total: "34.900 €",
    deals: [
      { company: "Clínica Dental Sur", amount: "14.500 €", owner: ["AP", "bg-amber-500"], tone: "bg-emerald-600", date: "12 dic", tag: "Referido" },
      { company: "Kora Arquitectos", amount: "20.400 €", owner: ["MR", "bg-sky-500"], tone: "bg-indigo-600", date: "30 dic" },
    ],
  },
  {
    name: "Propuesta enviada",
    dot: "bg-orange-500",
    total: "48.250 €",
    deals: [
      { company: "Hoteles Costa Brava", amount: "31.000 €", owner: ["JL", "bg-emerald-500"], tone: "bg-sky-600", date: "15 dic", tag: "Presupuesto P-0087", hot: true },
      { company: "Frutas Huerta Viva", amount: "17.250 €", owner: ["MR", "bg-sky-500"], tone: "bg-lime-600", date: "19 dic" },
    ],
  },
  {
    name: "Negociación",
    dot: "bg-pink-500",
    total: "26.800 €",
    deals: [
      { company: "Logística Ebro", amount: "26.800 €", owner: ["AP", "bg-amber-500"], tone: "bg-violet-600", date: "11 dic", tag: "Firma pendiente" },
    ],
  },
  {
    name: "Ganada",
    dot: "bg-green-500",
    total: "52.180 €",
    deals: [
      { company: "Taller Mecánico Norte", amount: "8.680 €", owner: ["JL", "bg-emerald-500"], tone: "bg-amber-600", date: "2 dic" },
      { company: "Estudio Lumen", amount: "43.500 €", owner: ["MR", "bg-sky-500"], tone: "bg-fuchsia-600", date: "28 nov" },
    ],
  },
];

const NAV = [
  { icon: Home, label: "Inicio" },
  { icon: CheckSquare, label: "Tareas", badge: "4" },
  { icon: Mail, label: "Correos" },
  { icon: BarChart2, label: "Informes" },
];

// Same coloured object icons as the app sidebar (src/components/app/app-sidebar.tsx).
const RECORDS = [
  { icon: Building2, label: "Empresas", color: "#2f6bff" },
  { icon: Users, label: "Personas", color: "#10b981" },
  { icon: Target, label: "Oportunidades", color: "#f26522", active: true },
];

function ObjIcon({ color, icon: Icon }: { color: string; icon: React.ComponentType<{ className?: string; strokeWidth?: number }> }) {
  return (
    <span className="flex size-4 shrink-0 items-center justify-center rounded-[4.5px] text-white" style={{ background: color }}>
      <Icon className="size-2.5" strokeWidth={2.5} />
    </span>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-center gap-1 px-1.5 pb-1 text-[10.5px] font-medium text-muted-foreground">
      <ChevronDown className="size-3" />
      {children}
    </p>
  );
}

type Tone = "emerald" | "blue";

const HIGHLIGHT: Record<Tone, string> = {
  emerald: "border-emerald-500/50 ring-3 ring-emerald-500/15",
  blue: "border-[#2f6bff]/50 ring-3 ring-[#2f6bff]/15",
};

function DealCard({ deal, highlight }: { deal: Deal; highlight?: Tone }) {
  return (
    <div
      className={cn(
        "rounded-lg border bg-card p-2.5 shadow-[0_1px_2px_rgb(16_24_40/0.05)] transition-[border-color,box-shadow] duration-500",
        highlight ? HIGHLIGHT[highlight] : "border-border ring-0 ring-transparent"
      )}
    >
      <div className="flex items-center gap-1.5">
        <span className={cn("flex size-[18px] shrink-0 items-center justify-center rounded-[5px] text-[9px] font-bold text-white", deal.tone)}>
          {deal.company.charAt(0)}
        </span>
        <span className="truncate text-[12px] font-medium text-foreground">{deal.company}</span>
      </div>
      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="text-[12px] font-medium tabular-nums text-foreground/80">{deal.amount}</span>
        <span className="flex items-center gap-1.5">
          <span className="flex items-center gap-1 text-[10.5px] text-muted-foreground">
            <CalendarClock className="size-3" />
            {deal.date}
          </span>
          <Avatar initials={deal.owner[0]} tone={deal.owner[1]} className="size-[18px] ring-0" />
        </span>
      </div>
      {deal.tag && (
        <span
          className={cn(
            "mt-2 inline-flex rounded-[5px] px-1.5 py-px text-[10.5px] font-medium",
            deal.hot ? "bg-[#2f6bff]/10 text-[#1f5af0] dark:text-[#8eb0ff]" : "bg-muted text-muted-foreground"
          )}
        >
          {deal.tag}
        </span>
      )}
    </div>
  );
}

function Sidebar() {
  return (
    <div className="hidden w-[196px] shrink-0 flex-col gap-4 border-r border-border bg-sidebar px-2.5 py-3 md:flex">
      <div className="flex items-center gap-2 px-1.5">
        <span className="flex size-[22px] items-center justify-center rounded-md bg-[#2f6bff] text-[10px] font-bold text-white">E</span>
        <span className="truncate text-[12.5px] font-semibold text-foreground">Estudio Norte</span>
        <ChevronDown className="ml-auto size-3.5 text-muted-foreground" />
      </div>
      <div className="flex items-center gap-2 rounded-md border border-border bg-background px-2 py-1.5 text-[11.5px] text-muted-foreground">
        <Search className="size-3.5" />
        Buscar
        <kbd className="ml-auto rounded border border-border bg-muted px-1 font-sans text-[10px]">⌘K</kbd>
      </div>
      <ul className="flex flex-col gap-px">
        {NAV.map(({ icon: Icon, label, badge }) => (
          <li key={label} className="flex items-center gap-2 rounded-md px-2 py-1.5 text-[12px] text-foreground/75">
            <Icon className="size-3.5" />
            {label}
            {badge && <span className="ml-auto rounded bg-muted px-1.5 text-[10px] font-medium tabular-nums text-muted-foreground">{badge}</span>}
          </li>
        ))}
      </ul>
      <div>
        <SectionLabel>Registros</SectionLabel>
        <ul className="flex flex-col gap-px">
          {RECORDS.map(({ icon, label, color, active }) => (
            <li
              key={label}
              className={cn(
                "flex items-center gap-2 rounded-md px-2 py-1.5 text-[12px]",
                active ? "bg-background font-medium text-foreground shadow-xs ring-1 ring-border" : "text-foreground/75"
              )}
            >
              <ObjIcon color={color} icon={icon} />
              {label}
            </li>
          ))}
        </ul>
      </div>
      <div>
        <SectionLabel>Módulos</SectionLabel>
        <ul className="flex flex-col gap-px">
          <li className="flex items-center gap-2 rounded-md px-2 py-1.5 text-[12px] text-foreground/75">
            <ObjIcon color="#0f766e" icon={Receipt} />
            Facturación
          </li>
        </ul>
      </div>
      <div className="mt-auto flex items-center gap-2 rounded-md px-2 py-1.5 text-[12px] text-foreground/75">
        <Blocks className="size-3.5" />
        Marketplace
      </div>
    </div>
  );
}

function Board({ highlight }: { highlight: { company: string; tone: Tone } | null }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col">
      {/* Toolbar */}
      <div className="flex items-center gap-2.5 border-b border-border px-3.5 py-2.5 sm:px-4">
        <Target className="size-4 text-muted-foreground" />
        <span className="text-[13px] font-semibold text-foreground">Oportunidades</span>
        <span className="rounded bg-muted px-1.5 py-px text-[10.5px] font-medium tabular-nums text-muted-foreground">10</span>
        <div className="ml-1 hidden items-center gap-0.5 rounded-md bg-muted p-0.5 text-[11px] font-medium sm:flex">
          <span className="flex items-center gap-1 rounded-[5px] bg-background px-2 py-0.5 text-foreground shadow-xs">
            <LayoutGrid className="size-3" /> Tablero
          </span>
          <span className="flex items-center gap-1 px-2 py-0.5 text-muted-foreground">
            <Rows3 className="size-3" /> Tabla
          </span>
          <span className="flex items-center gap-1 px-2 py-0.5 text-muted-foreground">
            <Clock className="size-3" /> Previsión
          </span>
        </div>
        <div className="ml-auto flex items-center gap-2.5">
          <div className="hidden -space-x-1 lg:flex">
            <Avatar initials="AP" tone="bg-amber-500" />
            <Avatar initials="MR" tone="bg-sky-500" />
            <Avatar initials="JL" tone="bg-emerald-500" />
          </div>
          <span className="flex items-center gap-1 rounded-md bg-foreground px-2 py-1 text-[11px] font-medium text-background">
            <Plus className="size-3" />
            <span className="hidden sm:inline">Nueva oportunidad</span>
            <span className="sm:hidden">Nueva</span>
          </span>
        </div>
      </div>

      {/* Pipeline summary */}
      <div className="flex items-center gap-5 border-b border-border px-3.5 py-2 text-[11px] text-muted-foreground sm:px-4">
        <span>
          Pipeline abierto <span className="font-medium tabular-nums text-foreground">131.250 €</span>
        </span>
        <span className="hidden sm:inline">
          Ponderado <span className="font-medium tabular-nums text-foreground">56.825 €</span>
        </span>
        <span className="hidden md:inline">
          Ganado este trimestre <span className="font-medium tabular-nums text-emerald-700 dark:text-emerald-400">52.180 €</span>
        </span>
      </div>

      {/* Columns */}
      <div className="flex gap-2.5 overflow-hidden bg-muted/40 p-3 sm:p-3.5">
        {COLUMNS.map((col, i) => (
          <div
            key={col.name}
            className={cn("flex w-[188px] shrink-0 flex-col gap-2 lg:w-auto lg:min-w-0 lg:flex-1", i === 4 && "lg:hidden xl:flex")}
          >
            <div className="flex items-center gap-1.5 px-0.5">
              <span className={cn("size-2 rounded-full", col.dot)} />
              <span className="truncate text-[11.5px] font-medium text-foreground">{col.name}</span>
              <span className="text-[10.5px] tabular-nums text-muted-foreground">{col.deals.length}</span>
              <span className="ml-auto text-[10.5px] tabular-nums text-muted-foreground">{col.total}</span>
            </div>
            {col.deals.map((d) => (
              <DealCard key={d.company} deal={d} highlight={highlight?.company === d.company ? highlight.tone : undefined} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ timeline */

const STEPS = [
  { id: "idle", ms: 900 },
  { id: "invoice", ms: 3400 },
  { id: "gap", ms: 450 },
  { id: "quote", ms: 3400 },
  { id: "gap2", ms: 450 },
  { id: "ai-open", ms: 500 },
  { id: "ai-type", ms: 1500 },
  { id: "ai-think", ms: 1100 },
  { id: "ai-answer", ms: 2400 },
  { id: "ai-hold", ms: 4200 },
  { id: "ai-close", ms: 700 },
] as const;

type StepId = (typeof STEPS)[number]["id"];
const stepIndex = (id: StepId) => STEPS.findIndex((s) => s.id === id);

const NOTICES = {
  invoice: {
    icon: Receipt,
    title: "Factura F-2026/0142",
    status: "Cobrada",
    amount: "10.502,80 €",
    tone: "emerald" as const,
    company: "Taller Mecánico Norte",
  },
  quote: {
    icon: FileSignature,
    title: "Presupuesto P-0088",
    status: "Enviado a firmar",
    amount: "32.428,00 €",
    tone: "blue" as const,
    company: "Logística Ebro",
  },
};

const NOTICE_TONE: Record<Tone, { tile: string; text: string }> = {
  emerald: { tile: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400", text: "text-emerald-700 dark:text-emerald-400" },
  blue: { tile: "bg-[#2f6bff]/10 text-[#1f5af0] dark:text-[#8eb0ff]", text: "text-[#1f5af0] dark:text-[#8eb0ff]" },
};

const QUESTION = "Resume el estado del pipeline";
const CHAR_MS = 40;
const WORD_MS = 55;

// The answer, split into words (each keeps its trailing space) so it can stream in.
const ANSWER: { text: string; strong?: boolean }[] = [
  { text: "Tienes " },
  { text: "8 oportunidades abiertas", strong: true },
  { text: " por " },
  { text: "131.250 €", strong: true },
  { text: ". La mayor es " },
  { text: "Hoteles Costa Brava", strong: true },
  { text: " (31.000 €), con la propuesta enviada y cierre previsto el 15 de diciembre." },
];
const ANSWER_WORDS = ANSWER.flatMap((seg) => seg.text.split(/(?<=\s)/).map((w) => ({ text: w, strong: seg.strong })));

const EASE = "ease-[cubic-bezier(0.22,1,0.36,1)]";

function subscribeReducedMotion(cb: () => void) {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

function useReducedMotion() {
  return useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false
  );
}

function Notice({ notice, show }: { notice: (typeof NOTICES)[keyof typeof NOTICES]; show: boolean }) {
  const Icon = notice.icon;
  const tone = NOTICE_TONE[notice.tone];
  return (
    <div
      className={cn(
        "absolute -top-6 left-[57%] hidden items-center gap-2.5 rounded-lg border border-border bg-card py-2 pr-3.5 pl-2 shadow-[0_12px_24px_-8px_rgb(16_24_40/0.2)] transition-[opacity,translate,scale] duration-500 lg:flex dark:shadow-[0_12px_24px_-8px_rgb(0_0_0/0.6)]",
        EASE,
        show ? "translate-y-0 scale-100 opacity-100" : "-translate-y-2 scale-[0.97] opacity-0"
      )}
    >
      <span className={cn("flex size-7 items-center justify-center rounded-md", tone.tile)}>
        <Icon className="size-4" />
      </span>
      <div className="leading-tight">
        <div className="text-[11.5px] font-medium text-foreground">{notice.title}</div>
        <div className="text-[10.5px] whitespace-nowrap text-muted-foreground">
          <span className={tone.text}>{notice.status}</span> · {notice.amount}
        </div>
      </div>
    </div>
  );
}

function Assistant({ open, typed, thinking, answered }: { open: boolean; typed: boolean; thinking: boolean; answered: boolean }) {
  return (
    <div
      className={cn(
        "absolute -right-4 bottom-10 hidden w-[300px] rounded-xl border border-border bg-card p-3.5 shadow-[0_20px_40px_-12px_rgb(16_24_40/0.22)] transition-[opacity,translate,scale] duration-500 lg:block xl:-right-10 dark:shadow-[0_20px_40px_-12px_rgb(0_0_0/0.6)]",
        EASE,
        open ? "translate-y-0 scale-100 opacity-100" : "translate-y-3 scale-[0.98] opacity-0"
      )}
    >
      <div className="flex items-center gap-2 text-[12px] font-semibold text-foreground">
        <span className="flex size-5 items-center justify-center rounded-md bg-[#2f6bff] text-white">
          <Sparkles className="size-3" />
        </span>
        Asistente IA
        <span className="ml-auto text-[10.5px] font-normal text-muted-foreground">Claude</span>
      </div>

      {/* Question: characters appear one after another ("typing"). Hidden ones still reserve their space. */}
      <p className="mt-2.5 rounded-lg bg-muted px-2.5 py-1.5 text-[11.5px] text-foreground">
        {QUESTION.split("").map((c, i) => (
          <span
            key={i}
            className="transition-opacity duration-75"
            style={{ opacity: typed ? 1 : 0, transitionDelay: typed ? `${i * CHAR_MS}ms` : "0ms" }}
          >
            {c}
          </span>
        ))}
      </p>

      {/* Answer: words stream in; the full text is always laid out so the card never changes size. */}
      <div className="relative mt-2">
        <span
          className={cn(
            "absolute top-1 left-0 flex gap-1 transition-opacity duration-300",
            thinking ? "opacity-100" : "opacity-0"
          )}
        >
          {[0, 150, 300].map((d) => (
            <span key={d} className="size-1.5 animate-bounce rounded-full bg-muted-foreground/60" style={{ animationDelay: `${d}ms` }} />
          ))}
        </span>
        <p className="text-[11.5px] leading-[1.5] text-muted-foreground">
          {ANSWER_WORDS.map((w, i) => (
            <span
              key={i}
              className={cn("transition-opacity duration-300", w.strong && "font-medium text-foreground")}
              style={{ opacity: answered ? 1 : 0, transitionDelay: answered ? `${i * WORD_MS}ms` : "0ms" }}
            >
              {w.text}
            </span>
          ))}
        </p>
      </div>
    </div>
  );
}

export function ProductPreview() {
  const rootRef = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);
  const [inView, setInView] = useState(false);
  const reducedMotion = useReducedMotion();

  // Only run the loop while the preview is on screen.
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.25 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (reducedMotion || !inView) return;
    const t = setTimeout(() => setStep((s) => (s + 1) % STEPS.length), STEPS[step].ms);
    return () => clearTimeout(t);
  }, [step, inView, reducedMotion]);

  const id: StepId = STEPS[step].id;
  const at = (from: StepId, to: StepId) => step >= stepIndex(from) && step <= stepIndex(to);

  const showInvoice = reducedMotion || id === "invoice";
  const showQuote = !reducedMotion && id === "quote";
  const aiOpen = reducedMotion || at("ai-open", "ai-hold");
  const typed = reducedMotion || at("ai-type", "ai-hold");
  const thinking = !reducedMotion && id === "ai-think";
  const answered = reducedMotion || at("ai-answer", "ai-hold");

  const highlight = reducedMotion
    ? null
    : id === "invoice"
      ? { company: NOTICES.invoice.company, tone: NOTICES.invoice.tone }
      : id === "quote"
        ? { company: NOTICES.quote.company, tone: NOTICES.quote.tone }
        : at("ai-answer", "ai-hold")
          ? { company: "Hoteles Costa Brava", tone: "blue" as const }
          : null;

  return (
    <div ref={rootRef} className="relative">
      <WindowFrame className="relative">
        <div className="flex h-[400px] sm:h-[452px]">
          <Sidebar />
          <Board highlight={highlight} />
        </div>
        {/* Fade the bottom so the board reads as a cut-out of a longer page */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-background to-transparent" />
      </WindowFrame>

      <Assistant open={aiOpen} typed={typed} thinking={thinking} answered={answered} />
      <Notice notice={NOTICES.invoice} show={showInvoice} />
      <Notice notice={NOTICES.quote} show={showQuote} />
    </div>
  );
}
