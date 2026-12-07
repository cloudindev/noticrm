import type { HelpArticle } from "../types";

const category = "asistente-ia";

export const ASISTENTE_IA: HelpArticle[] = [
  {
    category,
    slug: "configurar-ia",
    title: "Configurar el asistente de IA",
    summary: "Conecta Claude, ChatGPT o Gemini con la clave de API de tu empresa.",
    keywords: ["ia", "claude", "chatgpt", "openai", "gemini", "anthropic", "clave api", "api key", "modelo"],
    audience: "Administradores",
    popular: true,
    intro:
      "NotiCRM usa el proveedor de IA que elijas con tu propia clave de API. El consumo lo cobra directamente tu proveedor, y la clave pertenece al espacio de trabajo: la usa todo el equipo.",
    before: ["Una clave de API de Anthropic (Claude), OpenAI (ChatGPT) o Google (Gemini). Cada proveedor la genera desde su consola de desarrolladores."],
    steps: [
      {
        title: "Abre los ajustes de IA",
        path: ["Ajustes", "Inteligencia artificial"],
        body: "También llegas desde «Configurar IA →» en la página de Inicio.",
      },
      { title: "Activa el asistente", body: "Enciende el interruptor «Asistente de IA»." },
      { title: "Elige el proveedor", body: "En «Proveedor» selecciona «Claude (Anthropic)», «ChatGPT (OpenAI)» o «Gemini (Google)»." },
      {
        title: "Pega la clave y verifícala",
        body: "Pega la clave en «Clave de API» y pulsa «Verificar». Si no tienes una, el enlace «Obtener clave» te lleva a la página del proveedor.",
      },
      { title: "Elige el modelo y guarda", body: "En «Modelo» deja el recomendado o elige otro, y pulsa «Guardar»." },
    ],
    result: "En Inicio aparece el chat del asistente para todo el equipo, y el redactor de emails muestra «Redactar con IA».",
    faq: [
      { q: "¿Puedo cambiar de proveedor más adelante?", a: "Sí, cuando quieras. Elige otro proveedor, pega su clave y guarda." },
      { q: "¿Cómo quito la clave?", a: "Pulsa «Eliminar clave guardada» en la misma página." },
      { q: "No soy administrador", a: "Verás un resumen de solo lectura. Pide a un administrador que la configure." },
    ],
    related: ["asistente-ia/usar-asistente", "asistente-ia/que-puede-hacer", "correos/redactar-con-ia"],
  },
  {
    category,
    slug: "usar-asistente",
    title: "Hablar con el asistente en Inicio",
    summary: "Pregunta por tus tareas, tu pipeline o tus clientes y recibe respuestas con tus datos reales.",
    keywords: ["chat", "preguntar", "conversacion", "resumen", "inicio", "home"],
    requires: "Asistente de IA configurado",
    popular: true,
    intro: "El asistente vive en la página de Inicio. Responde con los datos de tu CRM que tú puedes ver y mantiene un historial de conversaciones.",
    steps: [
      { title: "Ve a Inicio", path: ["Menú lateral", "Inicio"], body: "El chat aparece bajo el saludo." },
      {
        title: "Pregunta o usa una sugerencia",
        body: "Escribe en «Pregunta cualquier cosa sobre tus datos…» o pulsa una sugerencia como «¿Qué tareas tengo para hoy?» o «Resume el estado del pipeline». [[Intro]] envía y [[Mayús]] + [[Intro]] añade una línea.",
      },
      {
        title: "Pide cambios",
        body: "También puedes pedirle que cree o actualice registros: «Crea una tarea para llamar a Kora Arquitectos mañana». Lee [Qué puede hacer la IA](/ayuda/asistente-ia/que-puede-hacer).",
      },
      {
        title: "Organiza tus conversaciones",
        body: "Pulsa «Nueva conversación» para empezar de cero. Tus conversaciones anteriores están en «Conversaciones», a la derecha; bórralas con el icono de papelera.",
      },
    ],
    related: ["asistente-ia/que-puede-hacer", "asistente-ia/configurar-ia"],
  },
  {
    category,
    slug: "que-puede-hacer",
    title: "Qué puede hacer la IA y qué te pide confirmar",
    summary: "Consultas, altas y cambios en el CRM, facturación y emails, siempre con tu confirmación para lo delicado.",
    keywords: ["acciones", "confirmar", "permisos", "seguridad", "limites"],
    requires: "Asistente de IA configurado",
    intro: "El asistente trabaja con tus mismos permisos: solo ve y cambia lo que tú podrías ver y cambiar. Las acciones irreversibles siempre esperan a que las confirmes.",
    steps: [
      {
        title: "Consultas y búsquedas",
        body: "Busca y lee empresas, personas, oportunidades, tareas, notas y emails. Es ideal para resúmenes: «¿Qué oportunidades cierran este mes?».",
      },
      {
        title: "Altas y cambios",
        body: "Crea empresas, personas, oportunidades, tareas y notas, y actualiza sus datos.",
      },
      {
        title: "Facturación",
        body: "Con el módulo de Facturación instalado, consulta documentos, crea y edita facturas y presupuestos, cambia el estado de un presupuesto, lo convierte en factura y registra cobros.",
      },
      {
        title: "Confirmación para lo importante",
        body: "Eliminar registros, emitir facturas y enviar emails o documentos nunca se hace solo: verás «Pendiente de tu confirmación:» con un botón como «Confirmar eliminación», «Emitir» o «Enviar», y «Cancelar».",
      },
    ],
    faq: [
      {
        q: "¿Qué no puede hacer?",
        a: "No hace facturas rectificativas, no envía documentos a firmar, no consulta los informes y no cambia los ajustes del espacio de trabajo.",
      },
      {
        q: "¿Es lo mismo que la app de ChatGPT del Marketplace?",
        a: "No. El asistente de Inicio usa tu clave de API dentro de NotiCRM. Las apps de ChatGPT, Claude y Gemini del Marketplace te permiten usar NotiCRM desde esas aplicaciones: mira [Conectar ChatGPT](/ayuda/integraciones/conectar-chatgpt).",
      },
    ],
    related: ["asistente-ia/usar-asistente", "integraciones/conectar-chatgpt"],
  },
];
