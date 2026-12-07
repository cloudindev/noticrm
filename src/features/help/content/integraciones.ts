import type { HelpArticle } from "../types";

const category = "integraciones";

export const INTEGRACIONES: HelpArticle[] = [
  {
    category,
    slug: "usar-marketplace",
    title: "Instalar módulos desde el Marketplace",
    summary: "Descubre los módulos disponibles e instálalos o desinstálalos sin perder datos.",
    keywords: ["marketplace", "modulos", "instalar", "desinstalar", "apps", "integraciones"],
    audience: "Administradores",
    intro: "Todos los módulos están incluidos en tu plan. El Marketplace te deja activar solo los que usa tu equipo.",
    steps: [
      { title: "Abre el Marketplace", path: ["Menú lateral", "Marketplace"], body: "Está al final del menú lateral y solo lo ven los administradores." },
      { title: "Encuentra el módulo", body: "Busca en «Buscar módulos...» o filtra por «Productividad», «Integraciones» o «Prospectos»." },
      {
        title: "Instálalo",
        body: "Pulsa «Instalar», «Activar» o «Configurar», según el módulo. Los instalados muestran la etiqueta «Instalado» y el botón «Abrir» o «Gestionar».",
      },
      { title: "Gestiónalo", body: "Los módulos instalados se listan en «Ajustes» → «Módulos instalados», con un acceso a su configuración." },
    ],
    faq: [
      { q: "¿Pierdo datos si desinstalo un módulo?", a: "No. Al desinstalar se conservan las facturas, los presupuestos y los datos recibidos." },
      { q: "Algunos módulos dicen «Próximamente»", a: "Son integraciones en las que estamos trabajando, como Google Workspace, Microsoft 365, Slack o Leads Meta." },
    ],
    related: ["facturacion/activar-facturacion", "integraciones/conectar-chatgpt", "integraciones/formularios-web"],
  },
  {
    category,
    slug: "conectar-chatgpt",
    title: "Conectar NotiCRM con ChatGPT",
    summary: "Consulta y actualiza tu CRM hablando con ChatGPT, con tus mismos permisos.",
    keywords: ["chatgpt", "openai", "mcp", "app", "conector", "oauth"],
    popular: true,
    intro:
      "La app de NotiCRM para ChatGPT te permite preguntar por tus ventas, preparar reuniones o crear tareas desde ChatGPT. Ve y hace solo lo que tú puedes hacer en NotiCRM, y pide confirmación antes de borrar, emitir facturas o enviar emails.",
    before: [
      "Que un administrador instale la app «ChatGPT» desde el Marketplace («Ver e instalar» → «Instalar»).",
      "Un plan de ChatGPT que permita añadir aplicaciones propias.",
    ],
    steps: [
      {
        title: "Copia la URL del servidor",
        path: ["Ajustes", "Módulos", "ChatGPT"],
        body: "En «Configurar», pulsa «Copiar» junto a «URL del servidor (MCP)».",
      },
      {
        title: "Crea la app en ChatGPT",
        body: "En ChatGPT abre «Ajustes» → «Aplicaciones» y crea una app nueva. Si tu plan lo pide, activa antes el modo desarrollador en «Avanzado».",
      },
      { title: "Configúrala", body: "Llámala NotiCRM, pega la URL y elige la autenticación «OAuth»." },
      {
        title: "Autoriza el acceso",
        body: "Pulsa «Conectar» e inicia sesión en NotiCRM si te lo pide. En «Conectar ChatGPT con NotiCRM» elige el espacio de trabajo y pulsa «Confirmar».",
      },
      { title: "Pruébala", body: "En un chat de ChatGPT pide, por ejemplo: «Prepárame el resumen del día»." },
    ],
    result:
      "La conexión aparece en «Tus conexiones» con su último uso. Puedes cortarla cuando quieras con «Desconectar» (los administradores ven y pueden desconectar las de todo el equipo).",
    faq: [
      {
        q: "¿Qué puedo pedirle?",
        a: "La app trae habilidades como Resumen del día, Brief de oportunidad, Preparar reunión, Email de seguimiento, Cierre del día y Previsión y resumen semanal, además de consultar y actualizar registros, tareas, emails y facturación.",
      },
      {
        q: "El espacio de trabajo aparece desactivado al conectar",
        a: "La app no está instalada en ese espacio de trabajo. Pide a un administrador que la instale desde el Marketplace.",
      },
    ],
    related: ["integraciones/conectar-claude-gemini", "asistente-ia/que-puede-hacer"],
  },
  {
    category,
    slug: "conectar-claude-gemini",
    title: "Conectar NotiCRM con Claude o Gemini",
    summary: "Usa tu CRM desde Claude, Claude Code o Gemini CLI con el conector de NotiCRM.",
    keywords: ["claude", "anthropic", "gemini", "google", "mcp", "conector", "claude code", "gemini cli"],
    intro: "Igual que con ChatGPT, NotiCRM tiene apps para Claude y Gemini. Primero un administrador debe instalarlas desde el Marketplace.",
    steps: [
      {
        title: "Copia la URL del servidor",
        path: ["Ajustes", "Módulos", "Claude o Gemini"],
        body: "En «Configurar», pulsa «Copiar» junto a «URL del servidor (MCP)».",
      },
      {
        title: "En Claude",
        body: "Abre «Ajustes» → «Conectores» → «Añadir conector personalizado». Escribe NotiCRM, pega la URL y pulsa «Añadir». Después pulsa «Conectar», elige el espacio de trabajo y pulsa «Confirmar».",
        tip: "En Claude Code, la página de ajustes te muestra el comando listo para copiar.",
      },
      {
        title: "En Gemini CLI",
        body: "Añade el servidor a tu archivo de configuración de Gemini con el fragmento que te muestra la página y autoriza la conexión con el comando /mcp auth noticrm.",
      },
    ],
    result: "La conexión aparece en la página de la app, donde puedes desconectarla cuando quieras.",
    related: ["integraciones/conectar-chatgpt", "integraciones/usar-marketplace"],
  },
  {
    category,
    slug: "formularios-web",
    title: "Recibir los formularios de tu web (Contact Form 7)",
    summary: "Cada envío del formulario de tu WordPress crea una oportunidad en NotiCRM.",
    keywords: ["formulario", "web", "wordpress", "contact form 7", "cf7", "webhook", "leads", "captacion"],
    audience: "Administradores",
    popular: true,
    intro:
      "Si tu web usa WordPress con Contact Form 7, puedes enviar cada formulario a NotiCRM. Cada envío crea una oportunidad en la fase «Lead» con origen «Web».",
    steps: [
      {
        title: "Instala el módulo",
        path: ["Marketplace", "Formularios CF7 WordPress", "Configurar"],
        body: "Pulsa «Instalar módulo». Se genera una URL secreta para tu espacio de trabajo.",
      },
      {
        title: "Elige el responsable",
        body: "En «Responsable de los contactos» elige quién recibirá las nuevas oportunidades. Por defecto, el propietario del espacio de trabajo.",
      },
      { title: "Copia la URL", body: "En «URL de tu webhook» pulsa «Copiar»." },
      {
        title: "Instala el plugin en WordPress",
        body: "En tu WordPress ve a «Plugins» → «Añadir nuevo» e instala y activa «CF7 to Webhook» (gratuito).",
      },
      {
        title: "Conecta el formulario",
        body: "En «Contacto» → «Formularios de contacto», edita tu formulario, abre la pestaña «Webhook», marca «Send to Webhook» y pega la URL en «Webhook URL». Guarda. Repite en cada formulario: todos pueden usar la misma URL.",
        tip: "Deja marcado «Send CF7 mail as usually» si quieres seguir recibiendo también el email de siempre.",
      },
      {
        title: "Revisa los nombres de los campos",
        body: "NotiCRM reconoce your-name, your-email, your-phone, your-company, your-subject y your-message (también en español o sin el prefijo your-). Hace falta al menos email o teléfono; el resto de campos se guardan en las notas.",
      },
      { title: "Haz una prueba", body: "Envía el formulario desde tu web. Pulsa «Comprobar URL» en NotiCRM y verás el contador de envíos." },
    ],
    result:
      "La oportunidad aparece en Oportunidades, fase Lead, con origen Web. La empresa y la persona se crean al ganarla, o antes con «Guardar ya»; si ya existían, se vinculan.",
    faq: [
      {
        q: "Creo que alguien tiene mi URL",
        a: "Pulsa «Generar nueva URL»: la anterior deja de funcionar al momento. Después actualízala en tus formularios de WordPress.",
      },
      { q: "¿Me llegará spam?", a: "Los envíos que Contact Form 7 marca como spam no llegan a NotiCRM." },
    ],
    related: ["oportunidades/ganar-o-perder", "integraciones/usar-marketplace"],
  },
];
