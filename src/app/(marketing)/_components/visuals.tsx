import React from "react";
import {
  ArrowUp,
  BadgeCheck,
  CalendarClock,
  Check,
  Clock,
  FileSignature,
  FileText,
  Link2,
  Mail,
  PenLine,
  Phone,
  ShieldCheck,
  Sparkles,
  StickyNote,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Avatar, WindowFrame } from "./ui";

/* Decorative product snippets for the landing sections. Fictional data, aria-hidden by the caller. */

/* ------------------------------------------------------------------ AI */

const PROVIDERS = [
  { name: "Claude", active: true },
  { name: "ChatGPT" },
  { name: "Gemini" },
];

export function AiChatMock() {
  return (
    <WindowFrame>
      <div className="flex items-center gap-2 border-b border-border px-4 py-3">
        <span className="flex size-6 items-center justify-center rounded-md bg-[#2f6bff] text-white">
          <Sparkles className="size-3.5" />
        </span>
        <span className="text-[13px] font-semibold text-foreground">Asistente</span>
        <div className="ml-auto flex items-center gap-0.5 rounded-md bg-muted p-0.5 text-[11px] font-medium">
          {PROVIDERS.map((p) => (
            <span
              key={p.name}
              className={cn(
                "rounded-[5px] px-2 py-0.5",
                p.active ? "bg-background text-foreground shadow-xs" : "text-muted-foreground"
              )}
            >
              {p.name}
            </span>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-4 bg-muted/30 px-4 py-5 sm:px-5">
        <div className="ml-auto max-w-[82%] rounded-2xl rounded-br-md bg-foreground px-3.5 py-2 text-[13px] text-background">
          ¿Con qué clientes debería hablar esta semana?
        </div>

        <div className="flex gap-2.5">
          <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border border-border bg-card text-[#2f6bff]">
            <Sparkles className="size-3" />
          </span>
          <div className="min-w-0 flex-1 space-y-2.5 text-[13px] leading-relaxed text-foreground/85">
            <p>Te propongo estos tres, por importe y fecha de cierre:</p>
            <ol className="space-y-1.5">
              {[
                ["Hoteles Costa Brava", "propuesta enviada, 31.000 €, cierre el 15 dic"],
                ["Logística Ebro", "en negociación, sin actividad desde hace 9 días"],
                ["Clínica Dental Sur", "tarea vencida: enviar referencias"],
              ].map(([name, detail], i) => (
                <li key={name} className="flex gap-2 rounded-lg border border-border bg-card px-3 py-2">
                  <span className="text-[12px] font-medium tabular-nums text-muted-foreground">{i + 1}</span>
                  <span>
                    <span className="font-medium text-foreground">{name}</span>
                    <span className="text-muted-foreground"> · {detail}</span>
                  </span>
                </li>
              ))}
            </ol>
            <p className="text-muted-foreground">¿Quieres que prepare un borrador de email para Logística Ebro?</p>
          </div>
        </div>
      </div>

      <div className="border-t border-border p-3">
        <div className="flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 shadow-xs">
          <span className="flex-1 truncate text-[13px] text-muted-foreground">Pregunta cualquier cosa sobre tus datos…</span>
          <span className="flex size-6 items-center justify-center rounded-md bg-[#2f6bff] text-white">
            <ArrowUp className="size-3.5" />
          </span>
        </div>
      </div>
    </WindowFrame>
  );
}

/* ------------------------------------------------------------- Invoicing */

const LINES = [
  { d: "Diseño de identidad corporativa", q: "1", p: "4.200,00", t: "4.200,00" },
  { d: "Desarrollo web (sprint 1 y 2)", q: "2", p: "3.600,00", t: "7.200,00" },
  { d: "Mantenimiento mensual", q: "3", p: "180,00", t: "540,00" },
];

export function InvoiceMock() {
  return (
    <div className="relative">
      <WindowFrame className="bg-card">
        <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-4">
          <div>
            <p className="text-[11px] font-medium text-muted-foreground">Factura</p>
            <p className="mt-0.5 text-[17px] font-semibold tracking-[-0.01em] text-foreground">F-2026/0142</p>
            <p className="mt-1 text-[11.5px] text-muted-foreground">Emitida el 1 dic 2026 · Vence el 31 dic 2026</p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
            <Check className="size-3" /> Emitida
          </span>
        </div>

        <div className="grid grid-cols-2 gap-4 border-b border-border px-5 py-3.5 text-[11.5px]">
          <div>
            <p className="text-muted-foreground">Cliente</p>
            <p className="mt-0.5 font-medium text-foreground">Kora Arquitectos S.L.</p>
            <p className="text-muted-foreground">B12345678 · Valencia</p>
          </div>
          <div>
            <p className="text-muted-foreground">Oportunidad</p>
            <p className="mt-0.5 flex items-center gap-1 font-medium text-foreground">
              <Link2 className="size-3 text-muted-foreground" /> Web corporativa 2027
            </p>
          </div>
        </div>

        <table className="w-full text-[11.5px]">
          <thead>
            <tr className="border-b border-border text-left text-muted-foreground">
              <th className="px-5 py-2 font-medium">Concepto</th>
              <th className="hidden px-2 py-2 text-right font-medium sm:table-cell">Cant.</th>
              <th className="hidden px-2 py-2 text-right font-medium sm:table-cell">Precio</th>
              <th className="px-5 py-2 text-right font-medium">Importe</th>
            </tr>
          </thead>
          <tbody>
            {LINES.map((l) => (
              <tr key={l.d} className="border-b border-border/70">
                <td className="px-5 py-2 text-foreground">{l.d}</td>
                <td className="hidden px-2 py-2 text-right tabular-nums text-muted-foreground sm:table-cell">{l.q}</td>
                <td className="hidden px-2 py-2 text-right tabular-nums text-muted-foreground sm:table-cell">{l.p}</td>
                <td className="px-5 py-2 text-right tabular-nums text-foreground">{l.t}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="flex justify-end px-5 py-3.5">
          <dl className="w-full max-w-[220px] space-y-1 text-[11.5px]">
            {[
              ["Base imponible", "11.940,00 €"],
              ["IVA 21 %", "2.507,40 €"],
              ["IRPF −15 %", "−1.791,00 €"],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4">
                <dt className="text-muted-foreground">{k}</dt>
                <dd className="tabular-nums text-foreground">{v}</dd>
              </div>
            ))}
            <div className="flex justify-between gap-4 border-t border-border pt-1.5 text-[13px] font-semibold">
              <dt className="text-foreground">Total</dt>
              <dd className="tabular-nums text-foreground">12.656,40 €</dd>
            </div>
          </dl>
        </div>

        <div className="flex items-center gap-2 border-t border-border bg-muted/40 px-5 py-2.5 font-mono text-[10.5px] text-muted-foreground">
          <ShieldCheck className="size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span className="truncate">Huella SHA‑256 · 9f3a…c41e ← anterior 52b7…0d9a</span>
        </div>
      </WindowFrame>
    </div>
  );
}

/* --------------------------------------------------------------- E-sign */

const SIGN_STEPS = [
  { icon: FileText, label: "Presupuesto P-2026/0087 enviado a firmar", meta: "Hoy, 9:12", done: true },
  { icon: Mail, label: "Email abierto por el firmante", meta: "Hoy, 9:40", done: true },
  { icon: PenLine, label: "Firmado por Marta Ruiz (Hoteles Costa Brava)", meta: "Hoy, 10:05", done: true },
  { icon: BadgeCheck, label: "PDF firmado e informe de evidencias guardados", meta: "Hoy, 10:05", done: true },
];

export function SignatureMock() {
  return (
    <WindowFrame className="bg-card">
      <div className="flex items-center gap-3 border-b border-border px-5 py-4">
        <span className="flex size-9 items-center justify-center rounded-lg border border-border bg-background text-foreground shadow-xs">
          <FileSignature className="size-4" />
        </span>
        <div className="min-w-0">
          <p className="truncate text-[13.5px] font-semibold text-foreground">Propuesta reforma de recepción</p>
          <p className="text-[11.5px] text-muted-foreground">Presupuesto P-2026/0087 · 31.000,00 €</p>
        </div>
        <span className="ml-auto hidden shrink-0 items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-700 sm:inline-flex dark:text-emerald-400">
          <Check className="size-3" /> Firmado
        </span>
      </div>

      <ol className="relative px-5 py-4">
        {SIGN_STEPS.map(({ icon: Icon, label, meta }, i) => (
          <li key={label} className="relative flex gap-3 pb-4 last:pb-0">
            {i < SIGN_STEPS.length - 1 && <span className="absolute top-7 bottom-0 left-[13px] w-px bg-border" />}
            <span className="relative flex size-7 shrink-0 items-center justify-center rounded-full border border-border bg-background text-foreground/70">
              <Icon className="size-3.5" />
            </span>
            <div className="min-w-0 pt-1">
              <p className="text-[12.5px] text-foreground">{label}</p>
              <p className="text-[11px] text-muted-foreground">{meta}</p>
            </div>
          </li>
        ))}
      </ol>

      <div className="grid grid-cols-1 gap-2 border-t border-border bg-muted/40 px-5 py-3 text-[11.5px] sm:grid-cols-2">
        <span className="flex items-center gap-1.5 text-muted-foreground">
          <Clock className="size-3.5 text-[#2f6bff]" /> Sello de tiempo cualificado
        </span>
        <span className="flex items-center gap-1.5 text-muted-foreground">
          <Check className="size-3.5 text-[#2f6bff]" /> Presupuesto marcado como aceptado
        </span>
      </div>
    </WindowFrame>
  );
}

/* ---------------------------------------------------------- Bento minis */

/** Mini record timeline (company/person record). */
export function TimelineMini() {
  const items = [
    { icon: Mail, tone: "text-sky-600 dark:text-sky-400", title: "Email enviado: Propuesta revisada", who: "MR", t: "hace 2 h" },
    { icon: StickyNote, tone: "text-amber-600 dark:text-amber-400", title: "Nota: quieren arrancar en enero", who: "AP", t: "ayer" },
    { icon: Phone, tone: "text-emerald-600 dark:text-emerald-400", title: "Tarea completada: llamada de seguimiento", who: "JL", t: "lun" },
    { icon: CalendarClock, tone: "text-violet-600 dark:text-violet-400", title: "Etapa: Cualificada → Propuesta enviada", who: "MR", t: "28 nov" },
  ];
  return (
    <div className="rounded-xl border border-border bg-card p-3 shadow-xs">
      <div className="flex items-center gap-2 border-b border-border px-1 pb-2.5">
        <span className="flex size-6 items-center justify-center rounded-md bg-sky-600 text-[10px] font-bold text-white">H</span>
        <span className="text-[12.5px] font-semibold text-foreground">Hoteles Costa Brava</span>
        <span className="ml-auto rounded bg-muted px-1.5 py-px text-[10.5px] text-muted-foreground">Actividad</span>
      </div>
      <ul className="mt-2 space-y-0.5">
        {items.map(({ icon: Icon, tone, title, who, t }) => (
          <li key={title} className="flex items-center gap-2.5 rounded-md px-1 py-1.5">
            <Icon className={cn("size-3.5 shrink-0", tone)} />
            <span className="min-w-0 flex-1 truncate text-[12px] text-foreground/85">{title}</span>
            <Avatar initials={who} tone="bg-zinc-400 dark:bg-zinc-600" className="size-[18px] ring-0" />
            <span className="w-11 shrink-0 text-right text-[10.5px] text-muted-foreground">{t}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Mini forecast: closing value per month. */
export function ForecastMini() {
  const months = [
    { m: "dic", v: 93, label: "48.250 €" },
    { m: "ene", v: 60, label: "31.400 €" },
    { m: "feb", v: 52, label: "26.800 €" },
    { m: "mar", v: 24, label: "12.500 €" },
  ];
  return (
    <div className="rounded-xl border border-border bg-card p-3 shadow-xs">
      <div className="flex items-center gap-2 px-1 pb-3">
        <span className="text-[12.5px] font-semibold text-foreground">Previsión de cierre</span>
        <div className="ml-auto flex items-center gap-0.5 rounded-md bg-muted p-0.5 text-[10.5px] font-medium">
          <span className="px-1.5 text-muted-foreground">Tablero</span>
          <span className="px-1.5 text-muted-foreground">Tabla</span>
          <span className="rounded-[4px] bg-background px-1.5 text-foreground shadow-xs">Previsión</span>
        </div>
      </div>
      <div className="grid grid-cols-4 items-end gap-2.5 px-1">
        {months.map(({ m, v, label }, i) => (
          <div key={m} className="flex flex-col items-center gap-1.5">
            <span className="text-[10px] tabular-nums text-muted-foreground">{label}</span>
            <div className="flex h-[84px] w-full items-end">
              <div
                className={cn("w-full rounded-t-[5px]", i === 0 ? "bg-[#2f6bff]" : "bg-[#2f6bff]/25 dark:bg-[#2f6bff]/35")}
                style={{ height: `${v}%` }}
              />
            </div>
            <span className="text-[11px] font-medium text-foreground/80">{m}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
