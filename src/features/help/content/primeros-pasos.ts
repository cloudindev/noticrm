import { TRIAL_DAYS } from "@/features/billing/plans";
import type { HelpArticle } from "../types";

const category = "primeros-pasos";

export const PRIMEROS_PASOS: HelpArticle[] = [
  {
    category,
    slug: "crear-cuenta",
    title: "Crear tu cuenta y tu espacio de trabajo",
    summary: `Regístrate, crea el espacio de trabajo de tu empresa e invita a tu equipo. Tienes ${TRIAL_DAYS} días gratis, sin tarjeta.`,
    keywords: ["registro", "alta", "empezar", "onboarding", "prueba gratis", "crear cuenta"],
    popular: true,
    intro: `Empezar con NotiCRM lleva un par de minutos. Al crear tu espacio de trabajo arranca una prueba gratuita de ${TRIAL_DAYS} días con todas las funcionalidades, sin pedirte tarjeta.`,
    steps: [
      {
        title: "Regístrate",
        body: "Entra en [noticrm.com/register](/register), escribe tu «Nombre completo», tu «Email de trabajo» y una «Contraseña» de al menos 8 caracteres, y pulsa «Crear cuenta gratis».",
      },
      {
        title: "Cuéntanos sobre ti",
        body: "Añade tu foto de perfil (opcional), tu nombre y tus apellidos, y pulsa «Continuar». Si alguien ya te ha invitado a un espacio de trabajo, aquí verás la invitación con el enlace «Unirme».",
      },
      {
        title: "Crea tu espacio de trabajo",
        body: "Sube el logo de tu empresa (opcional), escribe el «Nombre de la empresa», elige la «Dirección del espacio de trabajo» y el país, y pulsa «Crear espacio de trabajo».",
        warning: "La dirección del espacio de trabajo forma parte de la URL (noticrm.com/tu-empresa) y no se puede cambiar después.",
      },
      {
        title: "Invita a tu equipo",
        body: "Escribe el email de tus compañeros y elige su rol («Miembro» o «Admin»). Pulsa «Enviar invitación», o «Continuar sin invitar» si prefieres hacerlo más tarde.",
      },
      { title: "Entra en NotiCRM", body: "En «¡Todo listo!» pulsa «Ir a mi espacio de trabajo»." },
    ],
    result:
      "Llegarás a Inicio, donde la lista «Primeros pasos» te guía para añadir empresas, contactos y tu primera oportunidad, invitar al equipo y activar la IA.",
    related: ["primeros-pasos/moverte-por-noticrm", "empresas-y-personas/crear-empresa", "equipo-y-ajustes/invitar-miembros"],
  },
  {
    category,
    slug: "moverte-por-noticrm",
    title: "Moverte por NotiCRM",
    summary: "Conoce el menú lateral, la página de Inicio, el menú de usuario y cómo cambiar de espacio de trabajo.",
    keywords: ["menu", "navegacion", "sidebar", "inicio", "modo oscuro", "apariencia", "interfaz"],
    popular: true,
    intro: "Todo NotiCRM se organiza alrededor del menú lateral. Estas son las piezas que usarás cada día.",
    steps: [
      {
        title: "El menú lateral",
        body: [
          "Arriba tienes el nombre de tu espacio de trabajo y el botón «Buscar». Debajo, «Inicio», «Tareas» (con el número de tareas pendientes), «Correos» e «Informes» (solo administradores).",
          "En «Registros» están «Empresas», «Personas» y «Oportunidades». En «Módulos» aparecen los módulos instalados, como «Facturación». El «Marketplace» está al final, para administradores.",
        ],
      },
      {
        title: "La página de Inicio",
        body: "Te saluda con lo que está pasando en tu CRM: el asistente de IA, «Mis tareas» con tus tareas abiertas, tus conversaciones y la actividad reciente.",
      },
      {
        title: "El menú de usuario",
        body: "Abajo del todo, pulsa en tu nombre para ir a «Mi perfil», «Ajustes» o «Suscripción», cambiar la «Apariencia» (claro, oscuro o el del sistema) o «Cerrar sesión».",
      },
      {
        title: "Cambiar de espacio de trabajo",
        body: "Pulsa en el nombre del espacio de trabajo, arriba a la izquierda, y elige otro de la lista «Espacios de trabajo». Desde ahí también puedes crear uno nuevo.",
      },
      {
        title: "En el móvil",
        body: "El menú lateral se abre con el botón de menú de la esquina superior.",
      },
    ],
    related: ["primeros-pasos/buscar", "primeros-pasos/atajos-de-teclado", "equipo-y-ajustes/crear-otro-espacio"],
  },
  {
    category,
    slug: "buscar",
    title: "Buscar cualquier registro con ⌘K",
    summary: "Encuentra empresas, personas y oportunidades al instante y salta a cualquier sección.",
    keywords: ["buscar", "busqueda", "cmd k", "ctrl k", "encontrar", "paleta"],
    intro: "La búsqueda global está siempre a mano, en cualquier pantalla de NotiCRM.",
    steps: [
      { title: "Abre la búsqueda", body: "Pulsa [[⌘]] + [[K]] en Mac o [[Ctrl]] + [[K]] en Windows, o el botón «Buscar» del menú lateral." },
      {
        title: "Escribe lo que buscas",
        body: "Busca empresas por nombre, razón social, web, email o CIF; personas por nombre, email, teléfono o cargo; y oportunidades por su nombre o el de su empresa.",
      },
      { title: "Abre el resultado", body: "Muévete con las flechas y pulsa [[Intro]]. En «Ir a» tienes accesos directos a cada sección." },
    ],
    faq: [
      { q: "¿Busca también en notas, tareas o emails?", a: "No. Para los emails usa el buscador de [Correos](/ayuda/correos/buscar-correos) y para las tareas, los filtros de la página Tareas." },
    ],
    related: ["primeros-pasos/atajos-de-teclado", "empresas-y-personas/filtrar-y-ordenar"],
  },
  {
    category,
    slug: "atajos-de-teclado",
    title: "Atajos de teclado",
    summary: "Los atajos que te ahorran clics en la búsqueda, las tareas, las notas y el asistente.",
    keywords: ["atajos", "teclado", "shortcuts", "teclas"],
    intro: "En Windows usa [[Ctrl]] donde veas [[⌘]].",
    steps: [
      { title: "Búsqueda global", body: "[[⌘]] + [[K]] abre y cierra la búsqueda." },
      { title: "Tareas", body: "En el panel «Crear tarea», [[Intro]] o [[⌘]] + [[Intro]] guarda y [[Esc]] cierra. Escribe @ para mencionar a un usuario o un registro." },
      { title: "Notas", body: "[[⌘]] + [[Intro]] guarda la nota." },
      { title: "Campos de una ficha", body: "Al editar un valor en el panel lateral, [[Intro]] guarda y [[Esc]] cancela." },
      { title: "Asistente de IA", body: "[[Intro]] envía la pregunta y [[Mayús]] + [[Intro]] añade una línea." },
      { title: "Listas", body: "Con una fila seleccionada, [[Intro]] abre el registro." },
    ],
    related: ["primeros-pasos/buscar"],
  },
];
