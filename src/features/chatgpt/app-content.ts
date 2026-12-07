import type { AiApp } from "./apps";

// Per-app copy for the marketplace page of each AI app. **…** marks text shown in bold.

export type AppContent = {
  tagline: string;
  overview: string[];
  howItWorks: [string, string][];
  setup: string[];
  note: string;
  /** Optional config snippet shown under the steps (with {url} replaced). */
  snippet?: string;
};

const commonHow = (app: string, cards: boolean): [string, string][] => [
  [
    "Pregunta por cualquier registro",
    `«Enséñame lo que tengo de Mercadona» o «¿quién es Chiara de Zanotta?»: ${app} busca en NotiCRM y te lo muestra${cards ? " en una tarjeta" : ""} con enlace a la ficha.`,
  ],
  ["Crea y actualiza sin salir del chat", "Empresas, contactos, oportunidades, tareas, notas, presupuestos y facturas. Pasa oportunidades de fase o registra cobros en una frase."],
  ["Cierra el día en una petición", "Revisa la actividad del día, propone cambios en el pipeline, programa tareas de seguimiento y redacta las respuestas."],
  ["Adelántate a la previsión", `Pregunta qué cierra este mes, qué está en riesgo o cómo va cada responsable: ${app} saca los números de NotiCRM.`],
];

const overview = (app: string, cards: boolean) => [
  `Accede a tu CRM directamente desde ${app}: empresas, contactos, oportunidades, tareas, emails y facturación de cada cuenta.`,
  `Trabaja con tus datos en vivo de NotiCRM para que el pipeline no se pare${cards ? ". Los registros aparecen como tarjetas de NotiCRM dentro del chat, así ves cómo va todo sin cambiar de pestaña." : ", con enlaces directos a cada ficha."}`,
  "La app incluye habilidades comerciales listas para usar: resumen del día, preparación de reuniones, previsión, revisión del pipeline y seguimientos.",
  `Los permisos de NotiCRM se mantienen: ${app} solo ve y cambia lo mismo que tú, y solo en el espacio de trabajo que elijas al conectar.`,
];

export const APP_CONTENT: Record<AiApp, AppContent> = {
  chatgpt: {
    tagline: "Gestiona tus ventas desde ChatGPT",
    overview: overview("ChatGPT", true),
    howItWorks: commonHow("ChatGPT", true),
    setup: [
      "En ChatGPT, abre **Ajustes → Aplicaciones** y crea una app nueva (en **Avanzado**, activa el modo desarrollador si tu plan lo pide).",
      "Ponle de nombre **NotiCRM**, pega la URL del servidor de arriba y elige autenticación **OAuth**.",
      "Pulsa **Conectar** e inicia sesión en NotiCRM si te lo pide.",
      "Elige este espacio de trabajo y pulsa **Confirmar**.",
      "Listo: menciona NotiCRM en el chat o pídele, por ejemplo, «Prepárame el resumen del día».",
    ],
    note: "Las apps con servidores propios en ChatGPT dependen de tu plan y de la configuración de tu organización en ChatGPT.",
  },
  claude: {
    tagline: "Gestiona tus ventas desde Claude",
    overview: overview("Claude", false),
    howItWorks: commonHow("Claude", false),
    setup: [
      "En Claude (claude.ai o la app de escritorio), abre **Ajustes → Conectores** y pulsa **Añadir conector personalizado**.",
      "Ponle de nombre **NotiCRM**, pega la URL del servidor de arriba y pulsa **Añadir**.",
      "Pulsa **Conectar** e inicia sesión en NotiCRM si te lo pide.",
      "Elige este espacio de trabajo y pulsa **Confirmar**.",
      "Listo: activa NotiCRM en el menú de herramientas del chat y pídele, por ejemplo, «Prepárame el resumen del día».",
    ],
    note: "Los conectores personalizados dependen de tu plan de Claude; en Team y Enterprise los añade un propietario de la organización. También funciona en Claude Code con el comando de abajo.",
    snippet: "claude mcp add --transport http noticrm {url}",
  },
  gemini: {
    tagline: "Gestiona tus ventas desde Gemini",
    overview: overview("Gemini", false),
    howItWorks: commonHow("Gemini", false),
    setup: [
      "En Gemini CLI, añade NotiCRM a tu archivo **~/.gemini/settings.json** (configuración de abajo).",
      "Ejecuta **/mcp auth noticrm**: se abrirá el navegador para iniciar sesión en NotiCRM.",
      "Elige este espacio de trabajo y pulsa **Confirmar**.",
      "Listo: pídele, por ejemplo, «Prepárame el resumen del día».",
    ],
    note: "También funciona con otros clientes de Gemini que admitan servidores MCP remotos con OAuth.",
    snippet: '{\n  "mcpServers": {\n    "noticrm": { "httpUrl": "{url}" }\n  }\n}',
  },
};

/** "**bold** text" → segments for rendering. */
export function boldSegments(text: string) {
  return text.split(/(\*\*[^*]+\*\*)/g).filter(Boolean).map((t) => (t.startsWith("**") ? { bold: true, text: t.slice(2, -2) } : { bold: false, text: t }));
}
