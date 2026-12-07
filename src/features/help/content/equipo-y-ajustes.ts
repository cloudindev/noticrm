import { MIN_SEAT_PRICE, PLAN } from "@/features/billing/plans";
import type { HelpArticle } from "../types";

const category = "equipo-y-ajustes";

export const EQUIPO_Y_AJUSTES: HelpArticle[] = [
  {
    category,
    slug: "invitar-miembros",
    title: "Invitar a tu equipo",
    summary: "Envía invitaciones por email y elige el rol y los permisos de cada persona.",
    keywords: ["invitar", "usuarios", "miembros", "equipo", "compañeros", "añadir usuario"],
    audience: "Administradores",
    popular: true,
    intro: `Cada miembro del espacio de trabajo es un usuario del plan (de ${PLAN.price} € a ${MIN_SEAT_PRICE} € al mes + IVA, según el tamaño del equipo). Durante la prueba gratuita puedes invitar a quien quieras.`,
    steps: [
      { title: "Abre Miembros", path: ["Ajustes", "Miembros"], body: "Pulsa «Invitar miembro»." },
      { title: "Escribe su email", body: "Indica el «Correo electrónico» de la persona." },
      {
        title: "Elige el rol",
        body: "En «Rol en el espacio de trabajo» elige «Administrador», «Miembro» o «Solo lectura». Mira qué puede hacer cada uno en [Roles y permisos](/ayuda/equipo-y-ajustes/roles-y-permisos).",
      },
      {
        title: "Ajusta los permisos",
        body: "Para administradores, pulsa «Enviar invitación». Para el resto, pulsa «Siguiente: permisos» y elige su visibilidad, las secciones a las que accede y las acciones que puede hacer.",
      },
      { title: "Envía", body: "Pulsa «Enviar invitación». Recibirá un email con un enlace para unirse." },
    ],
    result: "La invitación aparece en «Invitaciones pendientes» hasta que la acepte.",
    faq: [
      { q: "La invitación ha caducado", a: "Las invitaciones duran 14 días. En su menú «⋮» pulsa «Reenviar invitación» para renovarla, o «Cancelar invitación»." },
      { q: "La persona no puede usar el enlace", a: "El enlace solo funciona con el email al que se envió. Debe iniciar sesión o crear la cuenta con ese email." },
    ],
    related: ["equipo-y-ajustes/roles-y-permisos", "equipo-y-ajustes/aceptar-invitacion"],
  },
  {
    category,
    slug: "roles-y-permisos",
    title: "Roles y permisos",
    summary: "Qué puede hacer cada rol y cómo limitar secciones, acciones y visibilidad por persona.",
    keywords: ["roles", "permisos", "administrador", "miembro", "solo lectura", "propietario", "visibilidad", "acceso"],
    audience: "Administradores",
    intro: "Los permisos se ajustan por persona. Los botones de las acciones que alguien no puede hacer simplemente no le aparecen.",
    steps: [
      {
        title: "Propietario y Administrador",
        body: "Acceden a todo: Informes, Marketplace, ajustes del espacio de trabajo, miembros y suscripción. Solo un propietario puede nombrar a otro propietario o eliminar el espacio de trabajo.",
      },
      {
        title: "Miembro",
        body: "Usa el CRM con los permisos que le des: «Visibilidad» («Todos los registros» o «Solo los suyos»), «Secciones» (Empresas, Personas, Oportunidades, Tareas) y «Acciones» («Crear registros», «Editar registros», «Borrar registros», «Exportar a CSV»).",
      },
      { title: "Solo lectura", body: "Puede consultar las secciones permitidas, pero nunca crear, editar ni borrar." },
      {
        title: "Cambia los permisos de alguien",
        path: ["Ajustes", "Miembros"],
        body: "En el menú «⋮» de la persona elige «Editar rol y permisos», haz los cambios y pulsa «Guardar cambios».",
      },
    ],
    faq: [
      { q: "¿Qué significa «Solo los suyos»?", a: "La persona solo ve los registros en los que es la responsable. Al exportar, solo descarga esos registros." },
      { q: "¿Puedo cambiar mi propio rol?", a: "No, otro administrador debe hacerlo. El espacio de trabajo siempre necesita al menos un propietario." },
    ],
    related: ["equipo-y-ajustes/invitar-miembros", "equipo-y-ajustes/revocar-acceso"],
  },
  {
    category,
    slug: "aceptar-invitacion",
    title: "Aceptar una invitación a un espacio de trabajo",
    summary: "Únete al espacio de trabajo de tu empresa desde el enlace que te han enviado.",
    keywords: ["invitacion", "unirme", "aceptar", "enlace"],
    intro: "Cuando te invitan, recibes un email con un enlace a la página «Únete a…».",
    steps: [
      { title: "Abre el enlace del email", body: "Funciona durante 14 días y solo con el email al que se envió." },
      {
        title: "Entra con la cuenta correcta",
        body: "Si no tienes cuenta, pulsa «Crear cuenta». Si ya tienes, pulsa «Iniciar sesión para unirme». Si has entrado con otro email, pulsa «Cerrar sesión y cambiar de cuenta».",
      },
      { title: "Acepta", body: "Pulsa «Aceptar invitación» y entrarás directamente en el espacio de trabajo." },
    ],
    related: ["primeros-pasos/moverte-por-noticrm", "cuenta-y-suscripcion/recuperar-contrasena"],
  },
  {
    category,
    slug: "revocar-acceso",
    title: "Quitar el acceso a un miembro",
    summary: "Da de baja a alguien del espacio de trabajo sin perder sus registros.",
    keywords: ["revocar", "quitar usuario", "baja", "eliminar miembro", "despedir"],
    audience: "Administradores",
    intro: "Al revocar el acceso, la persona deja de poder entrar en el espacio de trabajo. Sus empresas, oportunidades y tareas se conservan.",
    steps: [
      { title: "Abre Miembros", path: ["Ajustes", "Miembros"], body: "Busca a la persona por nombre o email." },
      { title: "Revoca el acceso", body: "En su menú «⋮» elige «Revocar acceso» y confirma." },
    ],
    result: "El número de usuarios de tu suscripción se ajusta automáticamente, con el prorrateo correspondiente.",
    faq: [{ q: "No puedo revocar a alguien", a: "Los propietarios no se pueden revocar. Cambia antes su rol desde «Editar rol y permisos»." }],
    related: ["equipo-y-ajustes/roles-y-permisos", "cuenta-y-suscripcion/suscripcion"],
  },
  {
    category,
    slug: "ajustes-generales",
    title: "Cambiar el nombre y el logo del espacio de trabajo",
    summary: "Personaliza cómo se ve tu espacio de trabajo en el menú lateral.",
    keywords: ["logo", "nombre", "ajustes generales", "personalizar", "url", "identificador"],
    audience: "Administradores",
    intro: "Los ajustes generales afectan a todo el equipo.",
    steps: [
      { title: "Abre los ajustes generales", path: ["Ajustes", "General"], body: "También desde el menú del espacio de trabajo → «Ajustes del espacio»." },
      { title: "Sube el logo", body: "En «Logo del espacio» pulsa «Subir imagen» (hasta 5 MB). Puedes cambiarlo o eliminarlo cuando quieras." },
      { title: "Cambia el nombre", body: "Edita «Nombre» y pulsa «Guardar cambios»." },
    ],
    faq: [
      { q: "¿Puedo cambiar la URL del espacio de trabajo?", a: "No. El «Identificador (URL)» se elige al crear el espacio de trabajo y es permanente; puedes copiarlo con el icono de copiar." },
    ],
    related: ["equipo-y-ajustes/crear-otro-espacio", "empresas-y-personas/exportar-csv"],
  },
  {
    category,
    slug: "crear-otro-espacio",
    title: "Crear otro espacio de trabajo",
    summary: "Separa los datos de otra empresa o línea de negocio en un espacio de trabajo independiente.",
    keywords: ["nuevo espacio", "otra empresa", "multiempresa", "workspace", "cambiar de espacio"],
    intro: "Cada espacio de trabajo tiene sus propios datos, miembros y suscripción. Puedes pertenecer a varios y cambiar entre ellos.",
    steps: [
      {
        title: "Abre el menú del espacio de trabajo",
        body: "Pulsa en el nombre del espacio de trabajo, arriba a la izquierda, y elige «Crear espacio de trabajo».",
      },
      {
        title: "Configúralo",
        body: "Sube el logo, escribe el nombre de la empresa, elige la dirección (URL) y el país, y pulsa «Crear espacio de trabajo».",
      },
      { title: "Invita al equipo", body: "Invita a quien necesites o pulsa «Continuar sin invitar»." },
    ],
    result: `El nuevo espacio de trabajo empieza su propia prueba gratuita. Para volver al anterior, elígelo en el mismo menú.`,
    related: ["primeros-pasos/crear-cuenta", "equipo-y-ajustes/eliminar-espacio"],
  },
  {
    category,
    slug: "eliminar-espacio",
    title: "Eliminar un espacio de trabajo",
    summary: "Borra definitivamente un espacio de trabajo y cancela su suscripción.",
    keywords: ["eliminar espacio", "borrar cuenta", "cerrar cuenta", "darse de baja", "zona de peligro"],
    audience: "Propietarios",
    intro: "Eliminar un espacio de trabajo borra todos sus datos y cancela su suscripción al momento. Solo el propietario puede hacerlo.",
    before: ["Descargar tus datos desde «Ajustes» → «General» → «Exportar datos» si quieres conservarlos."],
    steps: [
      { title: "Abre la zona de peligro", path: ["Ajustes", "General", "Zona de peligro"], body: "Pulsa «Eliminar espacio»." },
      {
        title: "Confirma el nombre",
        body: "Escribe el nombre exacto del espacio de trabajo y pulsa «Eliminar permanentemente».",
        warning: "Se borran todos los datos del espacio de trabajo y se cancela su suscripción. No se puede deshacer.",
      },
    ],
    result: "Pasarás a otro de tus espacios de trabajo o, si no tienes más, a crear uno nuevo.",
    faq: [{ q: "¿Se puede deshacer?", a: "No. Los datos se eliminan de forma permanente." }],
    related: ["empresas-y-personas/exportar-csv", "cuenta-y-suscripcion/suscripcion"],
  },
];
