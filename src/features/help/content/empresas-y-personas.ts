import type { HelpArticle } from "../types";

const category = "empresas-y-personas";

export const EMPRESAS_Y_PERSONAS: HelpArticle[] = [
  {
    category,
    slug: "crear-empresa",
    title: "Crear una empresa",
    summary: "Da de alta un cliente con sus datos fiscales y direcciones, o un autónomo como persona física.",
    keywords: ["nueva empresa", "cliente", "alta", "autonomo", "persona fisica", "cif", "razon social"],
    popular: true,
    intro: "Las empresas son el centro de tu CRM: de ellas cuelgan sus contactos, oportunidades, documentos y facturas.",
    steps: [
      { title: "Abre el formulario", path: ["Empresas", "Nueva empresa"], body: "En «Empresas» pulsa «Nueva empresa»." },
      {
        title: "Elige el tipo de registro",
        body: "Selecciona «Empresa», o «Persona Física» si es un autónomo o un particular al que vas a facturar.",
      },
      {
        title: "Completa la identificación fiscal",
        body: "Escribe el «Nombre Comercial» (obligatorio), la «Razón Social» y el «CIF / NIF», además del email, el teléfono y la web. Mientras escribes el nombre, NotiCRM te sugiere empresas conocidas: al elegir una se rellenan la web y el logo.",
      },
      {
        title: "Añade las direcciones",
        body: "En «Dirección Fiscal» completa dirección, ciudad, código postal, país y provincia. Si la dirección donde trabaja es distinta, desactiva «Usar misma dirección fiscal» y escríbela.",
      },
      { title: "Guarda", body: "Pulsa «Crear Registro»." },
    ],
    result: "Se abre la ficha de la empresa, desde donde puedes añadir contactos, oportunidades, notas, tareas y documentos.",
    faq: [
      {
        q: "¿Puedo clasificar mis empresas?",
        a: "Sí, con los tipos de empresa (por ejemplo Cliente, Proveedor o Distribuidor). Mira [Clasificar empresas por tipos](/ayuda/empresas-y-personas/tipos-de-empresa).",
      },
    ],
    related: ["empresas-y-personas/crear-persona", "empresas-y-personas/editar-ficha", "empresas-y-personas/importar-csv"],
  },
  {
    category,
    slug: "crear-persona",
    title: "Añadir una persona de contacto",
    summary: "Crea un contacto y vincúlalo a su empresa para tener a todos los interlocutores en un sitio.",
    keywords: ["contacto", "nueva persona", "persona", "interlocutor"],
    popular: true,
    intro: "Las personas son los contactos con los que hablas. Vincularlas a su empresa te permite verlas desde la ficha de la empresa y elegirlas en oportunidades y firmas.",
    steps: [
      {
        title: "Abre el formulario",
        body: "En «Personas» pulsa «Nueva persona». Desde la ficha de una empresa, pulsa «Añadir» en el bloque «Contactos» y la empresa vendrá ya elegida.",
      },
      { title: "Rellena sus datos", body: "Escribe el «Nombre» (obligatorio), los apellidos, el cargo, el email y el teléfono." },
      { title: "Asígnala a su empresa", body: "En «Asignar a Empresa» busca la empresa. Es opcional." },
      { title: "Guarda", body: "Pulsa «Crear Persona»." },
    ],
    related: ["empresas-y-personas/crear-empresa", "correos/enviar-email"],
  },
  {
    category,
    slug: "editar-ficha",
    title: "Editar la ficha de un registro",
    summary: "Cambia cualquier dato desde el panel lateral, sin formularios.",
    keywords: ["editar", "modificar", "cambiar datos", "ficha", "responsable", "panel lateral"],
    intro: "Las fichas de empresas, personas y oportunidades se editan directamente: haces clic en un dato, lo cambias y listo.",
    steps: [
      { title: "Abre el registro", body: "Haz clic en él desde su lista o búscalo con [[⌘]] + [[K]]." },
      {
        title: "Haz clic en el valor",
        body: "En el panel de la derecha, los datos se agrupan en bloques como «Registro», «Negocio», «Fiscal» o «Dirección». Haz clic en un valor, o en «Añadir…» si está vacío.",
      },
      { title: "Guarda o cancela", body: "Pulsa [[Intro]] para guardar o [[Esc]] para cancelar. La «Descripción» se edita directamente en la pestaña «Resumen»." },
      {
        title: "Usa los atajos de la cabecera",
        body: "Arriba tienes «Email» para escribirle, el icono «Copiar enlace» para compartir la ficha con tu equipo y las flechas para pasar al registro anterior o siguiente de la lista.",
      },
    ],
    faq: [{ q: "En el móvil no veo el panel lateral", a: "En pantallas pequeñas los datos están en la pestaña «Detalles»." }],
    related: ["empresas-y-personas/eliminar-registros", "tareas-y-actividad/notas"],
  },
  {
    category,
    slug: "tipos-de-empresa",
    title: "Clasificar empresas por tipos",
    summary: "Crea tipos y subtipos con color (Cliente, Proveedor, Distribuidor…) para ordenar tus empresas.",
    keywords: ["tipo", "subtipo", "categoria", "etiqueta", "clasificar", "segmentar"],
    audience: "Administradores",
    intro: "Los tipos de empresa te permiten etiquetar cada empresa y filtrar por ellos en la lista.",
    steps: [
      { title: "Abre los tipos de empresa", path: ["Ajustes", "Tipos de empresa"], body: "Solo los administradores pueden editarlos." },
      { title: "Crea un tipo", body: "Escribe el nombre en «Nuevo tipo (p. ej. Distribuidor)» y pulsa «Añadir»." },
      { title: "Añade subtipos", body: "Dentro de un tipo, usa «Nuevo subtipo» para concretar, por ejemplo Cliente / Arquitectos." },
      { title: "Ordénalos y dales color", body: "Usa «Subir» y «Bajar», elige un «Color» o haz clic en el nombre para renombrarlo." },
      { title: "Asígnalos", body: "En la ficha de cada empresa elige su «Tipo». En la lista, usa «Filtrar» por tipo." },
    ],
    related: ["empresas-y-personas/crear-empresa", "empresas-y-personas/filtrar-y-ordenar"],
  },
  {
    category,
    slug: "filtrar-y-ordenar",
    title: "Filtrar, ordenar y personalizar las listas",
    summary: "Busca, combina filtros, ordena por columnas y elige qué columnas ver.",
    keywords: ["filtro", "ordenar", "columnas", "lista", "tabla", "vista"],
    intro: "Las listas de Empresas, Personas y Oportunidades (vista Tabla) funcionan igual.",
    steps: [
      { title: "Busca", body: "El cuadro «Buscar…» filtra las filas por cualquier columna." },
      {
        title: "Añade filtros",
        body: "Pulsa «Filtrar», elige una columna y una condición («contiene», «es», «no es», «está vacío» o «no está vacío») y el valor. Puedes añadir varios: se aplican todos a la vez.",
      },
      { title: "Ordena", body: "Haz clic en la cabecera de una columna: ascendente, descendente y sin orden." },
      {
        title: "Elige las columnas",
        body: "En «Columnas» muestra u oculta columnas y arrástralas para cambiar el orden (también puedes arrastrar las cabeceras). «Restablecer columnas» vuelve al diseño original.",
      },
    ],
    faq: [
      { q: "¿Se guardan mis filtros?", a: "Las columnas y su orden se recuerdan en tu navegador. La búsqueda, los filtros y el orden se reinician al recargar la página." },
    ],
    related: ["empresas-y-personas/exportar-csv", "empresas-y-personas/eliminar-registros"],
  },
  {
    category,
    slug: "importar-csv",
    title: "Importar empresas, personas u oportunidades desde CSV",
    summary: "Trae tus datos de una hoja de cálculo u otro CRM en un archivo CSV.",
    keywords: ["importar", "csv", "excel", "migrar", "hoja de calculo", "carga masiva"],
    popular: true,
    intro: "Puedes importar hasta 5.000 filas de una vez desde un archivo CSV con fila de cabecera, separado por comas o por punto y coma.",
    before: [
      "Guardar tu hoja de cálculo como CSV (en Excel: «Guardar como» → «CSV UTF-8»).",
      "Que la primera fila tenga los nombres de las columnas.",
    ],
    steps: [
      { title: "Abre la importación", body: "En «Empresas», «Personas» u «Oportunidades» pulsa «Importar»." },
      {
        title: "Prepara las columnas",
        body: [
          "NotiCRM reconoce las columnas por su nombre:",
          "**Empresas:** nombre, tipo, web, email, teléfono, sector, ciudad, país, cif, descripción…",
          "**Personas:** nombre, apellidos, email, teléfono, cargo, empresa, ciudad, linkedin…",
          "**Oportunidades:** nombre, valor, fase, empresa, origen, cierre previsto, descripción…",
        ],
        tip: "En «tipo» puedes indicar varios separados por punto y coma, por ejemplo «Cliente / Arquitectos; Proveedor».",
      },
      { title: "Sube el archivo", body: "Pulsa «Selecciona un archivo .csv» y revisa la vista previa de las primeras filas. Si te has equivocado, pulsa «Cambiar archivo»." },
      { title: "Importa", body: "Pulsa «Importar N filas»." },
    ],
    result: "Los registros aparecen en la lista con tu usuario como responsable. Si una persona u oportunidad indica una empresa que no existe, se crea automáticamente.",
    faq: [
      { q: "¿Detecta duplicados?", a: "No: si importas una empresa que ya existe, tendrás dos. Revisa tu archivo antes de importar." },
      { q: "Algunas filas no se han importado", a: "Las filas sin nombre se omiten. Si un email no es válido, la fila se importa sin ese email." },
    ],
    related: ["empresas-y-personas/exportar-csv", "empresas-y-personas/crear-empresa"],
  },
  {
    category,
    slug: "exportar-csv",
    title: "Exportar tus datos a CSV",
    summary: "Descarga empresas, personas u oportunidades, completas o solo las filtradas o seleccionadas.",
    keywords: ["exportar", "descargar", "csv", "excel", "copia", "backup"],
    intro: "Tus datos son tuyos: puedes descargarlos cuando quieras para analizarlos o guardarlos.",
    steps: [
      { title: "Filtra o selecciona (opcional)", body: "En la lista, aplica filtros o marca las filas que quieras. Si no, se exportan todas las visibles." },
      { title: "Pulsa «Exportar»", body: "Se descarga un CSV, por ejemplo empresas-2026-12-07.csv, con todas las columnas en el orden actual (también las ocultas)." },
      {
        title: "O exporta todo desde los ajustes",
        path: ["Ajustes", "General", "Exportar datos"],
        body: "Pulsa «Descargar CSV» en Empresas, Personas u Oportunidades para descargar la sección completa.",
      },
    ],
    faq: [
      { q: "No me aparece el botón «Exportar»", a: "Necesitas el permiso «Exportar a CSV». Pídeselo a un administrador." },
      { q: "¿Puedo exportar las tareas?", a: "Por ahora no." },
    ],
    related: ["empresas-y-personas/importar-csv", "equipo-y-ajustes/roles-y-permisos"],
  },
  {
    category,
    slug: "eliminar-registros",
    title: "Eliminar registros",
    summary: "Borra uno o varios registros y entiende qué pasa con sus datos relacionados.",
    keywords: ["borrar", "eliminar", "suprimir", "varios", "masivo"],
    intro: "Eliminar es definitivo, así que NotiCRM siempre te pide confirmación.",
    steps: [
      { title: "Un registro", body: "Abre la ficha y pulsa el icono «Eliminar» de la cabecera. Confirma en el aviso." },
      {
        title: "Varios a la vez",
        body: "En la lista (en Oportunidades, vista «Tabla»), marca las casillas de las filas o la de la cabecera para seleccionar todas. Pulsa «Eliminar» y confirma.",
      },
    ],
    faq: [
      {
        q: "¿Qué se borra con el registro?",
        a: "Sus notas y su actividad, y los documentos de las empresas y oportunidades. Las tareas vinculadas se conservan, sin vínculo. Al borrar una empresa, sus personas y oportunidades se conservan, desvinculadas.",
      },
      { q: "¿Puedo recuperar un registro borrado?", a: "No, la eliminación no se puede deshacer." },
    ],
    related: ["empresas-y-personas/exportar-csv"],
  },
];
