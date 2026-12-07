import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import {
  Blocks,
  BrainCircuit,
  CalendarCheck,
  CheckCircle2,
  Eye,
  KeyRound,
  ListTodo,
  Lock,
  MessageSquare,
  PenLine,
  Receipt,
  Search,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  Wand2,
} from "lucide-react";
import { ChatGptLogo } from "@/features/chatgpt/components/chatgpt-logo";
import { CardGrid, CtaBanner, FeatureBlock, HelpGuides, MorePages, PageHero, StepsRow } from "../_components/feature-kit";
import { AiConfirmMock, EmailAiMock } from "../_components/feature-visuals";
import { AiChatMock } from "../_components/visuals";
import { Container, Eyebrow } from "../_components/ui";

const TITLE = "CRM con IA · NotiCRM";
const DESCRIPTION =
  "NotiCRM es el CRM con IA que responde con tus datos y actúa por ti: resúmenes, búsquedas, tareas, emails, presupuestos y facturas, con Claude, ChatGPT o Gemini.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: "/crm-con-ia" },
  openGraph: { type: "website", url: "/crm-con-ia", title: TITLE, description: DESCRIPTION, images: ["/opengraph-image"] },
};

const ACCENT = "#6366f1";

const PROMPTS = [
  { icon: CalendarCheck, q: "¿Qué tareas tengo para hoy?", a: "Tus tareas pendientes y atrasadas, con su cliente." },
  { icon: TrendingUp, q: "Resume el estado del pipeline", a: "Valor abierto, ponderado y las oportunidades clave." },
  { icon: Target, q: "¿Qué oportunidades cierran este mes?", a: "Las ventas con cierre previsto y su probabilidad." },
  { icon: Search, q: "¿Con qué clientes debería hablar esta semana?", a: "Quién lleva tiempo sin contacto o tiene algo pendiente." },
  { icon: ListTodo, q: "Crea una tarea para llamar a Kora el jueves", a: "La crea, con fecha y vinculada a la empresa." },
  { icon: Receipt, q: "Prepara un presupuesto para Logística Ebro", a: "Deja el borrador listo para que lo revises." },
];

const SAFETY = [
  { icon: KeyRound, title: "Tu proveedor, tu clave", text: "Conecta tu clave de Anthropic, OpenAI o Google. El consumo lo factura el proveedor, sin recargos de NotiCRM." },
  { icon: Eye, title: "Respeta los permisos", text: "El asistente solo ve y cambia lo que el usuario que pregunta puede ver y cambiar." },
  { icon: Lock, title: "Tú confirmas lo importante", text: "Borrar registros, emitir facturas o enviar emails siempre espera a tu confirmación." },
  { icon: ShieldCheck, title: "Datos en la UE", text: "Tu CRM sigue alojado en la Unión Europea; la IA solo recibe lo necesario para responder." },
];

const PROVIDERS = [
  { name: "Claude", by: "Anthropic", mark: <span className="flex size-10 items-center justify-center rounded-[11px] bg-[#d97757] text-[15px] font-bold text-white">C</span> },
  { name: "ChatGPT", by: "OpenAI", mark: <ChatGptLogo className="size-10 rounded-[11px]" /> },
  { name: "Gemini", by: "Google", mark: <span className="flex size-10 items-center justify-center rounded-[11px] bg-[#4f7cf7] text-[15px] font-bold text-white">G</span> },
];

const SKILLS = ["Resumen del día", "Brief de oportunidad", "Preparar reunión", "Email de seguimiento", "Cierre del día", "Previsión y resumen semanal"];

function Prompts() {
  return (
    <section aria-labelledby="prompts-title" className="py-16 sm:py-24">
      <Container>
        <div className="mx-auto max-w-[640px] text-center">
          <Eyebrow icon={<MessageSquare aria-hidden />}>Pregunta lo que quieras</Eyebrow>
          <h2 id="prompts-title" className="mt-3 text-[26px] leading-[1.15] font-semibold tracking-[-0.03em] text-balance text-foreground sm:text-[34px]">
            Habla con tu CRM en lenguaje natural.
          </h2>
          <p className="mt-4 text-[15.5px] leading-relaxed text-muted-foreground">
            Sin filtros, sin informes que configurar: pregunta como se lo preguntarías a un compañero que se sabe todos tus clientes.
          </p>
        </div>
        <ul className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {PROMPTS.map(({ icon: Icon, q, a }) => (
            <li
              key={q}
              className="group relative overflow-hidden rounded-2xl border border-border bg-card p-5 shadow-xs transition-all hover:-translate-y-0.5 hover:border-[#6366f1]/30 hover:shadow-[0_16px_32px_-18px_rgb(99_102_241/0.45)]"
            >
              <div aria-hidden className="absolute -top-16 -right-16 size-40 rounded-full bg-[#6366f1]/0 blur-2xl transition-colors group-hover:bg-[#6366f1]/15" />
              <span className="relative flex size-9 items-center justify-center rounded-[10px] bg-[#6366f1]/10 text-[#6366f1]">
                <Icon className="size-[18px]" aria-hidden />
              </span>
              <p className="relative mt-4 text-[15px] font-semibold text-foreground">«{q}»</p>
              <p className="relative mt-1 text-[13.5px] leading-relaxed text-muted-foreground">{a}</p>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}

function Providers() {
  return (
    <section aria-labelledby="providers-title" className="relative overflow-hidden bg-[#0f0e24] py-16 text-white sm:py-24">
      <div aria-hidden className="pointer-events-none absolute inset-0 opacity-40 [background-image:radial-gradient(rgb(255_255_255/0.12)_1px,transparent_1px)] [background-size:18px_18px] [mask-image:radial-gradient(ellipse_60%_70%_at_50%_0%,black,transparent)]" />
      <div aria-hidden className="pointer-events-none absolute -top-40 left-1/2 h-[420px] w-[800px] -translate-x-1/2 rounded-full bg-[#6366f1]/35 blur-3xl" />
      <Container className="relative">
        <div className="mx-auto max-w-[640px] text-center">
          <p className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#a5b4fc]">
            <BrainCircuit className="size-3.5" aria-hidden /> El modelo que prefieras
          </p>
          <h2 id="providers-title" className="mt-3 text-[26px] leading-[1.15] font-semibold tracking-[-0.03em] text-balance sm:text-[34px]">
            Claude, ChatGPT o Gemini. Tú eliges.
          </h2>
          <p className="mt-4 text-[15.5px] leading-relaxed text-white/70">
            Cambia de proveedor cuando quieras desde los ajustes. NotiCRM no añade ningún coste a tu consumo de IA.
          </p>
        </div>
        <ul className="mx-auto mt-10 grid max-w-[760px] gap-3 sm:grid-cols-3">
          {PROVIDERS.map((p) => (
            <li key={p.name} className="flex items-center gap-3.5 rounded-2xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur">
              {p.mark}
              <div>
                <p className="text-[15px] font-semibold">{p.name}</p>
                <p className="text-[12.5px] text-white/60">{p.by}</p>
              </div>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}

function Apps() {
  return (
    <section aria-labelledby="apps-title" className="py-16 sm:py-24">
      <Container className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
        <div>
          <Eyebrow icon={<Blocks aria-hidden />}>Apps para ChatGPT, Claude y Gemini</Eyebrow>
          <h2 id="apps-title" className="mt-3 text-[26px] leading-[1.15] font-semibold tracking-[-0.03em] text-balance text-foreground sm:text-[34px]">
            Y si ya vives en ChatGPT, lleva tu CRM contigo.
          </h2>
          <p className="mt-4 text-[15.5px] leading-relaxed text-muted-foreground">
            Instala la app de NotiCRM desde el Marketplace y consulta o actualiza tus ventas desde ChatGPT, Claude o Gemini, con tus mismos permisos y
            confirmación antes de cualquier cambio delicado.
          </p>
          <Link
            href="/ayuda/integraciones/conectar-chatgpt"
            className="mt-6 inline-flex items-center gap-1.5 text-[14px] font-medium text-[#1f5af0] dark:text-[#8eb0ff]"
          >
            Cómo conectar ChatGPT →
          </Link>
        </div>
        <div aria-hidden className="rounded-2xl border border-border bg-[#f7f8fa] p-6 sm:p-8 dark:bg-muted/20">
          <p className="text-[12.5px] font-semibold text-muted-foreground">Habilidades incluidas</p>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2">
            {SKILLS.map((s) => (
              <li key={s} className="flex items-center gap-2.5 rounded-xl border border-border bg-card px-3.5 py-3 text-[13.5px] font-medium text-foreground shadow-xs">
                <CheckCircle2 className="size-4 shrink-0 text-[#6366f1]" />
                {s}
              </li>
            ))}
          </ul>
        </div>
      </Container>
    </section>
  );
}

export default function AiCrmPage() {
  return (
    <>
      <PageHero
        eyebrow="CRM con IA"
        icon={<Sparkles aria-hidden />}
        accent={ACCENT}
        title={
          <>
            El CRM con IA que <span className="bg-gradient-to-r from-[#6366f1] to-[#2f6bff] bg-clip-text text-transparent">trabaja contigo.</span>
          </>
        }
        description="Pregunta por tus ventas, pide resúmenes y deja que el asistente cree tareas, redacte emails o prepare presupuestos. Con tus datos, tus permisos y el modelo que elijas."
        secondary={{ href: "/ayuda/asistente-ia/configurar-ia", label: "Cómo se configura" }}
        aside={<AiChatMock />}
      />

      <Prompts />

      <FeatureBlock
        eyebrow="No solo responde, actúa"
        icon={<Wand2 aria-hidden />}
        title="Pídeselo y lo hace. Lo delicado, tú lo confirmas."
        description="El asistente crea y actualiza empresas, personas, oportunidades, tareas y notas, prepara presupuestos y facturas, convierte presupuestos y registra cobros. Antes de borrar, emitir o enviar algo, te pide confirmación."
        points={[
          "Crea registros, tareas y notas hablando",
          "Prepara presupuestos y facturas en borrador",
          "Registra cobros y cambia el estado de los presupuestos",
          "Nunca borra, emite ni envía sin tu «Confirmar»",
        ]}
        visual={<AiConfirmMock />}
        className="border-t border-border bg-[#f7f8fa] dark:bg-muted/20"
      />

      <FeatureBlock
        reverse
        eyebrow="Emails con IA"
        icon={<PenLine aria-hidden />}
        title="El primer borrador, escrito en segundos."
        description="Dale una instrucción corta y la IA redacta el email con el contexto del cliente. Si ya has escrito algo, lo reescribe mejor. Tú revisas y envías."
        points={["«Redactar con IA» en cualquier email nuevo", "«Responder con IA» desde la bandeja de Correos", "El email queda en el historial del cliente"]}
        visual={<EmailAiMock />}
      />

      <Providers />

      <StepsRow
        eyebrow="Listo en dos minutos"
        icon={<Sparkles aria-hidden />}
        title="Activa la IA en tu espacio de trabajo."
        accent={ACCENT}
        steps={[
          { icon: KeyRound, title: "Consigue una clave", text: "Créala en la consola de Anthropic, OpenAI o Google." },
          { icon: ShieldCheck, title: "Pégala en Ajustes", text: "En «Inteligencia artificial», elige el proveedor y verifica la clave." },
          { icon: MessageSquare, title: "Empieza a preguntar", text: "Todo tu equipo tiene el asistente en Inicio y en los emails." },
        ]}
      />

      <Apps />

      <CardGrid
        eyebrow="Seguridad y control"
        icon={<Lock aria-hidden />}
        title="Potente, pero siempre bajo tu control."
        items={SAFETY}
        columns={4}
      />

      <HelpGuides
        guides={[
          { href: "/ayuda/asistente-ia/configurar-ia", title: "Configurar el asistente de IA" },
          { href: "/ayuda/asistente-ia/usar-asistente", title: "Hablar con el asistente en Inicio" },
          { href: "/ayuda/asistente-ia/que-puede-hacer", title: "Qué puede hacer la IA" },
          { href: "/ayuda/correos/redactar-con-ia", title: "Redactar emails con IA" },
          { href: "/ayuda/integraciones/conectar-chatgpt", title: "Conectar NotiCRM con ChatGPT" },
          { href: "/ayuda/integraciones/conectar-claude-gemini", title: "Conectar con Claude o Gemini" },
        ]}
      />
      <MorePages current="/crm-con-ia" />
      <CtaBanner title="Tu CRM, ahora con IA." text="Conecta tu proveedor favorito y empieza a preguntar a tus datos hoy mismo. 14 días gratis, sin tarjeta." />
    </>
  );
}
