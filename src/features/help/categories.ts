import type { HelpCategory } from "./types";

/** Help center categories, in display order. */
export const CATEGORIES: HelpCategory[] = [
  {
    slug: "primeros-pasos",
    title: "Primeros pasos",
    description: "Crea tu cuenta, configura tu espacio de trabajo y aprende a moverte por NotiCRM.",
    icon: "rocket",
    color: "#2f6bff",
  },
  {
    slug: "empresas-y-personas",
    title: "Empresas y personas",
    description: "Da de alta clientes y contactos, completa sus fichas y encuentra cualquier registro.",
    icon: "building",
    color: "#10b981",
  },
  {
    slug: "oportunidades",
    title: "Oportunidades y pipeline",
    description: "Gestiona tus ventas en el tablero, la tabla y la previsión, de la primera llamada al cierre.",
    icon: "target",
    color: "#f26522",
  },
  {
    slug: "tareas-y-actividad",
    title: "Tareas, notas y documentos",
    description: "Organiza el seguimiento: tareas con fecha, notas, línea de tiempo y documentos de cada ficha.",
    icon: "check",
    color: "#8b5cf6",
  },
  {
    slug: "correos",
    title: "Correos",
    description: "Envía y responde emails desde el CRM, con borradores escritos por la IA.",
    icon: "mail",
    color: "#0ea5e9",
  },
  {
    slug: "asistente-ia",
    title: "Asistente de IA",
    description: "Conecta Claude, ChatGPT o Gemini y pídele resúmenes, búsquedas y cambios en tu CRM.",
    icon: "sparkles",
    color: "#6366f1",
  },
  {
    slug: "facturacion",
    title: "Facturación",
    description: "Facturas, rectificativas, presupuestos y cobros con IVA e IRPF, listos para enviar en PDF.",
    icon: "receipt",
    color: "#0f766e",
  },
  {
    slug: "firma-electronica",
    title: "Firma electrónica",
    description: "Envía presupuestos a firmar con DocuFirma, por email o en persona.",
    icon: "signature",
    color: "#1f4fe0",
  },
  {
    slug: "informes",
    title: "Informes",
    description: "Mide tu pipeline, tus ventas y la actividad del equipo.",
    icon: "chart",
    color: "#d97706",
  },
  {
    slug: "integraciones",
    title: "Marketplace e integraciones",
    description: "Activa módulos y conecta NotiCRM con ChatGPT y los formularios de tu web.",
    icon: "blocks",
    color: "#db2777",
  },
  {
    slug: "equipo-y-ajustes",
    title: "Equipo y ajustes",
    description: "Invita a tu equipo, define permisos y personaliza tu espacio de trabajo.",
    icon: "users",
    color: "#475569",
  },
  {
    slug: "cuenta-y-suscripcion",
    title: "Cuenta y suscripción",
    description: "Tu perfil, tu contraseña, el plan de NotiCRM y sus facturas.",
    icon: "card",
    color: "#059669",
  },
];
