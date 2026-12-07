import React from "react";
import {
  BadgeCheck,
  CalendarClock,
  Check,
  Eye,
  FileSignature,
  Lock,
  Mail,
  MessageSquareText,
  Receipt,
  Send,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from "lucide-react";
import { GoogleLogo, MetaLogo, MicrosoftLogo, SlackLogo, WordPressLogo } from "@/components/brand-logos";
import { ChatGptLogo } from "@/features/chatgpt/components/chatgpt-logo";
import { cn } from "@/lib/utils";
import { Avatar, WindowFrame } from "./ui";

/* Decorative product snippets for the product pages. Fictional data, aria-hidden by the caller. */

function Card({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("rounded-xl border border-border bg-card p-3 shadow-xs", className)}>{children}</div>;
}

/* ----------------------------------------------------------------- tasks */

export function TasksMock() {
  const groups = [
    {
      name: "Hoy y atrasadas",
      tone: "text-rose-600 dark:text-rose-400",
      tasks: [
        { t: "Llamar a Laura para revisar la propuesta", rec: "Hoteles Costa Brava", who: ["MR", "bg-sky-500"], due: "Hoy", done: false },
        { t: "Enviar planos actualizados", rec: "Kora Arquitectos", who: ["AP", "bg-amber-500"], due: "Ayer", done: false },
      ],
    },
    {
      name: "Esta semana",
      tone: "text-foreground/70",
      tasks: [
        { t: "Demo con el equipo de compras", rec: "Logística Ebro", who: ["JL", "bg-emerald-500"], due: "Jue", done: false },
        { t: "Confirmar fecha de arranque", rec: "Estudio Lumen", who: ["MR", "bg-sky-500"], due: "Vie", done: true },
      ],
    },
  ];
  return (
    <WindowFrame>
      <div className="flex items-center gap-2 border-b border-border px-4 py-3">
        <span className="text-[13px] font-semibold text-foreground">Tareas</span>
        <span className="rounded bg-muted px-1.5 text-[10.5px] font-medium text-muted-foreground tabular-nums">4</span>
        <span className="ml-auto rounded-md bg-foreground px-2 py-1 text-[11px] font-medium text-background">+ Nueva tarea</span>
      </div>
      <div className="space-y-3 bg-muted/30 p-3 sm:p-4">
        {groups.map((g) => (
          <div key={g.name}>
            <p className={cn("px-1 pb-1.5 text-[11px] font-semibold", g.tone)}>{g.name}</p>
            <ul className="space-y-1.5">
              {g.tasks.map((task) => (
                <li key={task.t} className="flex items-center gap-2.5 rounded-lg border border-border bg-card px-3 py-2">
                  <span
                    className={cn(
                      "flex size-4 shrink-0 items-center justify-center rounded-full border",
                      task.done ? "border-emerald-500 bg-emerald-500 text-white" : "border-foreground/25"
                    )}
                  >
                    {task.done && <Check className="size-2.5" strokeWidth={3} />}
                  </span>
                  <span className={cn("min-w-0 flex-1 truncate text-[12px]", task.done ? "text-muted-foreground line-through" : "text-foreground")}>
                    {task.t}
                  </span>
                  <span className="hidden rounded bg-muted px-1.5 py-px text-[10.5px] text-muted-foreground sm:inline">{task.rec}</span>
                  <span className="flex items-center gap-1 text-[10.5px] text-muted-foreground">
                    <CalendarClock className="size-3" />
                    {task.due}
                  </span>
                  <Avatar initials={task.who[0]} tone={task.who[1]} className="size-[18px] ring-0" />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </WindowFrame>
  );
}

/* ----------------------------------------------------------------- email */

export function EmailAiMock() {
  return (
    <WindowFrame>
      <div className="flex items-center gap-2 border-b border-border px-4 py-3">
        <Mail className="size-4 text-muted-foreground" />
        <span className="text-[13px] font-semibold text-foreground">Nuevo email</span>
        <span className="ml-auto rounded-md bg-muted p-0.5 text-[10.5px] font-medium">
          <span className="rounded-[4px] bg-background px-1.5 py-px text-foreground shadow-xs">Enviado</span>
          <span className="px-1.5 text-muted-foreground">Recibido</span>
        </span>
      </div>
      <div className="space-y-2.5 p-4 text-[12px]">
        <div className="flex gap-2 border-b border-border pb-2">
          <span className="w-12 text-muted-foreground">Para</span>
          <span className="text-foreground">laura@hotelescostabrava.es</span>
        </div>
        <div className="flex gap-2 border-b border-border pb-2">
          <span className="w-12 text-muted-foreground">Asunto</span>
          <span className="font-medium text-foreground">Propuesta revisada para la reforma</span>
        </div>
        <div className="flex items-center gap-2 rounded-lg border border-[#6366f1]/25 bg-[#6366f1]/[0.05] px-2.5 py-2">
          <Sparkles className="size-3.5 shrink-0 text-[#6366f1]" />
          <span className="min-w-0 flex-1 truncate text-foreground/80">Agradece la reunión y propón firmar antes del 15</span>
          <span className="rounded-md bg-[#6366f1] px-2 py-0.5 text-[10.5px] font-medium text-white">Redactar con IA</span>
        </div>
        <div className="space-y-1.5 leading-relaxed text-foreground/85">
          <p>Hola Laura:</p>
          <p>Gracias por la reunión de ayer. Te adjunto la propuesta revisada con el nuevo calendario de obra.</p>
          <p className="text-foreground/55">Si te encaja, podemos dejarla firmada antes del día 15 para arrancar en enero…</p>
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <span className="rounded-md border border-border px-2.5 py-1 text-[11px] font-medium text-foreground">Registrar</span>
          <span className="flex items-center gap-1 rounded-md bg-[#2f6bff] px-2.5 py-1 text-[11px] font-medium text-white">
            <Send className="size-3" /> Enviar
          </span>
        </div>
      </div>
    </WindowFrame>
  );
}

/* --------------------------------------------------------------- reports */

export function ReportsMock() {
  const kpis = [
    { l: "Pipeline abierto", v: "131.250 €" },
    { l: "Ingresos ganados", v: "52.180 €", tone: "text-emerald-700 dark:text-emerald-400" },
    { l: "Tasa de éxito", v: "38 %" },
  ];
  const months = [28, 42, 35, 56, 48, 64, 58, 72, 66, 81, 77, 92];
  return (
    <WindowFrame>
      <div className="flex items-center gap-2 border-b border-border px-4 py-3">
        <span className="text-[13px] font-semibold text-foreground">Informes</span>
        <span className="ml-auto flex rounded-md bg-muted p-0.5 text-[10.5px] font-medium">
          <span className="px-1.5 text-muted-foreground">Mes</span>
          <span className="px-1.5 text-muted-foreground">Trimestre</span>
          <span className="rounded-[4px] bg-background px-1.5 text-foreground shadow-xs">Año</span>
        </span>
      </div>
      <div className="space-y-3 bg-muted/30 p-3 sm:p-4">
        <div className="grid grid-cols-3 gap-2">
          {kpis.map((k) => (
            <Card key={k.l} className="p-2.5">
              <p className="truncate text-[10.5px] text-muted-foreground">{k.l}</p>
              <p className={cn("mt-0.5 text-[14px] font-semibold tabular-nums text-foreground", k.tone)}>{k.v}</p>
            </Card>
          ))}
        </div>
        <Card>
          <p className="px-1 text-[11.5px] font-semibold text-foreground">Ingresos ganados por mes</p>
          <div className="mt-3 flex h-[96px] items-end gap-1.5 px-1">
            {months.map((v, i) => (
              <div
                key={i}
                className={cn("flex-1 rounded-t-[4px]", i === months.length - 1 ? "bg-emerald-500" : "bg-emerald-500/30")}
                style={{ height: `${v}%` }}
              />
            ))}
          </div>
        </Card>
      </div>
    </WindowFrame>
  );
}

/* ----------------------------------------------------------- permissions */

export function PermissionsMock() {
  const toggles = [
    { l: "Crear registros", on: true },
    { l: "Editar registros", on: true },
    { l: "Borrar registros", on: false },
    { l: "Exportar a CSV", on: false },
  ];
  return (
    <WindowFrame>
      <div className="flex items-center gap-2 border-b border-border px-4 py-3">
        <Avatar initials="JL" tone="bg-emerald-500" className="size-6 text-[9px] ring-0" />
        <span className="text-[13px] font-semibold text-foreground">Javier López</span>
        <span className="ml-auto rounded-md border border-border px-2 py-0.5 text-[11px] font-medium text-foreground">Miembro</span>
      </div>
      <div className="space-y-3 p-4 text-[12px]">
        <div>
          <p className="text-[11px] font-semibold text-muted-foreground">Visibilidad</p>
          <div className="mt-1.5 grid grid-cols-2 gap-1.5">
            <span className="rounded-md border border-border px-2 py-1.5 text-muted-foreground">Todos los registros</span>
            <span className="rounded-md border border-[#2f6bff]/50 bg-[#2f6bff]/[0.06] px-2 py-1.5 font-medium text-foreground">Solo los suyos</span>
          </div>
        </div>
        <div>
          <p className="text-[11px] font-semibold text-muted-foreground">Acciones</p>
          <ul className="mt-1.5 divide-y divide-border rounded-md border border-border">
            {toggles.map((t) => (
              <li key={t.l} className="flex items-center justify-between px-2.5 py-1.5">
                <span className="text-foreground/85">{t.l}</span>
                <span className={cn("flex h-4 w-7 items-center rounded-full p-0.5", t.on ? "justify-end bg-[#2f6bff]" : "bg-foreground/15")}>
                  <span className="size-3 rounded-full bg-white shadow-xs" />
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </WindowFrame>
  );
}

/* ----------------------------------------------------------- integrations */

function LetterMark({ letter, color }: { letter: string; color: string }) {
  return (
    <span className="flex size-10 items-center justify-center rounded-[11px] text-[15px] font-bold text-white" style={{ background: color }}>
      {letter}
    </span>
  );
}

export function IntegrationsMock() {
  const apps: { name: string; mark: React.ReactNode; soon?: boolean }[] = [
    { name: "ChatGPT", mark: <ChatGptLogo className="size-10 rounded-[11px]" /> },
    { name: "Claude", mark: <LetterMark letter="C" color="#d97757" /> },
    { name: "Gemini", mark: <LetterMark letter="G" color="#4f7cf7" /> },
    { name: "WordPress", mark: <WordPressLogo className="size-8" /> },
    { name: "Google", mark: <GoogleLogo className="size-7" />, soon: true },
    { name: "Microsoft 365", mark: <MicrosoftLogo className="size-7" />, soon: true },
    { name: "Slack", mark: <SlackLogo className="size-7" />, soon: true },
    { name: "Meta", mark: <MetaLogo className="size-8" />, soon: true },
  ];
  return (
    <div className="relative">
      <div aria-hidden className="pointer-events-none absolute inset-6 rounded-full bg-[#db2777]/10 blur-3xl" />
      <ul className="relative grid grid-cols-4 gap-3">
        {apps.map((a) => (
          <li
            key={a.name}
            className={cn(
              "flex flex-col items-center gap-2 rounded-2xl border border-border bg-card px-2 py-4 shadow-xs",
              a.soon && "opacity-55"
            )}
          >
            <span className="flex size-10 items-center justify-center">{a.mark}</span>
            <span className="text-center text-[11px] leading-tight font-medium text-foreground">{a.name}</span>
            <span
              className={cn(
                "rounded-full px-1.5 py-px text-[9.5px] font-medium",
                a.soon ? "bg-muted text-muted-foreground" : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
              )}
            >
              {a.soon ? "Próximamente" : "Disponible"}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* --------------------------------------------------------- AI confirmation */

export function AiConfirmMock() {
  return (
    <WindowFrame>
      <div className="flex items-center gap-2 border-b border-border px-4 py-3">
        <span className="flex size-6 items-center justify-center rounded-md bg-[#6366f1] text-white">
          <Sparkles className="size-3.5" />
        </span>
        <span className="text-[13px] font-semibold text-foreground">Asistente</span>
      </div>
      <div className="flex flex-col gap-3 bg-muted/30 p-4 text-[12.5px]">
        <div className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-foreground px-3.5 py-2 text-background">
          Factura a Taller Mecánico Norte el presupuesto aceptado y mándasela.
        </div>
        <div className="max-w-[92%] rounded-2xl rounded-bl-md border border-border bg-card px-3.5 py-2.5 text-foreground/85">
          He convertido el presupuesto <span className="font-medium text-foreground">P2026-0031</span> en una factura por{" "}
          <span className="font-medium text-foreground">10.502,80 €</span>. Antes de emitirla y enviarla necesito tu confirmación.
        </div>
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/[0.06] p-3">
          <p className="flex items-center gap-1.5 text-[11.5px] font-semibold text-amber-700 dark:text-amber-400">
            <Lock className="size-3.5" /> Pendiente de tu confirmación
          </p>
          <p className="mt-1 text-foreground/85">Emitir factura F2026-0142 y enviarla a facturacion@tallernorte.es</p>
          <div className="mt-2.5 flex gap-2">
            <span className="rounded-md bg-foreground px-2.5 py-1 text-[11px] font-medium text-background">Emitir</span>
            <span className="rounded-md border border-border bg-card px-2.5 py-1 text-[11px] font-medium text-foreground">Cancelar</span>
          </div>
        </div>
      </div>
    </WindowFrame>
  );
}

/* ---------------------------------------------------------- billing KPIs */

export function BillingKpisMock() {
  const kpis = [
    { l: "Facturado 2026", v: "184.320 €" },
    { l: "Pendiente de cobro", v: "23.410 €" },
    { l: "Vencido", v: "3.150 €", tone: "text-rose-600 dark:text-rose-400" },
    { l: "Presupuestos abiertos", v: "6" },
  ];
  const rows = [
    { n: "F2026-0142", c: "Taller Mecánico Norte", a: "10.502,80 €", s: "Cobrada", tone: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400" },
    { n: "F2026-0141", c: "Clínica Dental Sur", a: "17.545,00 €", s: "Emitida", tone: "bg-[#2f6bff]/10 text-[#1f5af0] dark:text-[#8eb0ff]" },
    { n: "F2026-0139", c: "Ópticas Miramar", a: "3.150,00 €", s: "Vencida", tone: "bg-rose-500/10 text-rose-600 dark:text-rose-400" },
    { n: "R2026-0004", c: "Frutas Huerta Viva", a: "−420,00 €", s: "Rectificativa", tone: "bg-muted text-muted-foreground" },
  ];
  return (
    <WindowFrame>
      <div className="flex items-center gap-2 border-b border-border px-4 py-3">
        <Receipt className="size-4 text-muted-foreground" />
        <span className="text-[13px] font-semibold text-foreground">Facturación</span>
        <span className="ml-3 flex rounded-md bg-muted p-0.5 text-[10.5px] font-medium">
          <span className="rounded-[4px] bg-background px-1.5 text-foreground shadow-xs">Facturas</span>
          <span className="px-1.5 text-muted-foreground">Presupuestos</span>
        </span>
      </div>
      <div className="space-y-3 bg-muted/30 p-3 sm:p-4">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {kpis.map((k) => (
            <Card key={k.l} className="p-2.5">
              <p className="truncate text-[10.5px] text-muted-foreground">{k.l}</p>
              <p className={cn("mt-0.5 text-[13.5px] font-semibold tabular-nums text-foreground", k.tone)}>{k.v}</p>
            </Card>
          ))}
        </div>
        <Card className="p-0">
          <ul className="divide-y divide-border text-[11.5px]">
            {rows.map((r) => (
              <li key={r.n} className="flex items-center gap-3 px-3 py-2">
                <span className="w-[72px] shrink-0 font-medium tabular-nums text-foreground">{r.n}</span>
                <span className="min-w-0 flex-1 truncate text-foreground/80">{r.c}</span>
                <span className="tabular-nums text-foreground">{r.a}</span>
                <span className={cn("w-[78px] shrink-0 rounded-full px-1.5 py-px text-center text-[10px] font-medium", r.tone)}>{r.s}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </WindowFrame>
  );
}

/* ----------------------------------------------------------- quote cover */

export function QuoteCoverMock() {
  return (
    <div className="relative mx-auto max-w-[420px]">
      <div aria-hidden className="absolute top-6 -right-4 bottom-0 left-8 rounded-xl border border-border bg-card shadow-xs" />
      <div className="relative overflow-hidden rounded-xl border border-border bg-card shadow-[0_24px_48px_-16px_rgb(16_24_40/0.22)]">
        <div className="relative h-[210px] overflow-hidden bg-[#0f766e] p-6 text-white">
          <div aria-hidden className="absolute -top-10 -right-10 size-48 rounded-full bg-white/10" />
          <div aria-hidden className="absolute -bottom-16 left-10 size-40 rounded-full bg-white/[0.07]" />
          <p className="relative text-[10.5px] font-medium tracking-[0.14em] text-white/70 uppercase">Presupuesto P2026-0031</p>
          <p className="relative mt-10 text-[22px] leading-tight font-semibold tracking-[-0.02em]">Reforma integral de oficinas</p>
          <p className="relative mt-1.5 text-[12.5px] text-white/75">Preparado para Kora Arquitectos</p>
        </div>
        <div className="space-y-2 p-5 text-[11.5px] leading-relaxed text-muted-foreground">
          <p>Gracias por confiar en nosotros. Este presupuesto recoge el alcance acordado en la visita del 2 de diciembre…</p>
          <div className="flex items-center justify-between border-t border-border pt-2.5 text-[12px]">
            <span>Válido hasta el 31 de diciembre</span>
            <span className="font-semibold tabular-nums text-foreground">24.684,00 €</span>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------- signature tracking */

export function SignTrackMock() {
  const steps = [
    { icon: Send, l: "Enviado a firmar", d: "Laura García · laura@hotelescostabrava.es", t: "10:02" },
    { icon: Eye, l: "Visto", d: "Abierto desde el móvil", t: "10:41" },
    { icon: Smartphone, l: "Código SMS verificado", d: "+34 6•• ••• •12", t: "10:43" },
    { icon: BadgeCheck, l: "Firmado", d: "Sello de tiempo cualificado", t: "10:44", done: true },
  ];
  return (
    <WindowFrame>
      <div className="flex items-center gap-2 border-b border-border px-4 py-3">
        <FileSignature className="size-4 text-[#1f4fe0]" />
        <span className="text-[13px] font-semibold text-foreground">Firma electrónica</span>
        <span className="ml-auto rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10.5px] font-medium text-emerald-700 dark:text-emerald-400">Firmado</span>
      </div>
      <ol className="p-4">
        {steps.map((s, i) => {
          const StepIcon = s.icon;
          const last = i === steps.length - 1;
          return (
            <li key={s.l} className="flex gap-3">
              <div className="flex flex-col items-center">
                <span
                  className={cn(
                    "flex size-7 shrink-0 items-center justify-center rounded-full",
                    s.done ? "bg-emerald-500 text-white" : "bg-[#1f4fe0]/10 text-[#1f4fe0] dark:text-[#8eb0ff]"
                  )}
                >
                  <StepIcon className="size-3.5" />
                </span>
                {!last && <span className="w-px flex-1 bg-border" />}
              </div>
              <div className={cn("min-w-0 flex-1", !last && "pb-4")}>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[12.5px] font-semibold text-foreground">{s.l}</p>
                  <span className="text-[10.5px] tabular-nums text-muted-foreground">{s.t}</span>
                </div>
                <p className="truncate text-[11.5px] text-muted-foreground">{s.d}</p>
              </div>
            </li>
          );
        })}
      </ol>
      <div className="flex flex-wrap gap-2 border-t border-border px-4 py-3">
        <span className="flex items-center gap-1.5 rounded-md border border-border px-2 py-1 text-[11px] font-medium text-foreground">
          <FileSignature className="size-3" /> PDF firmado
        </span>
        <span className="flex items-center gap-1.5 rounded-md border border-border px-2 py-1 text-[11px] font-medium text-foreground">
          <ShieldCheck className="size-3" /> Informe de evidencias
        </span>
        <span className="flex items-center gap-1.5 rounded-md border border-border px-2 py-1 text-[11px] font-medium text-foreground">
          <MessageSquareText className="size-3" /> Historial
        </span>
      </div>
    </WindowFrame>
  );
}
