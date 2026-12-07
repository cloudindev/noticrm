import type { HelpArticle } from "../types";

const category = "tareas-y-actividad";

export const TAREAS_Y_ACTIVIDAD: HelpArticle[] = [
  {
    category,
    slug: "crear-tarea",
    title: "Crear una tarea",
    summary: "Programa llamadas, visitas o seguimientos con fecha, responsable y registro vinculado.",
    keywords: ["tarea", "recordatorio", "seguimiento", "llamada", "pendiente", "to do"],
    popular: true,
    intro: "Las tareas son tu lista de seguimiento. Vincularlas a una empresa, persona u oportunidad hace que aparezcan también en su ficha.",
    steps: [
      {
        title: "Abre el panel «Crear tarea»",
        body: "Pulsa «Nueva tarea» en «Tareas». Desde una ficha, ve a la pestaña «Tareas» y pulsa «Nueva tarea»: la tarea quedará vinculada a ese registro.",
      },
      {
        title: "Escribe la tarea",
        body: "Por ejemplo «Llamada de seguimiento con @Laura». Escribe @ para mencionar a un usuario o vincular un registro.",
      },
      {
        title: "Ponle fecha",
        body: "En «Fecha» elige una sugerencia («Hoy», «Mañana», «Este viernes», «Próxima semana», «Sin fecha») o un día del calendario.",
      },
      {
        title: "Asígnala y vincúlala",
        body: "En «Asignar a» elige quién debe hacerla. En «Añadir registro» busca la empresa, persona u oportunidad relacionada.",
      },
      {
        title: "Guarda",
        body: "Pulsa «Guardar» o [[Intro]]. Si vas a crear varias seguidas, activa «Crear varias» y el panel se quedará abierto.",
      },
    ],
    result: "La tarea aparece en Tareas, en la ficha vinculada y, si te la han asignado, en «Mis tareas» de Inicio y en el contador del menú lateral.",
    related: ["tareas-y-actividad/gestionar-tareas", "tareas-y-actividad/organizar-tareas"],
  },
  {
    category,
    slug: "gestionar-tareas",
    title: "Completar, reprogramar y reasignar tareas",
    summary: "Marca tareas como hechas, cambia su fecha o pásaselas a un compañero.",
    keywords: ["completar", "hecha", "reprogramar", "cambiar fecha", "reasignar", "eliminar tarea"],
    intro: "Cada tarea tiene una casilla para completarla y un menú «…» con el resto de acciones.",
    steps: [
      {
        title: "Complétala",
        body: "Marca la casilla redonda («Marcar como completada»). Funciona en Tareas, en «Mis tareas» de Inicio y en la pestaña «Tareas» de cada ficha.",
        tip: "Siempre puedes completar las tareas que te han asignado, aunque no tengas permiso de edición.",
      },
      { title: "Cambia la fecha", body: "En el menú «…» elige «Cambiar fecha» → «Hoy», «Mañana», «Próxima semana» o «Sin fecha»." },
      { title: "Reasígnala", body: "En el menú «…» elige «Reasignar» y selecciona al compañero." },
      { title: "Elimínala", body: "En el menú «…» elige «Eliminar tarea». Puedes borrar tus propias tareas o cualquiera si tienes permiso de borrado." },
    ],
    faq: [{ q: "¿Puedo cambiar el texto de una tarea?", a: "Por ahora no: elimínala y créala de nuevo con el texto correcto." }],
    related: ["tareas-y-actividad/crear-tarea", "tareas-y-actividad/organizar-tareas"],
  },
  {
    category,
    slug: "organizar-tareas",
    title: "Ordenar, filtrar y agrupar tareas",
    summary: "Ve primero lo urgente, filtra por responsable o registro y muestra las completadas.",
    keywords: ["filtrar tareas", "agrupar", "ordenar", "completadas", "atrasadas", "vista"],
    intro: "La página Tareas muestra todas las tareas del espacio de trabajo. Por defecto se agrupan por fecha: «Hoy y atrasadas», «Esta semana», «Próximas», «Sin fecha» y «Completadas».",
    steps: [
      {
        title: "Ordena",
        body: "En «Ordenado por» elige «Fecha vencimiento», «Asignado a» o «Fecha de creación», en orden ascendente o descendente.",
      },
      { title: "Filtra", body: "En «Filtros» → «Añadir filtro local» filtra por «Asignado a» o por «Registro»." },
      {
        title: "Agrupa",
        body: "En «Vista» → «Agrupar por» elige cómo agrupar, y activa «Mostrar completadas» para ver también las terminadas.",
      },
    ],
    faq: [{ q: "¿Se guardan mis filtros?", a: "No, el orden, los filtros y la agrupación se reinician al recargar la página." }],
    related: ["tareas-y-actividad/crear-tarea"],
  },
  {
    category,
    slug: "notas",
    title: "Escribir notas en una ficha",
    summary: "Apunta lo que hablaste con un cliente para que todo el equipo tenga el contexto.",
    keywords: ["nota", "apunte", "comentario", "reunion", "llamada"],
    intro: "Las notas son visibles para todo el equipo con acceso al registro y aparecen en su actividad.",
    steps: [
      { title: "Abre la pestaña «Notas»", body: "Está en las fichas de empresas, personas y oportunidades." },
      { title: "Escribe la nota", body: "Usa el cuadro «Escribe una nota sobre…» y pulsa «Guardar nota» o [[⌘]] + [[Intro]]." },
      { title: "Edítala o bórrala", body: "En el menú «…» de la nota elige «Editar» o «Borrar». Solo el autor de la nota o un administrador pueden hacerlo." },
    ],
    related: ["tareas-y-actividad/actividad", "tareas-y-actividad/documentos"],
  },
  {
    category,
    slug: "documentos",
    title: "Guardar documentos en empresas y oportunidades",
    summary: "Sube planos, contratos o presupuestos a la ficha para tenerlos siempre a mano.",
    keywords: ["documentos", "archivos", "adjuntos", "subir", "planos", "contratos", "gestor documental", "pdf"],
    popular: true,
    intro: "El gestor documental está incluido en todos los espacios de trabajo. Los archivos son privados de tu espacio de trabajo.",
    steps: [
      { title: "Abre la pestaña «Documentos»", body: "Está en las fichas de empresas y oportunidades." },
      {
        title: "Sube los archivos",
        body: "Pulsa «Subir» o arrastra los archivos a la zona «Arrastra aquí presupuestos, planos, contratos…». Puedes subir hasta 10 a la vez.",
      },
      { title: "Descarga o elimina", body: "Cada archivo tiene iconos para descargarlo o eliminarlo. Los PDF y las imágenes se pueden previsualizar." },
    ],
    faq: [
      { q: "¿Qué límites tiene?", a: "Hasta 4 MB por archivo y 200 archivos por registro. Necesitas permiso de edición para subir." },
      { q: "¿Veo en la empresa los documentos de sus oportunidades?", a: "Sí, el «Resumen» de la empresa muestra también los documentos de sus oportunidades." },
      { q: "¿Y en las personas?", a: "Las personas no tienen pestaña de documentos: guárdalos en su empresa o en la oportunidad." },
    ],
    related: ["tareas-y-actividad/notas", "empresas-y-personas/eliminar-registros"],
  },
  {
    category,
    slug: "actividad",
    title: "Consultar la actividad de un registro",
    summary: "Repasa en una línea de tiempo todo lo que ha pasado con un cliente o una venta.",
    keywords: ["actividad", "historial", "linea de tiempo", "timeline", "cambios"],
    intro: "La pestaña «Actividad» cuenta la historia de cada registro: cambios de fase, notas, emails, tareas y el resto de movimientos.",
    steps: [
      { title: "Abre la ficha", body: "Entra en la empresa, persona u oportunidad." },
      { title: "Ve a «Actividad»", body: "Verás los eventos ordenados del más reciente al más antiguo." },
      { title: "Mira la actividad general", body: "En Inicio, «Actividad reciente» resume lo último que ha pasado en todo el CRM." },
    ],
    related: ["tareas-y-actividad/notas", "correos/enviar-email"],
  },
];
