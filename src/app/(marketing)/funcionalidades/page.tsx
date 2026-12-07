import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BarChart2,
  Blocks,
  Building2,
  CheckSquare,
  Command,
  FileSignature,
  FileSpreadsheet,
  FolderOpen,
  Globe,
  LayoutGrid,
  Mail,
  Moon,
  Receipt,
  Smartphone,
  Sparkles,
  Target,
  Users,
} from "lucide-react";
import { CardGrid, CtaBanner, FeatureBlock, HelpGuides, MorePages, PageHero } from "../_components/feature-kit";
import { EmailAiMock, IntegrationsMock, PermissionsMock, ReportsMock, TasksMock } from "../_components/feature-visuals";
import { AiChatMock, ForecastMini, InvoiceMock, SignatureMock, TimelineMini } from "../_components/visuals";
import { Container } from "../_components/ui";

const TITLE = "Funcionalidades · NotiCRM";
const DESCRIPTION =
  "Pipeline de ventas, empresas y contactos, tareas, correos, asistente de IA, facturación, firma electrónica, informes e integraciones: todo lo que incluye NotiCRM.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: "/funcionalidades" },
  openGraph: { type: "website", url: "/funcionalidades", title: TITLE, description: DESCRIPTION, images: ["/opengraph-image"] },
};

const AREAS = [
  { id: "pipeline", label: "Pipeline", icon: Target, color: "#f26522" },
  { id: "fichas", label: "Empresas y personas", icon: Building2, color: "#10b981" },
  { id: "tareas", label: "Tareas y documentos", icon: CheckSquare, color: "#8b5cf6" },
  { id: "correos", label: "Correos", icon: Mail, color: "#0ea5e9" },
  { id: "ia", label: "IA", icon: Sparkles, color: "#6366f1" },
  { id: "facturacion", label: "Facturación", icon: Receipt, color: "#0f766e" },
  { id: "firma", label: "Firma", icon: FileSignature, color: "#1f4fe0" },
  { id: "informes", label: "Informes", icon: BarChart2, color: "#d97706" },
  { id: "integraciones", label: "Integraciones", icon: Blocks, color: "#db2777" },
  { id: "equipo", label: "Equipo", icon: Users, color: "#475569" },
];

const EXTRAS = [
  { icon: Command, title: "Búsqueda con ⌘K", text: "Encuentra cualquier empresa, persona u oportunidad y salta a ella desde el teclado." },
  { icon: FileSpreadsheet, title: "Importa y exporta CSV", text: "Trae tus datos desde una hoja de cálculo u otro CRM y descárgalos cuando quieras." },
  { icon: FolderOpen, title: "Gestor documental", text: "Planos, contratos y presupuestos guardados en la ficha de cada empresa y oportunidad." },
  { icon: LayoutGrid, title: "Varios espacios de trabajo", text: "Separa empresas o líneas de negocio y cambia entre ellas con un clic." },
  { icon: Moon, title: "Modo claro y oscuro", text: "Elige la apariencia que prefieras o deja que siga la de tu sistema." },
  { icon: Smartphone, title: "Funciona en el móvil", text: "Consulta tu pipeline y tus tareas desde cualquier dispositivo, sin instalar nada." },
  { icon: Globe, title: "Datos en la UE", text: "Tu información se aloja en servidores de la Unión Europea." },
  { icon: Users, title: "Miembros ilimitados", text: "Sin límites de registros ni de usuarios. Cuanto más equipo, mejor precio." },
];

/** Soft coloured stage for small mock cards. */
function Stage({ color, children }: { color: string; children: React.ReactNode }) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-border p-6 sm:p-10" style={{ background: `linear-gradient(135deg, ${color}14, transparent 60%)` }}>
      <div aria-hidden className="absolute -top-20 -right-20 size-64 rounded-full opacity-20 blur-3xl" style={{ background: color }} />
      <div className="relative">{children}</div>
    </div>
  );
}

function Bento() {
  return (
    <section aria-label="Lo esencial de NotiCRM" className="py-16 sm:py-24">
      <Container>
        <div className="grid gap-4 lg:grid-cols-6">
          <Link
            href="#pipeline"
            className="group relative overflow-hidden rounded-2xl border border-border bg-[#f7f8fa] p-6 transition-shadow hover:shadow-[0_20px_40px_-20px_rgb(16_24_40/0.25)] sm:p-8 lg:col-span-4 dark:bg-muted/20"
          >
            <p className="text-[12.5px] font-semibold text-[#f26522]">Pipeline</p>
            <h3 className="mt-1.5 max-w-[420px] text-[20px] leading-snug font-semibold tracking-[-0.02em] text-foreground">
              Tablero, tabla y previsión de cierre, con valor ponderado por fase.
            </h3>
            <div aria-hidden className="mt-6 max-w-[520px] transition-transform duration-500 group-hover:-translate-y-1">
              <ForecastMini />
            </div>
          </Link>

          <Link
            href="/crm-con-ia"
            className="group relative overflow-hidden rounded-2xl bg-[#14123a] p-6 text-white transition-shadow hover:shadow-[0_20px_40px_-20px_rgb(99_102_241/0.6)] sm:p-8 lg:col-span-2"
          >
            <div aria-hidden className="absolute -top-24 -right-16 size-64 rounded-full bg-[#6366f1]/50 blur-3xl" />
            <div className="relative">
              <p className="flex items-center gap-1.5 text-[12.5px] font-semibold text-[#a5b4fc]">
                <Sparkles className="size-3.5" aria-hidden /> CRM con IA
              </p>
              <h3 className="mt-1.5 text-[20px] leading-snug font-semibold tracking-[-0.02em]">Pregunta a tu CRM. Pídele que haga cosas.</h3>
              <div aria-hidden className="mt-6 space-y-2 text-[12.5px]">
                <p className="ml-auto w-fit max-w-[90%] rounded-2xl rounded-br-md bg-white px-3 py-1.5 text-[#14123a]">¿Qué cierra este mes?</p>
                <p className="w-fit max-w-[92%] rounded-2xl rounded-bl-md bg-white/10 px-3 py-1.5 text-white/90">
                  3 oportunidades por 74.500 €. La más grande es Hoteles Costa Brava.
                </p>
              </div>
              <span className="mt-6 inline-flex items-center gap-1 text-[13px] font-medium text-[#c7d2fe]">
                Descubre la IA <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
              </span>
            </div>
          </Link>

          <Link
            href="#fichas"
            className="group overflow-hidden rounded-2xl border border-border bg-card p-6 transition-shadow hover:shadow-[0_20px_40px_-20px_rgb(16_24_40/0.25)] sm:p-8 lg:col-span-2"
          >
            <p className="text-[12.5px] font-semibold text-emerald-600">Fichas 360°</p>
            <h3 className="mt-1.5 text-[18px] leading-snug font-semibold tracking-[-0.02em] text-foreground">Todo lo que ha pasado con cada cliente.</h3>
            <div aria-hidden className="mt-5 transition-transform duration-500 group-hover:-translate-y-1">
              <TimelineMini />
            </div>
          </Link>

          <Link
            href="/facturacion"
            className="group relative overflow-hidden rounded-2xl bg-[#0f766e] p-6 text-white transition-shadow hover:shadow-[0_20px_40px_-20px_rgb(15_118_110/0.6)] sm:p-8 lg:col-span-2"
          >
            <div aria-hidden className="absolute -right-10 -bottom-16 size-56 rounded-full bg-white/10" />
            <p className="relative text-[12.5px] font-semibold text-emerald-200">Facturación</p>
            <h3 className="relative mt-1.5 text-[18px] leading-snug font-semibold tracking-[-0.02em]">Del presupuesto a la factura cobrada.</h3>
            <dl aria-hidden className="relative mt-6 grid grid-cols-2 gap-2 text-[12px]">
              {[
                ["Facturado", "184.320 €"],
                ["Pendiente", "23.410 €"],
              ].map(([l, v]) => (
                <div key={l} className="rounded-xl bg-white/10 p-3">
                  <dt className="text-white/70">{l}</dt>
                  <dd className="mt-0.5 text-[15px] font-semibold tabular-nums">{v}</dd>
                </div>
              ))}
            </dl>
            <span className="relative mt-6 inline-flex items-center gap-1 text-[13px] font-medium text-emerald-100">
              Ver facturación <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
            </span>
          </Link>

          <Link
            href="/firma-electronica"
            className="group overflow-hidden rounded-2xl border border-border bg-card p-6 transition-shadow hover:shadow-[0_20px_40px_-20px_rgb(16_24_40/0.25)] sm:p-8 lg:col-span-2"
          >
            <p className="text-[12.5px] font-semibold text-[#1f4fe0] dark:text-[#8eb0ff]">Firma electrónica</p>
            <h3 className="mt-1.5 text-[18px] leading-snug font-semibold tracking-[-0.02em] text-foreground">Presupuestos firmados en minutos.</h3>
            <div aria-hidden className="mt-6 flex items-center gap-3 rounded-xl border border-border bg-background p-3">
              <span className="flex size-9 items-center justify-center rounded-full bg-emerald-500 text-white">
                <FileSignature className="size-4" />
              </span>
              <div className="min-w-0 text-[12px]">
                <p className="font-semibold text-foreground">Presupuesto P2026-0031 firmado</p>
                <p className="text-muted-foreground">Sello de tiempo cualificado · 10:44</p>
              </div>
            </div>
            <span className="mt-6 inline-flex items-center gap-1 text-[13px] font-medium text-[#1f5af0] dark:text-[#8eb0ff]">
              Ver firma electrónica <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
            </span>
          </Link>
        </div>
      </Container>
    </section>
  );
}

export default function FeaturesPage() {
  return (
    <>
      <PageHero
        eyebrow="Funcionalidades"
        icon={<LayoutGrid aria-hidden />}
        title={
          <>
            Todo tu proceso comercial, <span className="text-muted-foreground">en un solo CRM.</span>
          </>
        }
        description="De la primera llamada a la factura cobrada: oportunidades, clientes, tareas, correos, IA, facturación y firma electrónica, sin saltar entre herramientas."
        secondary={{ href: "/ayuda", label: "Ver las guías" }}
      >
        <nav aria-label="Áreas del producto" className="mx-auto mt-10 flex max-w-[760px] flex-wrap justify-center gap-2">
          {AREAS.map(({ id, label, icon: Icon, color }) => (
            <a
              key={id}
              href={`#${id}`}
              className="group inline-flex items-center gap-2 rounded-full border border-border bg-background/80 py-1.5 pr-3.5 pl-1.5 text-[13px] font-medium text-foreground/85 shadow-xs backdrop-blur transition-all hover:-translate-y-0.5 hover:border-foreground/20 hover:text-foreground"
            >
              <span className="flex size-6 items-center justify-center rounded-full text-white" style={{ background: color }}>
                <Icon className="size-3.5" aria-hidden />
              </span>
              {label}
            </a>
          ))}
        </nav>
      </PageHero>

      <Bento />

      <FeatureBlock
        id="pipeline"
        eyebrow="Oportunidades y pipeline"
        icon={<Target aria-hidden />}
        title="Sabe en qué está cada venta y cuánto vas a cerrar."
        description="Siete fases claras, de Lead a Ganada, con probabilidad por fase y valor ponderado. Arrastra las tarjetas en el tablero, trabaja en tabla o mira la previsión por mes."
        points={[
          "Tablero kanban, tabla con filtros y previsión de cierre",
          "Origen, valor, fecha de cierre y responsable en cada oportunidad",
          "Motivo de pérdida para aprender de cada venta",
          "Presupuestos, documentos y emails dentro de la oportunidad",
        ]}
        visual={
          <Stage color="#f26522">
            <ForecastMini />
          </Stage>
        }
        links={[{ href: "/ayuda/oportunidades", label: "Guías de oportunidades" }]}
        className="border-t border-border"
      />

      <FeatureBlock
        id="fichas"
        reverse
        eyebrow="Empresas y personas"
        icon={<Building2 aria-hidden />}
        title="Una ficha con toda la historia de cada cliente."
        description="Datos fiscales, direcciones, contactos, oportunidades, notas, tareas, emails y documentos, en una sola pantalla y con la actividad de todo el equipo."
        points={[
          "Autocompletado de empresas con web y logo",
          "Tipos y subtipos de empresa con color",
          "Edición directa desde el panel lateral, sin formularios",
          "Línea de tiempo con cada cambio, nota y email",
        ]}
        visual={
          <Stage color="#10b981">
            <TimelineMini />
          </Stage>
        }
        links={[{ href: "/ayuda/empresas-y-personas", label: "Guías de empresas y personas" }]}
        className="bg-[#f7f8fa] dark:bg-muted/20"
      />

      <FeatureBlock
        id="tareas"
        eyebrow="Tareas, notas y documentos"
        icon={<CheckSquare aria-hidden />}
        title="Que ningún seguimiento se quede en el aire."
        description="Crea tareas con fecha, responsable y registro vinculado en segundos, menciona con @ y revisa lo urgente agrupado por fecha."
        points={[
          "Agrupadas en «Hoy y atrasadas», «Esta semana» y «Próximas»",
          "Notas en cada ficha, visibles para todo el equipo",
          "Documentos de hasta 4 MB por archivo, con vista previa",
          "Tus tareas pendientes, siempre en Inicio",
        ]}
        visual={<TasksMock />}
        links={[{ href: "/ayuda/tareas-y-actividad", label: "Guías de tareas y documentos" }]}
      />

      <FeatureBlock
        id="correos"
        reverse
        eyebrow="Correos"
        icon={<Mail aria-hidden />}
        title="Escribe a tus clientes sin salir del CRM."
        description="Envía emails desde cualquier ficha o registra los que ya enviaste. La IA te redacta el borrador con el contexto del cliente y el email queda en su historial."
        points={[
          "Redactar y responder con IA",
          "Respuestas directas a tu buzón",
          "Bandeja con búsqueda y filtros por tipo",
          "Sincronización con Gmail y Outlook: próximamente",
        ]}
        visual={<EmailAiMock />}
        links={[{ href: "/ayuda/correos", label: "Guías de correos" }]}
        className="bg-[#f7f8fa] dark:bg-muted/20"
      />

      <FeatureBlock
        id="ia"
        eyebrow="Asistente de IA"
        icon={<Sparkles aria-hidden />}
        title="Pregunta a tu CRM como a un compañero."
        description="Un asistente que conoce tus empresas, oportunidades, tareas y facturas, con el modelo que tú elijas: Claude, ChatGPT o Gemini."
        points={["Respuestas con tus datos reales", "Crea y actualiza registros hablando", "Confirmación antes de borrar, emitir o enviar"]}
        visual={<AiChatMock />}
        links={[{ href: "/crm-con-ia", label: "Descubre el CRM con IA" }]}
      />

      <FeatureBlock
        id="facturacion"
        reverse
        eyebrow="Facturación"
        icon={<Receipt aria-hidden />}
        title="Presupuesta, factura y cobra desde el mismo sitio."
        description="Facturas y presupuestos vinculados a la empresa y a la oportunidad, con IVA, IRPF, rectificativas y cobros parciales."
        points={["Numeración correlativa por series", "Presupuestos con portada", "Registro encadenado con huella SHA-256"]}
        visual={<InvoiceMock />}
        links={[{ href: "/facturacion", label: "Ver la facturación" }]}
        className="bg-[#f7f8fa] dark:bg-muted/20"
      />

      <FeatureBlock
        id="firma"
        eyebrow="Firma electrónica"
        icon={<FileSignature aria-hidden />}
        title="Del presupuesto enviado al presupuesto firmado."
        description="Envía el presupuesto a firmar con DocuFirma por email o fírmalo en persona. El PDF firmado y el informe de evidencias se guardan solos."
        points={["Firma electrónica avanzada con sello de tiempo", "Verificación opcional por SMS", "El presupuesto se marca como aceptado al firmarse"]}
        visual={<SignatureMock />}
        links={[{ href: "/firma-electronica", label: "Ver la firma electrónica" }]}
      />

      <FeatureBlock
        id="informes"
        reverse
        eyebrow="Informes"
        icon={<BarChart2 aria-hidden />}
        title="Mide lo que importa, sin hojas de cálculo."
        description="Pipeline por fase, embudo de conversión, ingresos por mes, oportunidades por origen y el rendimiento de cada comercial, por mes, trimestre o año."
        points={["Tasa de éxito, valor medio y ciclo de venta", "Rendimiento por responsable", "Actividad del equipo en los últimos 30 días"]}
        visual={<ReportsMock />}
        links={[{ href: "/ayuda/informes", label: "Guías de informes" }]}
        className="bg-[#f7f8fa] dark:bg-muted/20"
      />

      <FeatureBlock
        id="integraciones"
        eyebrow="Marketplace e integraciones"
        icon={<Blocks aria-hidden />}
        title="Conecta NotiCRM con las herramientas que ya usas."
        description="Usa tu CRM desde ChatGPT, Claude o Gemini, y convierte cada formulario de tu web WordPress en una oportunidad. Todos los módulos están incluidos en el plan."
        points={["Apps para ChatGPT, Claude y Gemini", "Formularios de Contact Form 7 directos al pipeline", "Google Workspace, Microsoft 365, Slack y Meta: próximamente"]}
        visual={<IntegrationsMock />}
        links={[{ href: "/ayuda/integraciones", label: "Guías de integraciones" }]}
      />

      <FeatureBlock
        id="equipo"
        reverse
        eyebrow="Equipo y permisos"
        icon={<Users aria-hidden />}
        title="Cada persona ve y hace solo lo que le toca."
        description="Roles de propietario, administrador, miembro y solo lectura, con permisos por sección y por acción, y la opción de que cada comercial vea solo sus registros."
        points={["Invitaciones por email en un clic", "Permisos de crear, editar, borrar y exportar", "Visibilidad de todos los registros o solo los suyos"]}
        visual={<PermissionsMock />}
        links={[{ href: "/ayuda/equipo-y-ajustes", label: "Guías de equipo y ajustes" }]}
        className="bg-[#f7f8fa] dark:bg-muted/20"
      />

      <CardGrid
        eyebrow="Y además"
        icon={<LayoutGrid aria-hidden />}
        title="Los detalles que hacen el día a día más fácil."
        items={EXTRAS}
        columns={4}
      />

      <HelpGuides
        guides={[
          { href: "/ayuda/primeros-pasos/crear-cuenta", title: "Crear tu cuenta y tu espacio de trabajo" },
          { href: "/ayuda/empresas-y-personas/importar-csv", title: "Importar tus datos desde CSV" },
          { href: "/ayuda/oportunidades/crear-oportunidad", title: "Crear una oportunidad" },
          { href: "/ayuda/tareas-y-actividad/crear-tarea", title: "Crear una tarea" },
          { href: "/ayuda/equipo-y-ajustes/invitar-miembros", title: "Invitar a tu equipo" },
          { href: "/ayuda/integraciones/formularios-web", title: "Recibir los formularios de tu web" },
        ]}
      />
      <MorePages current="/funcionalidades" />
      <CtaBanner />
    </>
  );
}
