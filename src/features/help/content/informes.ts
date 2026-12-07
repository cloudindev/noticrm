import type { HelpArticle } from "../types";

const category = "informes";

export const INFORMES: HelpArticle[] = [
  {
    category,
    slug: "ver-informes",
    title: "Consultar los informes de ventas",
    summary: "Revisa el pipeline, los ingresos ganados, la conversión y el rendimiento del equipo por periodo.",
    keywords: ["informes", "reportes", "estadisticas", "kpi", "dashboard", "metricas", "embudo"],
    audience: "Administradores",
    intro: "Los informes reúnen en una sola página la salud de tus ventas. Solo los ven los administradores del espacio de trabajo.",
    steps: [
      { title: "Abre Informes", path: ["Menú lateral", "Informes"], body: "Aparece debajo de «Correos» si eres administrador." },
      { title: "Elige el periodo", body: "Arriba puedes cambiar entre «Este mes», «Este trimestre», «Este año» (por defecto) y «Todo»." },
      {
        title: "Lee los indicadores",
        body: "En la parte superior verás «Pipeline abierto», «Ingresos ganados», «Tasa de éxito», «Valor medio ganado» y «Ciclo medio de venta». Consulta qué significa cada uno en [Qué mide cada indicador](/ayuda/informes/indicadores).",
      },
      {
        title: "Revisa los gráficos",
        body: "«Pipeline por fase», «Embudo de conversión», «Ingresos ganados por mes» (últimos 12 meses), «Oportunidades por origen» y «Tareas».",
      },
      {
        title: "Compara al equipo",
        body: "«Rendimiento por responsable» muestra los resultados de cada comercial y «Actividad por usuario», lo que ha hecho cada uno en los últimos 30 días.",
      },
    ],
    faq: [
      {
        q: "¿Puedo exportar los informes?",
        a: "Los informes no se exportan, pero puedes [exportar a CSV](/ayuda/empresas-y-personas/exportar-csv) las listas de empresas, personas y oportunidades para analizarlas en una hoja de cálculo.",
      },
      { q: "¿Dónde veo lo facturado?", a: "En la cabecera de «Facturación»: «Facturado», «Pendiente de cobro», «Vencido» y «Presupuestos abiertos»." },
    ],
    related: ["informes/indicadores", "oportunidades/prevision"],
  },
  {
    category,
    slug: "indicadores",
    title: "Qué mide cada indicador",
    summary: "Pipeline abierto, valor ponderado, tasa de éxito, ciclo de venta y demás métricas, explicadas.",
    keywords: ["ponderado", "tasa de exito", "ciclo de venta", "probabilidad", "glosario", "metricas"],
    intro: "Estas son las métricas que verás en Informes y en la vista de oportunidades, y cómo se calculan.",
    steps: [
      { title: "Pipeline abierto", body: "Suma del valor de las oportunidades que no están ganadas ni perdidas." },
      {
        title: "Valor ponderado",
        body: "Valor de cada oportunidad multiplicado por su probabilidad. La probabilidad se asigna según la fase (Lead 5 %, Prospección 10 %, Cualificada 30 %, Propuesta enviada 50 %, Negociación 75 %, Ganada 100 %) y puedes cambiarla en cada oportunidad.",
      },
      { title: "Ingresos ganados", body: "Suma del valor de las oportunidades marcadas como ganadas en el periodo." },
      { title: "Tasa de éxito", body: "Porcentaje de oportunidades ganadas sobre las cerradas (ganadas más perdidas)." },
      { title: "Valor medio ganado", body: "Ingresos ganados divididos entre el número de oportunidades ganadas." },
      { title: "Ciclo medio de venta", body: "Días que pasan de media desde que se crea una oportunidad hasta que se gana." },
    ],
    related: ["informes/ver-informes", "oportunidades/prevision"],
  },
];
