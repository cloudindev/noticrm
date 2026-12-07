import type { HelpArticle } from "../types";

const category = "facturacion";

export const FACTURACION: HelpArticle[] = [
  {
    category,
    slug: "activar-facturacion",
    title: "Activar el módulo de Facturación",
    summary: "Instala Facturación desde el Marketplace para emitir facturas, presupuestos y cobros.",
    keywords: ["instalar", "marketplace", "modulo", "billing", "facturas"],
    audience: "Administradores",
    popular: true,
    intro:
      "Facturación es un módulo incluido en tu plan, pero viene desinstalado para que cada equipo decida si lo usa. Al activarlo aparece en el menú lateral y en las fichas de empresas y oportunidades.",
    steps: [
      {
        title: "Abre el Marketplace",
        path: ["Menú lateral", "Marketplace"],
        body: "En la parte inferior del menú lateral pulsa «Marketplace». Solo lo ven los administradores del espacio de trabajo.",
      },
      {
        title: "Instala Facturación",
        body: "Busca la tarjeta «Facturación» y pulsa «Instalar». En unos segundos verás el aviso **Facturación instalada** y la tarjeta mostrará «Abrir» y «Desinstalar».",
      },
      {
        title: "Completa tus datos fiscales",
        body: "Antes de emitir la primera factura necesitas la razón social, el NIF y la dirección de tu empresa. Sigue [Configurar los datos fiscales y la numeración](/ayuda/facturacion/configurar-datos-fiscales).",
      },
    ],
    result: "En el menú lateral aparece la sección «Módulos» con «Facturación», y las empresas y oportunidades tienen una pestaña nueva para sus documentos.",
    faq: [
      {
        q: "¿Qué pasa con mis facturas si desinstalo el módulo?",
        a: "Se conservan. Al desinstalar, NotiCRM oculta el módulo pero no borra ninguna factura ni presupuesto; si lo vuelves a instalar, los recuperas tal cual.",
      },
      {
        q: "Soy miembro y no puedo instalarlo",
        a: "Solo los administradores pueden instalar módulos. Verás el mensaje «Solo administradores pueden instalar»: pídeselo a un administrador de tu espacio de trabajo.",
      },
    ],
    related: ["facturacion/configurar-datos-fiscales", "facturacion/crear-factura", "integraciones/usar-marketplace"],
  },
  {
    category,
    slug: "configurar-datos-fiscales",
    title: "Configurar los datos fiscales y la numeración",
    summary: "Define los datos del emisor, las series, el IVA, el IRPF y la portada por defecto de tus presupuestos.",
    keywords: ["emisor", "nif", "cif", "razon social", "serie", "numeracion", "iva", "irpf", "logo", "iban", "ajustes"],
    audience: "Administradores",
    requires: "Facturación",
    intro:
      "Los ajustes de facturación se aplican a todos los documentos nuevos del espacio de trabajo: quién emite la factura, cómo se numera y qué impuestos y condiciones se proponen por defecto.",
    steps: [
      {
        title: "Abre los ajustes de facturación",
        path: ["Facturación", "Ajustes"],
        body: "Entra en «Facturación» desde el menú lateral y pulsa «Ajustes», arriba a la derecha.",
      },
      {
        title: "Rellena los datos del emisor",
        body: [
          "En la tarjeta «Datos del emisor» completa «Razón social», «NIF / CIF» y «Dirección» (obligatorios para emitir), además de código postal, ciudad, provincia y país.",
          "Si quieres, añade email, teléfono, web e «IBAN» para que aparezcan en el PDF.",
        ],
        tip: "El logo se indica con una dirección web en «Logo (URL)», por ejemplo la del logo de tu web. Debe empezar por https://.",
      },
      {
        title: "Elige las series de numeración",
        body: [
          "En «Numeración e impuestos» define la «Serie facturas», la «Serie rectificativas» y la «Serie presupuestos». Cada serie admite de 1 a 6 letras o números y deben ser distintas entre sí.",
          "La numeración es correlativa por año: con la serie F, la primera factura de 2026 será **F2026-0001**.",
        ],
      },
      {
        title: "Fija impuestos y condiciones por defecto",
        body: "Elige el «IVA por defecto» (21, 10, 4 o 0 %), el «IRPF por defecto» (0, 7, 15 o 19 %), los «Días de vencimiento», la «Forma de pago», la «Validez del presupuesto (días)», el «Pie de factura» y las «Condiciones de presupuesto».",
        tip: "Son solo valores iniciales: en cada documento puedes cambiar el IVA de cada línea o la retención de IRPF.",
      },
      {
        title: "Diseña la portada de los presupuestos",
        body: "En «Portada de presupuesto por defecto» escribe el título, el subtítulo, la imagen (URL), el color y el texto de introducción. La vista previa se actualiza mientras escribes.",
      },
      {
        title: "Guarda",
        body: "Pulsa «Guardar ajustes». Verás el aviso **Ajustes de facturación guardados**.",
      },
    ],
    faq: [
      {
        q: "¿Puedo cambiar la serie cuando ya he emitido facturas?",
        a: "Sí. Las facturas ya emitidas conservan su número; las nuevas se numeran con la serie nueva, empezando por 0001 en el año en curso.",
      },
      {
        q: "No me deja guardar el NIF o el IBAN",
        a: "NotiCRM comprueba que el formato sea válido. Revisa que no falten dígitos y que no haya espacios de más.",
      },
    ],
    related: ["facturacion/crear-factura", "facturacion/crear-presupuesto"],
  },
  {
    category,
    slug: "crear-factura",
    title: "Crear y emitir una factura",
    summary: "Prepara la factura como borrador, revísala y emítela para asignarle su número definitivo.",
    keywords: ["nueva factura", "emitir", "borrador", "conceptos", "lineas", "cliente", "irpf", "iva"],
    requires: "Facturación",
    popular: true,
    intro:
      "Las facturas empiezan como borrador, que puedes modificar o borrar cuando quieras. Al emitirlas reciben su número correlativo y quedan bloqueadas: ya no se pueden modificar ni eliminar.",
    before: ["Tener activado el módulo de [Facturación](/ayuda/facturacion/activar-facturacion).", "Haber completado los [datos fiscales del emisor](/ayuda/facturacion/configurar-datos-fiscales)."],
    steps: [
      {
        title: "Empieza una factura nueva",
        path: ["Facturación", "Nueva factura"],
        body: "En «Facturación» pulsa «Nueva factura». También puedes hacerlo desde la ficha de una empresa: pestaña «Facturas», botón «Factura», y el cliente vendrá ya rellenado.",
      },
      {
        title: "Elige el cliente",
        body: "En la tarjeta «Cliente» pulsa «Elegir empresa del CRM» y búscala por nombre o NIF. Si no está en el CRM, escribe a mano el nombre o razón social, el NIF / CIF y el domicilio.",
        tip: "Para emitir, el cliente necesita nombre, NIF y dirección.",
      },
      {
        title: "Añade los conceptos",
        body: [
          "En «Conceptos» escribe la descripción, la cantidad, el precio, el descuento y el IVA de cada línea. Pulsa «Añadir línea» para sumar más.",
          "Debajo verás la base imponible, el IVA de cada tipo y el total. Si aplicas retención, elígela en «Retención IRPF».",
        ],
      },
      {
        title: "Revisa el pago y las notas",
        body: "En «Pago y notas» ajusta el vencimiento (si lo dejas vacío se usan los días por defecto), la forma de pago y las «Notas en la factura». Las «Notas internas» no aparecen en el documento.",
      },
      {
        title: "Guarda el borrador",
        body: "Pulsa «Guardar borrador». El número aparecerá como «Se asigna al emitir»: todavía puedes cambiar lo que quieras.",
      },
      {
        title: "Emite la factura",
        body: "Cuando esté lista, pulsa «Emitir factura» y confirma. Se asigna el número definitivo de la serie y la factura queda registrada en el registro encadenado.",
        warning: "Una factura emitida no se puede modificar ni eliminar. Para corregirla tendrás que hacer una [factura rectificativa](/ayuda/facturacion/factura-rectificativa).",
      },
    ],
    result:
      "La factura pasa a estado **Emitida**. Desde aquí puedes [enviarla por email](/ayuda/facturacion/enviar-por-email), descargar el PDF y [registrar los cobros](/ayuda/facturacion/registrar-cobro).",
    faq: [
      {
        q: "Me sale «Faltan los datos fiscales del emisor»",
        a: "Pulsa «Completar ajustes» y rellena la razón social, el NIF y la dirección de tu empresa en los ajustes de facturación.",
      },
      {
        q: "¿Puedo reutilizar una factura anterior?",
        a: "Sí: abre la factura, pulsa el menú «⋯» y elige «Duplicar». Se crea un borrador nuevo con los mismos datos.",
      },
    ],
    related: ["facturacion/registrar-cobro", "facturacion/enviar-por-email", "facturacion/factura-rectificativa"],
  },
  {
    category,
    slug: "crear-presupuesto",
    title: "Crear un presupuesto con portada",
    summary: "Prepara un presupuesto vinculado a una oportunidad, con condiciones, validez y una portada a tu medida.",
    keywords: ["presupuesto", "oferta", "cotizacion", "portada", "validez", "condiciones"],
    requires: "Facturación",
    popular: true,
    intro:
      "Los presupuestos se crean igual que las facturas, pero no tienen numeración fiscal bloqueante: puedes editarlos mientras estén en borrador, enviados o rechazados. Si los vinculas a una oportunidad, aparecerán en su ficha.",
    steps: [
      {
        title: "Crea el presupuesto",
        path: ["Facturación", "Nuevo presupuesto"],
        body: "Pulsa «Nuevo presupuesto» en Facturación, o entra en una oportunidad y, en la pestaña «Presupuestos y facturas», pulsa «Nuevo presupuesto». Desde la oportunidad se rellenan solos el cliente, el concepto y el importe.",
      },
      {
        title: "Elige cliente y oportunidad",
        body: "Selecciona la empresa en «Elegir empresa del CRM» y, en «Oportunidad», la venta a la que corresponde (o «Sin oportunidad»).",
      },
      {
        title: "Añade los conceptos",
        body: "Rellena las líneas en «Conceptos» con descripción, cantidad, precio, descuento e IVA. Usa «Añadir línea» para cada partida.",
      },
      {
        title: "Define las condiciones",
        body: "En «Condiciones» indica «Válido hasta», la forma de pago, las condiciones del presupuesto y las notas para el cliente. Las notas internas solo las ve tu equipo.",
      },
      {
        title: "Personaliza la portada",
        body: "En la tarjeta «Portada» activa «Mostrar portada» y ajusta el título, el subtítulo, la imagen, el color y el texto de introducción. Por defecto se usa la portada de los ajustes de facturación.",
      },
      {
        title: "Guarda el presupuesto",
        body: "Pulsa «Crear presupuesto». Queda en estado **Borrador** y recibe su número de la serie de presupuestos.",
      },
    ],
    result:
      "Ya puedes [enviarlo por email](/ayuda/facturacion/enviar-por-email), [mandarlo a firmar](/ayuda/firma-electronica/enviar-a-firmar) o marcarlo como enviado, aceptado o rechazado desde el menú «⋯».",
    faq: [
      {
        q: "¿Cómo cambio el estado de un presupuesto?",
        a: "En el menú «⋯» del presupuesto tienes «Marcar como enviado», «Marcar como aceptado», «Marcar como rechazado» y «Volver a borrador». Si lo firmas con DocuFirma, el estado cambia solo.",
      },
      {
        q: "¿Puedo editar un presupuesto ya enviado?",
        a: "Sí, mientras esté enviado o rechazado. No se puede editar mientras tenga una firma en curso ni después de convertirlo en factura.",
      },
    ],
    related: ["facturacion/convertir-presupuesto", "firma-electronica/enviar-a-firmar", "oportunidades/crear-oportunidad"],
  },
  {
    category,
    slug: "convertir-presupuesto",
    title: "Convertir un presupuesto en factura",
    summary: "Genera la factura a partir de un presupuesto aceptado, sin volver a escribir los conceptos.",
    keywords: ["facturar presupuesto", "convertir", "aceptado"],
    requires: "Facturación",
    intro: "Cuando el cliente acepta un presupuesto, NotiCRM crea la factura con el mismo cliente y los mismos conceptos. El presupuesto queda marcado como facturado y ambos documentos quedan enlazados.",
    steps: [
      {
        title: "Abre el presupuesto",
        path: ["Facturación", "Presupuestos"],
        body: "En Facturación, pestaña «Presupuestos», abre el presupuesto. Puedes filtrar por «Aceptado» para encontrarlo antes.",
      },
      {
        title: "Pulsa «Convertir en factura»",
        body: "Se crea una factura en borrador y verás el aviso **Factura creada a partir del presupuesto**. El presupuesto pasa a **Facturado**.",
      },
      {
        title: "Revisa y emite",
        body: "Comprueba la factura, ajusta el vencimiento o la forma de pago si hace falta y pulsa «Emitir factura».",
      },
    ],
    result: "En la tarjeta «Documentos relacionados» verás el presupuesto, su factura y, si las hubiera, las rectificativas.",
    faq: [
      {
        q: "No me aparece «Convertir en factura»",
        a: "No está disponible en presupuestos rechazados ni en los que ya se han facturado.",
      },
    ],
    related: ["facturacion/crear-factura", "facturacion/registrar-cobro"],
  },
  {
    category,
    slug: "registrar-cobro",
    title: "Registrar el cobro de una factura",
    summary: "Anota pagos totales o parciales para saber qué está cobrado, pendiente o vencido.",
    keywords: ["cobro", "pago", "pagada", "cobrada", "pendiente", "vencida", "parcial"],
    requires: "Facturación",
    intro: "Registrar los cobros mantiene al día los indicadores de Facturación («Pendiente de cobro», «Vencido») y el estado de cada factura.",
    steps: [
      {
        title: "Abre la factura emitida",
        body: "Los cobros solo se registran en facturas emitidas. Abre la factura desde Facturación o desde la ficha de la empresa.",
      },
      {
        title: "Pulsa «Registrar cobro»",
        body: "En la tarjeta «Cobros» pulsa «Registrar cobro». El importe viene relleno con lo que queda pendiente.",
      },
      {
        title: "Indica importe, fecha y método",
        body: "Cambia el importe si es un pago parcial, elige la fecha y el método de pago y pulsa «Guardar cobro».",
      },
    ],
    result:
      "Cuando la suma de cobros cubre el total, la factura pasa a **Cobrada**. En el resumen verás lo cobrado y lo pendiente.",
    faq: [
      { q: "Me he equivocado con un cobro", a: "Elimínalo desde la tarjeta «Cobros» y vuelve a registrarlo. Si la factura estaba cobrada, vuelve a «Emitida»." },
      { q: "¿Puedo registrar más dinero del que se debe?", a: "No: el importe no puede superar lo pendiente de la factura." },
    ],
    related: ["facturacion/crear-factura", "informes/ver-informes"],
  },
  {
    category,
    slug: "factura-rectificativa",
    title: "Hacer una factura rectificativa o anular una factura",
    summary: "Corrige o anula una factura emitida con una rectificativa, total o parcial.",
    keywords: ["rectificativa", "anular", "abono", "devolucion", "corregir factura", "error"],
    requires: "Facturación",
    intro:
      "Una factura emitida no se puede modificar. Para corregirla o anularla se emite una factura rectificativa, con su propia serie, que resta importes de la original.",
    steps: [
      {
        title: "Abre la factura que quieres corregir",
        body: "Debe estar emitida o cobrada. Pulsa «Rectificar / anular».",
      },
      {
        title: "Indica el motivo",
        body: "Elige un motivo («Anulación de la factura», «Error en los datos del destinatario», «Error en importes o tipos impositivos» o «Devolución de mercancía / descuento posterior») y completa el campo «Motivo». Pulsa «Crear rectificativa».",
      },
      {
        title: "Ajusta las líneas si es una corrección parcial",
        body: "Se crea un borrador con todas las líneas en negativo, es decir, una anulación completa. Si solo quieres corregir una parte, edita las líneas para dejar únicamente la diferencia.",
      },
      {
        title: "Emite la rectificativa",
        body: "Pulsa «Emitir factura» para asignarle su número de la serie de rectificativas.",
      },
    ],
    result: "Si las rectificativas dejan la factura original a cero, esta pasa a **Anulada**. Todas quedan enlazadas en «Documentos relacionados».",
    related: ["facturacion/crear-factura", "facturacion/registro-encadenado"],
  },
  {
    category,
    slug: "enviar-por-email",
    title: "Enviar una factura o un presupuesto por email",
    summary: "Envía el documento al cliente desde NotiCRM, con el PDF adjunto si lo necesitas.",
    keywords: ["enviar factura", "email", "pdf", "adjuntar", "descargar pdf", "imprimir"],
    requires: "Facturación",
    intro: "Puedes enviar presupuestos en cualquier momento y facturas una vez emitidas. El envío queda registrado en Correos y en la ficha del cliente.",
    steps: [
      {
        title: "Pulsa «Enviar»",
        body: "Abre el documento y pulsa «Enviar». Si es una factura en borrador, primero tendrás que emitirla.",
      },
      {
        title: "Revisa el destinatario y el mensaje",
        body: "En «Enviar por email» comprueba «Para», «Asunto» y «Mensaje». El mensaje incluye un enlace al documento, pero ese enlace requiere iniciar sesión en NotiCRM.",
      },
      {
        title: "Adjunta el PDF",
        body: "Marca «Adjuntar el PDF» para que el cliente reciba el documento aunque no tenga acceso al CRM. Viene desmarcado por defecto.",
        tip: "Casi siempre querrás adjuntar el PDF: tus clientes no suelen tener usuario en tu CRM.",
      },
      {
        title: "Envía",
        body: "Pulsa «Enviar». Si ya lo has mandado por otra vía, usa «Solo registrar envío» para dejar constancia sin enviar nada.",
      },
    ],
    result: "Un presupuesto en borrador pasa a **Enviado**. El email aparece en Correos y en la línea de tiempo del cliente.",
    faq: [
      {
        q: "¿Cómo descargo el PDF?",
        a: "En el menú «⋯» del documento elige «Descargar PDF». El botón «PDF» abre además una vista de impresión desde la que puedes imprimir o guardar.",
      },
    ],
    related: ["correos/enviar-email", "facturacion/crear-factura"],
  },
  {
    category,
    slug: "registro-encadenado",
    title: "Qué es el registro encadenado de facturas",
    summary: "Cada factura emitida guarda una huella SHA-256 enlazada con la anterior para que no se pueda alterar.",
    keywords: ["sha-256", "huella", "hash", "verifactu", "inalterable", "aeat"],
    requires: "Facturación",
    intro:
      "Al emitir una factura, NotiCRM calcula una huella digital (SHA-256) de su contenido que incluye la huella de la factura anterior. Así se forma una cadena: cambiar una factura antigua rompería todas las huellas posteriores.",
    steps: [
      {
        title: "Abre una factura emitida",
        body: "Las facturas en borrador todavía no tienen huella; se calcula al emitir.",
      },
      {
        title: "Consulta la tarjeta «Registro encadenado»",
        body: "Verás la «Huella (SHA-256)» de la factura y la «Huella anterior». En la primera factura de la cadena aparece «Primer registro de la cadena».",
      },
      {
        title: "Compruébalo en el PDF",
        body: "El pie del PDF incluye «Registro de facturación encadenado» con la huella de la factura.",
      },
    ],
    faq: [
      {
        q: "¿NotiCRM envía mis facturas a la AEAT (VeriFactu)?",
        a: "No. El registro encadenado sigue el estilo de VeriFactu para garantizar que las facturas no se alteran, pero NotiCRM no envía registros a la AEAT ni es un sistema certificado VeriFactu.",
      },
    ],
    related: ["facturacion/crear-factura", "facturacion/factura-rectificativa"],
  },
];
