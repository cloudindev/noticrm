import type { HelpArticle } from "../types";

const category = "oportunidades";

export const OPORTUNIDADES: HelpArticle[] = [
  {
    category,
    slug: "crear-oportunidad",
    title: "Crear una oportunidad",
    summary: "Registra una venta en curso con su empresa, contacto, valor y fecha de cierre prevista.",
    keywords: ["oportunidad", "venta", "deal", "negocio", "lead", "nueva oportunidad"],
    popular: true,
    intro: "Una oportunidad es una venta posible. Recorre las fases del pipeline hasta que la ganas o la pierdes, y reúne sus presupuestos, documentos, emails y tareas.",
    steps: [
      {
        title: "Abre el formulario",
        path: ["Oportunidades", "Nueva oportunidad"],
        body: "Pulsa «Nueva oportunidad». También puedes crearla desde una empresa o persona con «Nueva», en su bloque «Oportunidades».",
      },
      { title: "Ponle nombre", body: "Escribe el «Nombre de la Oportunidad», por ejemplo «Reforma oficinas Kora»." },
      {
        title: "Elige fase y origen",
        body: "La «Fase» empieza en Prospección. En «Origen» indica de dónde viene: Inbound, Outbound, Referido, Web, Evento, Partner u Otro.",
      },
      {
        title: "Vincula empresa y contacto",
        body: "Busca la «Empresa Cliente» y el «Contacto Principal». Si aún no existen, créalos desde el mismo desplegable.",
      },
      {
        title: "Indica valor y cierre",
        body: "Escribe el «Presupuesto / Valor (€)» y la «Fecha de Cierre Estimada». Son la base de la previsión y los informes.",
      },
      { title: "Guarda", body: "Añade «Notas Internas» si quieres y pulsa «Crear Oportunidad»." },
    ],
    related: ["oportunidades/mover-en-el-pipeline", "facturacion/crear-presupuesto", "oportunidades/prevision"],
  },
  {
    category,
    slug: "mover-en-el-pipeline",
    title: "Mover oportunidades por el pipeline",
    summary: "Arrastra tarjetas en el tablero o avanza de fase desde la ficha de la oportunidad.",
    keywords: ["tablero", "kanban", "fase", "etapa", "arrastrar", "pipeline", "avanzar"],
    popular: true,
    intro: "Las fases son Lead, Prospección, Cualificada, Propuesta enviada, Negociación, Ganada y Perdida. Cada fase tiene una probabilidad que se usa para calcular el valor ponderado.",
    steps: [
      {
        title: "Abre el tablero",
        path: ["Oportunidades", "Tablero"],
        body: "Cada columna es una fase y muestra el valor total de sus oportunidades. NotiCRM recuerda la vista que usaste por última vez.",
      },
      { title: "Arrastra la tarjeta", body: "Arrastra una oportunidad a otra columna para cambiar su fase. Necesitas permiso de edición." },
      {
        title: "O avanza desde la ficha",
        body: "Dentro de la oportunidad, en «Resumen» → «Fase del pipeline», pulsa «Avanzar a…» o haz clic en cualquier punto de la barra de fases.",
      },
    ],
    faq: [
      { q: "¿Puedo cambiar o añadir fases?", a: "No, las fases son las mismas para todos los espacios de trabajo, para que los informes sean comparables." },
      { q: "¿Puedo cambiar la probabilidad?", a: "Sí: se asigna sola según la fase, pero puedes editarla en el panel lateral de la oportunidad." },
    ],
    related: ["oportunidades/ganar-o-perder", "oportunidades/prevision"],
  },
  {
    category,
    slug: "ganar-o-perder",
    title: "Marcar una oportunidad como ganada o perdida",
    summary: "Cierra la venta, apunta el motivo si se pierde y reábrela si vuelve a moverse.",
    keywords: ["ganada", "perdida", "cerrar", "motivo", "reabrir"],
    intro: "Cerrar las oportunidades a tiempo mantiene fiables el pipeline, la previsión y los informes.",
    steps: [
      { title: "Abre la oportunidad", body: "Ve a «Resumen» → «Fase del pipeline»." },
      { title: "Pulsa «Ganada» o «Perdida»", body: "Si la pierdes, NotiCRM te pregunta «¿Por qué se ha perdido esta oportunidad?». El motivo es opcional, pero te ayudará a aprender de tus ventas." },
      { title: "Reábrela si hace falta", body: "Pulsa «Reabrir» y la oportunidad vuelve a Negociación." },
    ],
    faq: [
      {
        q: "La oportunidad vino del formulario web y no tiene empresa",
        a: "Las oportunidades de formularios web crean su empresa y su contacto al ganarse. Si los quieres antes, pulsa «Guardar ya».",
      },
    ],
    related: ["facturacion/convertir-presupuesto", "informes/ver-informes"],
  },
  {
    category,
    slug: "prevision",
    title: "Usar la tabla y la previsión de ventas",
    summary: "Mira tus oportunidades en tabla o agrupadas por mes de cierre, con total, ponderado y ganado.",
    keywords: ["prevision", "forecast", "tabla", "ponderado", "mes", "cierre previsto"],
    intro: "Además del tablero, Oportunidades tiene dos vistas más: «Tabla» y «Previsión».",
    steps: [
      {
        title: "Vista Tabla",
        body: "Lista todas las oportunidades con filtros, orden, columnas configurables, exportación y selección para borrar varias. Mira [Filtrar, ordenar y personalizar las listas](/ayuda/empresas-y-personas/filtrar-y-ordenar).",
      },
      {
        title: "Vista Previsión",
        body: "Agrupa las oportunidades por el mes de «Cierre previsto» (o «Sin fecha prevista»). Cada mes muestra el «Total», el «Ponderado» (valor por probabilidad) y lo «Ganado». Las perdidas no cuentan.",
      },
      { title: "Mantén las fechas al día", body: "Cambia el «Cierre previsto» en el panel lateral de cada oportunidad para que la previsión sea realista." },
    ],
    related: ["informes/indicadores", "oportunidades/mover-en-el-pipeline"],
  },
];
