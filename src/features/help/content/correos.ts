import type { HelpArticle } from "../types";

const category = "correos";

export const CORREOS: HelpArticle[] = [
  {
    category,
    slug: "enviar-email",
    title: "Enviar un email desde NotiCRM",
    summary: "Escribe a un cliente desde Correos o desde su ficha y deja el email registrado en su historial.",
    keywords: ["email", "correo", "enviar", "nuevo email", "escribir"],
    popular: true,
    intro:
      "Los emails que envías desde NotiCRM salen desde la dirección del sistema con tu email como dirección de respuesta, así que el cliente te contesta directamente a ti. Quedan guardados en Correos y en la ficha del registro.",
    steps: [
      {
        title: "Abre el redactor",
        body: "En «Correos» pulsa «Nuevo email». Si lo haces desde una persona u oportunidad, usa el botón «Email» de la parte superior o la pestaña «Emails»: el email quedará vinculado a ese registro.",
      },
      {
        title: "Elige «Enviado / a enviar»",
        body: "Es la opción por defecto para emails que salen de NotiCRM.",
      },
      {
        title: "Escribe el email",
        body: "Rellena «Para», «Asunto» y el mensaje. Si tu espacio de trabajo tiene IA, puedes pedirle que lo redacte: mira [Redactar y responder con IA](/ayuda/correos/redactar-con-ia).",
      },
      {
        title: "Envía",
        body: "Pulsa «Enviar». Si solo quieres dejar constancia de un email que ya enviaste por otra vía, pulsa «Registrar».",
      },
    ],
    result: "El email aparece en Correos con la etiqueta **Enviado** y en la actividad del registro vinculado.",
    faq: [
      {
        q: "¿Puedo conectar mi Gmail u Outlook?",
        a: "Todavía no. La sincronización del buzón está marcada como «Próximamente» en «Ajustes» → «Cuentas de email». Mientras tanto puedes enviar desde NotiCRM y registrar a mano los emails importantes.",
      },
      {
        q: "¿Puedo adjuntar archivos?",
        a: "Desde el redactor no. Para enviar una factura o un presupuesto con el PDF adjunto usa el botón «Enviar» del documento ([ver cómo](/ayuda/facturacion/enviar-por-email)).",
      },
    ],
    related: ["correos/redactar-con-ia", "correos/registrar-email", "facturacion/enviar-por-email"],
  },
  {
    category,
    slug: "redactar-con-ia",
    title: "Redactar y responder emails con IA",
    summary: "Pide a la IA un borrador a partir de unas instrucciones o reescribe el texto que ya tienes.",
    keywords: ["ia", "redactar", "responder con ia", "reescribir", "borrador", "inteligencia artificial"],
    requires: "Asistente de IA configurado",
    intro: "Si tu espacio de trabajo tiene la IA configurada, el redactor de emails incluye un asistente que escribe el borrador por ti usando el contexto del registro.",
    before: ["Que un administrador haya [configurado la IA](/ayuda/asistente-ia/configurar-ia)."],
    steps: [
      { title: "Abre un email nuevo o una respuesta", body: "Pulsa «Nuevo email», o abre un email en Correos y pulsa «Responder con IA»." },
      {
        title: "Escribe la instrucción",
        body: "En el cuadro de instrucciones describe lo que quieres, por ejemplo: «Agradece la reunión y propón una demo el jueves».",
      },
      {
        title: "Genera el borrador",
        body: "Pulsa «Redactar con IA». Si ya hay texto en el mensaje, el botón será «Reescribir con IA» y mejorará lo que has escrito.",
      },
      { title: "Revisa y envía", body: "Edita lo que haga falta y pulsa «Enviar». La IA nunca envía nada por su cuenta." },
    ],
    faq: [{ q: "No veo «Redactar con IA»", a: "Solo aparece en emails salientes y cuando la IA está configurada en el espacio de trabajo." }],
    related: ["correos/enviar-email", "asistente-ia/configurar-ia"],
  },
  {
    category,
    slug: "registrar-email",
    title: "Registrar un email recibido o enviado fuera de NotiCRM",
    summary: "Guarda en el historial del cliente los emails que llegaron a tu buzón.",
    keywords: ["registrar", "recibido", "log", "historial", "guardar email"],
    intro: "Como NotiCRM aún no sincroniza tu buzón, puedes registrar a mano los emails importantes para que todo el equipo los vea en la ficha del cliente.",
    steps: [
      { title: "Abre el redactor desde el registro", body: "En la persona u oportunidad, pestaña «Emails», pulsa «Nuevo email»." },
      { title: "Elige «Recibido»", body: "Cambia el selector de «Enviado / a enviar» a «Recibido». El campo «Para» pasa a ser «Remitente»." },
      { title: "Pega el contenido", body: "Copia el remitente, el asunto y el texto del email original." },
      { title: "Pulsa «Registrar»", body: "El email se guarda sin enviarse a nadie." },
    ],
    result: "Aparece en Correos con la etiqueta **Recibido** y en la actividad del registro.",
    related: ["correos/enviar-email", "correos/buscar-correos"],
  },
  {
    category,
    slug: "buscar-correos",
    title: "Buscar y filtrar en Correos",
    summary: "Encuentra cualquier email por asunto, contenido, dirección o registro vinculado.",
    keywords: ["buscar email", "filtrar", "fallidos", "bandeja"],
    intro: "«Correos» reúne los emails enviados, recibidos y registrados de todo el espacio de trabajo (o solo los tuyos si tu acceso está limitado a tus registros).",
    steps: [
      { title: "Abre Correos", path: ["Menú lateral", "Correos"], body: "Verás los 500 emails más recientes." },
      { title: "Busca", body: "Escribe en «Buscar por asunto, contenido, email o registro…»." },
      { title: "Filtra por tipo", body: "Usa «Todos», «Enviados», «Recibidos» o «Fallidos». Revisa los fallidos para reenviar los que no llegaron." },
      { title: "Abre un email", body: "Desde el detalle puedes «Responder», «Responder con IA» o eliminarlo con el icono de papelera si tienes permiso de borrado." },
    ],
    related: ["correos/enviar-email"],
  },
];
