// Pre-built sales skills for the ChatGPT app (MCP prompts). They only describe the work: the tools do it.

type PromptDef = {
  name: string;
  title: string;
  description: string;
  arguments?: { name: string; description: string; required?: boolean }[];
  text: (a: Record<string, string>) => string;
};

export const PROMPTS: PromptDef[] = [
  {
    name: "onboarding",
    title: "Empezar con NotiCRM",
    description: "Descubre qué puedes hacer con NotiCRM desde ChatGPT.",
    text: () =>
      "Explícame en pocas líneas qué puedo hacer con NotiCRM desde aquí (consultar y editar empresas, personas, oportunidades, tareas, emails y facturación) y propón 5 peticiones de ejemplo basadas en mis datos reales: usa list_records y list_tasks para inspirarte.",
  },
  {
    name: "daily_brief",
    title: "Resumen del día",
    description: "Lo que necesita tu atención hoy: tareas, oportunidades que cierran y actividad reciente.",
    text: () =>
      "Prepárame el resumen del día en NotiCRM: mis tareas pendientes y vencidas (list_tasks), las oportunidades abiertas que cierran en los próximos 14 días (list_records LEAD ordenadas por cierre), las facturas vencidas sin cobrar (list_documents overdue, si hay Facturación) y los emails recientes sin respuesta. Termina con las 3 prioridades del día.",
  },
  {
    name: "deal_brief",
    title: "Brief de oportunidad",
    description: "Todo sobre una oportunidad: estado, contactos, historial y próximos pasos.",
    arguments: [{ name: "oportunidad", description: "Nombre de la oportunidad o de la empresa", required: true }],
    text: (a) =>
      `Haz un brief completo de la oportunidad «${a.oportunidad ?? ""}»: búscala (search_crm), abre la ficha (get_record) y la de su empresa, revisa notas, tareas, emails (list_emails) y presupuestos (list_documents). Resume estado, importe, probabilidad, riesgos y propón los próximos pasos.`,
  },
  {
    name: "prep_meeting",
    title: "Preparar reunión",
    description: "Contexto completo de una cuenta antes de una reunión o llamada.",
    arguments: [{ name: "cuenta", description: "Empresa o persona con la que te reúnes", required: true }],
    text: (a) =>
      `Prepárame la reunión con «${a.cuenta ?? ""}»: quién es (cargo, empresa), relación hasta ahora (oportunidades, emails, notas, facturas), temas abiertos y 3 preguntas o puntos a tratar. Sé concreto y breve.`,
  },
  {
    name: "follow_up_email",
    title: "Email de seguimiento",
    description: "Redacta un email de seguimiento para un contacto u oportunidad.",
    arguments: [
      { name: "contacto", description: "Persona, empresa u oportunidad", required: true },
      { name: "contexto", description: "Qué se habló o qué quieres conseguir" },
    ],
    text: (a) =>
      `Redacta un email de seguimiento para «${a.contacto ?? ""}»${a.contexto ? ` (contexto: ${a.contexto})` : ""}. Busca el contacto y su historial en NotiCRM, usa su idioma y enséñame el borrador. No lo envíes hasta que te lo diga; cuando lo confirme, usa send_email vinculándolo a la persona, empresa y oportunidad.`,
  },
  {
    name: "end_of_day",
    title: "Cierre del día",
    description: "Revisa lo de hoy, actualiza el pipeline y deja programados los siguientes pasos.",
    text: () =>
      "Haz el cierre del día en NotiCRM: revisa los emails y la actividad de hoy, propón qué oportunidades cambiar de fase y qué tareas de seguimiento crear (con fecha), y redacta las respuestas pendientes. Enséñame la lista de cambios y aplícalos cuando la confirme.",
  },
  {
    name: "weekly_recap",
    title: "Resumen semanal",
    description: "Lo conseguido esta semana: ganado, pipeline, tareas y facturación.",
    text: () =>
      "Escribe el resumen semanal del equipo con datos de NotiCRM: oportunidades ganadas y perdidas, pipeline abierto por fase, tareas completadas y pendientes, y facturado y cobrado (si hay Facturación). Formato breve para compartir.",
  },
  {
    name: "forecast",
    title: "Previsión de cierre",
    description: "Qué cierra este mes, qué está en riesgo y cómo va cada responsable.",
    text: () =>
      "Dame la previsión de este mes: oportunidades abiertas con cierre este mes (importe y probabilidad), valor ponderado, las que están en riesgo (cierre vencido o sin actividad) y el desglose por responsable.",
  },
];

export function renderPrompt(name: string, args: Record<string, string>) {
  const p = PROMPTS.find((x) => x.name === name);
  if (!p) return null;
  return { description: p.description, messages: [{ role: "user", content: { type: "text", text: p.text(args) } }] };
}
