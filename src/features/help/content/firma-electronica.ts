import type { HelpArticle } from "../types";

const category = "firma-electronica";

export const FIRMA_ELECTRONICA: HelpArticle[] = [
  {
    category,
    slug: "activar-firma-electronica",
    title: "Activar la firma electrónica con DocuFirma",
    summary: "Crea tu cuenta de DocuFirma desde NotiCRM y empieza con 5 firmas de bienvenida.",
    keywords: ["docufirma", "activar", "firma", "cuenta", "bienvenida"],
    audience: "Administradores",
    requires: "Facturación",
    popular: true,
    intro:
      "La firma electrónica funciona con DocuFirma, un servicio de firma electrónica avanzada con sello de tiempo cualificado. NotiCRM crea la cuenta de DocuFirma de tu empresa por ti; la firma se contrata y se paga directamente a DocuFirma.",
    before: ["Tener instalado el módulo de [Facturación](/ayuda/facturacion/activar-facturacion): solo se firman presupuestos."],
    steps: [
      {
        title: "Abre la firma electrónica",
        path: ["Marketplace", "Firma electrónica DocuFirma", "Activar"],
        body: "En el Marketplace pulsa «Activar» en la tarjeta «Firma electrónica DocuFirma». También puedes ir a «Ajustes» → «Módulos» → «Firma electrónica».",
      },
      {
        title: "Rellena los datos de la cuenta",
        body: "En «Activar firma electrónica» indica el «Email de contacto de la cuenta», tu nombre y apellidos, la «Razón social» y el «NIF / CIF» de tu empresa.",
        tip: "Si ese email ya tiene una cuenta de DocuFirma, NotiCRM te lo avisará: usa otro email para la cuenta de tu espacio de trabajo.",
      },
      {
        title: "Confirma",
        body: "Al activarla verás el aviso **Firma electrónica activada. Tienes 5 firmas de bienvenida.**",
      },
      {
        title: "Activa el Plan Pro para enviar",
        body: "Para enviar documentos a firmar DocuFirma pide su Plan Pro. Mira [Plan Pro, packs de firmas y SMS](/ayuda/firma-electronica/plan-pro-y-packs).",
      },
    ],
    result: "En la página de la firma electrónica verás el panel «Cuenta DocuFirma», con tus firmas y SMS disponibles.",
    related: ["firma-electronica/enviar-a-firmar", "firma-electronica/plan-pro-y-packs"],
  },
  {
    category,
    slug: "enviar-a-firmar",
    title: "Enviar un presupuesto a firmar",
    summary: "Manda el presupuesto por email al firmante, con verificación por SMS opcional y recordatorios automáticos.",
    keywords: ["firmar", "firma", "docufirma", "enviar a firmar", "sms", "firmante", "aceptar presupuesto"],
    requires: "Facturación y Firma electrónica",
    popular: true,
    intro:
      "Puedes enviar a firmar cualquier presupuesto guardado que no esté facturado. El firmante recibe un email de DocuFirma, revisa el documento y lo firma desde el móvil o el ordenador.",
    before: [
      "Tener la [firma electrónica activada](/ayuda/firma-electronica/activar-firma-electronica) con el Plan Pro y firmas disponibles.",
      "Haber guardado los últimos cambios del presupuesto.",
    ],
    steps: [
      {
        title: "Abre el presupuesto y pulsa «Enviar a firmar»",
        body: "Arriba verás el saldo de firmas y SMS de tu cuenta.",
      },
      {
        title: "Elige quién firma",
        body: "En «Contacto» elige el contacto de la oportunidad, una persona de la empresa, su representante legal o «Otro firmante». Revisa nombre, apellidos y email.",
      },
      {
        title: "Añade verificación por SMS (opcional)",
        body: "Escribe el móvil con prefijo (por ejemplo +34600123456) y activa «Verificar con código SMS». El firmante recibirá un código para confirmar su identidad. Gasta un SMS de tu saldo.",
      },
      {
        title: "Ajusta el mensaje, la caducidad y los recordatorios",
        body: "Escribe un «Mensaje» para el firmante, elige en cuántos días «Caduca en» (de 7 a 120) y cada cuánto enviar «Recordatorios» (por defecto, cada 3 días).",
      },
      {
        title: "Envía",
        body: "Pulsa «Enviar a firmar». Verás el aviso **Presupuesto enviado a firmar** y el presupuesto queda bloqueado mientras la firma esté en curso.",
      },
    ],
    result:
      "En el presupuesto aparece el panel «Firma electrónica» con el estado del firmante. Cuando firme, el presupuesto pasa a **Aceptado** y se guardan el PDF firmado y el informe de evidencias. Sigue el proceso en [Seguimiento de una firma](/ayuda/firma-electronica/seguimiento-de-firma).",
    faq: [
      { q: "¿Pueden firmar varias personas?", a: "No: cada envío tiene un único firmante." },
      { q: "¿Puedo firmar una factura?", a: "No, la firma electrónica está disponible para presupuestos." },
      {
        q: "Me dice «Necesitas el Plan Pro de DocuFirma» o «No quedan firmas suficientes»",
        a: "Un administrador debe activar el Plan Pro o comprar un pack desde «Ajustes» → «Módulos» → «Firma electrónica». Si eres administrador, el propio aviso te lleva al pago.",
      },
    ],
    related: ["firma-electronica/firma-presencial", "firma-electronica/seguimiento-de-firma", "facturacion/crear-presupuesto"],
  },
  {
    category,
    slug: "firma-presencial",
    title: "Firmar un presupuesto en persona",
    summary: "Haz que el cliente firme en tu tablet o portátil, sin esperar a que abra un email.",
    keywords: ["presencial", "tablet", "en persona", "firmar ahora", "dispositivo"],
    requires: "Facturación y Firma electrónica",
    intro: "La firma presencial abre la página de firma de DocuFirma en tu propio dispositivo para que el cliente firme en ese momento, por ejemplo al final de una visita.",
    steps: [
      { title: "Abre el presupuesto y pulsa «Enviar a firmar»", body: "Elige al firmante en «Contacto» y revisa sus datos." },
      {
        title: "Activa «Firma presencial (en este dispositivo)»",
        body: "Con esta opción DocuFirma no envía el email al firmante: la firma se hace en tu pantalla.",
      },
      {
        title: "Pulsa «Enviar a firmar»",
        body: "Se abre una pestaña nueva con la página de firma. Pásale el dispositivo al cliente para que revise el documento y firme.",
        tip: "Si cierras la pestaña, vuelve a abrirla con «Abrir firma presencial» en el panel «Firma electrónica» del presupuesto.",
      },
    ],
    result: "Al firmar, el presupuesto se marca como aceptado y se guardan el PDF firmado y el informe de evidencias, igual que en la firma por email.",
    related: ["firma-electronica/enviar-a-firmar", "firma-electronica/seguimiento-de-firma"],
  },
  {
    category,
    slug: "seguimiento-de-firma",
    title: "Seguimiento de una firma: recordar, cancelar y documentos firmados",
    summary: "Consulta el estado de cada firma, envía recordatorios y descarga el PDF firmado y el informe de evidencias.",
    keywords: ["estado firma", "recordar", "cancelar firma", "pdf firmado", "evidencias", "verificar", "historial"],
    requires: "Facturación y Firma electrónica",
    intro: "Todo lo relacionado con la firma está en el panel «Firma electrónica» del presupuesto: el estado, las acciones disponibles y los documentos firmados.",
    steps: [
      {
        title: "Consulta el estado",
        body: "Cada firmante aparece como Pendiente, Enviado, Visto, Firmado o Rechazado. El presupuesto muestra una etiqueta como «Enviado a firmar», «Firmado», «Firma rechazada» o «Firma caducada». Pulsa «Actualizar estado» si quieres comprobarlo al momento.",
      },
      {
        title: "Envía un recordatorio",
        body: "Pulsa «Recordar» para reenviar el aviso al firmante. Puedes hacerlo como mucho una vez por hora.",
      },
      {
        title: "Cancela si necesitas cambiar algo",
        body: "Pulsa «Cancelar firma» para anular la solicitud. El presupuesto se desbloquea y puedes editarlo y volver a enviarlo.",
      },
      {
        title: "Descarga los documentos firmados",
        body: "Cuando esté firmado, en el panel tendrás el «PDF firmado» y el «Informe de evidencias». Con «Verificar» puedes comprobar la firma en la web de DocuFirma usando el código de verificación.",
        tip: "Si los documentos tardan en aparecer, pulsa «Recuperar documentos firmados».",
      },
      {
        title: "Revisa el historial",
        body: "«Historial» muestra cada paso de la firma, y «Envíos anteriores» las solicitudes previas del mismo presupuesto.",
      },
    ],
    faq: [
      {
        q: "¿Qué pasa si el cliente rechaza la firma?",
        a: "El presupuesto se marca como rechazado (si tienes activada esa opción en la cuenta DocuFirma) y queda registrado en la actividad de la empresa u oportunidad.",
      },
    ],
    related: ["firma-electronica/enviar-a-firmar", "facturacion/convertir-presupuesto"],
  },
  {
    category,
    slug: "plan-pro-y-packs",
    title: "Plan Pro, packs de firmas y SMS",
    summary: "Activa el Plan Pro de DocuFirma, compra firmas y SMS, y configura la recarga automática.",
    keywords: ["plan pro", "comprar firmas", "packs", "sms", "recarga automatica", "pago docufirma", "desactivar"],
    audience: "Administradores",
    requires: "Firma electrónica",
    intro:
      "DocuFirma cobra directamente su Plan Pro (necesario para enviar documentos) y los packs de firmas y SMS. NotiCRM no cobra ni intermedia estos pagos: solo te muestra el panel de tu cuenta.",
    steps: [
      {
        title: "Abre la cuenta DocuFirma",
        path: ["Ajustes", "Módulos", "Firma electrónica"],
        body: "En el panel «Cuenta DocuFirma» verás si tienes el Plan Pro activo y tus «Firmas disponibles» y «SMS disponibles».",
      },
      {
        title: "Activa el Plan Pro",
        body: "Si aparece «Sin Plan Pro», pulsa «Activar Plan Pro» y completa el pago. Con «Facturas y tarjeta» gestionas después tu método de pago y tus facturas de DocuFirma.",
      },
      {
        title: "Compra firmas o SMS",
        body: "Pulsa «Comprar firmas» o «Comprar SMS», elige un pack y completa el pago en la ventana que se abre.",
      },
      {
        title: "Activa la recarga automática (opcional)",
        body: "En «Recarga automática» activa el tipo que quieras, indica el «Mínimo» a partir del cual recargar y el «Pack» que comprar, y pulsa «Guardar».",
      },
      {
        title: "Decide qué pasa al terminar la firma",
        body: "En «Al terminar la firma» puedes desactivar que el presupuesto se marque como aceptado al firmarse o como rechazado al rechazarse. Las dos opciones vienen activadas.",
      },
    ],
    faq: [
      {
        q: "¿Cómo desactivo la firma electrónica?",
        a: "En «Desactivar módulo», escribe DESACTIVAR y pulsa «Borrar cuenta y desactivar». Ten en cuenta que se borra la cuenta de DocuFirma asociada.",
      },
    ],
    related: ["firma-electronica/activar-firma-electronica", "firma-electronica/enviar-a-firmar"],
  },
];
