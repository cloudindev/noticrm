import { MIN_SEAT_PRICE, PLAN, PRICE_TIERS, TRIAL_DAYS, tierLabel } from "@/features/billing/plans";

const TIERS_TEXT = PRICE_TIERS.map((t, i) => `${tierLabel(i)}: ${t.price} €`).join(" · ");
import type { HelpArticle } from "../types";

const category = "cuenta-y-suscripcion";

export const CUENTA_Y_SUSCRIPCION: HelpArticle[] = [
  {
    category,
    slug: "editar-perfil",
    title: "Editar tu perfil",
    summary: "Cambia tu nombre, tu foto, tu email de acceso y la apariencia de NotiCRM.",
    keywords: ["perfil", "foto", "avatar", "nombre", "email", "modo oscuro", "apariencia"],
    intro: "Tu perfil es el mismo en todos los espacios de trabajo a los que perteneces.",
    steps: [
      { title: "Abre tu perfil", path: ["Menú de usuario", "Mi perfil"], body: "Pulsa en tu nombre, abajo del menú lateral." },
      { title: "Cambia tu foto", body: "Pulsa en tu avatar o en «Subir imagen». Acepta PNG, JPG, GIF o WebP de hasta 5 MB." },
      {
        title: "Edita tu nombre o email",
        body: "Cambia «Nombre completo» o «Correo electrónico» y pulsa «Guardar cambios». Para cambiar el email te pediremos tu contraseña actual.",
      },
      { title: "Elige la apariencia", body: "En el menú de usuario, «Apariencia» te deja elegir «Claro», «Oscuro» o «Sistema»." },
    ],
    related: ["cuenta-y-suscripcion/cambiar-contrasena"],
  },
  {
    category,
    slug: "cambiar-contrasena",
    title: "Cambiar tu contraseña",
    summary: "Actualiza tu contraseña y cierra la sesión en tus otros dispositivos.",
    keywords: ["contraseña", "password", "seguridad", "cambiar clave"],
    intro: "Al cambiar la contraseña se cierra tu sesión en el resto de dispositivos.",
    steps: [
      { title: "Abre tu perfil", path: ["Menú de usuario", "Mi perfil"], body: "Baja hasta «Cambiar contraseña»." },
      { title: "Escribe las contraseñas", body: "Escribe la «Contraseña actual» y la «Nueva contraseña» dos veces. Debe tener al menos 8 caracteres." },
      { title: "Guarda", body: "Pulsa «Actualizar contraseña»." },
    ],
    related: ["cuenta-y-suscripcion/recuperar-contrasena"],
  },
  {
    category,
    slug: "recuperar-contrasena",
    title: "Recuperar el acceso si olvidaste tu contraseña",
    summary: "Recibe un enlace por email para elegir una contraseña nueva.",
    keywords: ["olvide contraseña", "recuperar", "no puedo entrar", "acceso", "login", "iniciar sesion"],
    popular: true,
    intro: "Se entra en NotiCRM con tu email y tu contraseña. Si no la recuerdas, puedes crear una nueva en un minuto.",
    steps: [
      { title: "Ve a iniciar sesión", body: "En [noticrm.com/login](/login) pulsa «¿Has olvidado tu contraseña?»." },
      { title: "Pide el enlace", body: "Escribe tu email y pulsa «Enviar enlace de recuperación». Revisa tu correo (y la carpeta de spam)." },
      {
        title: "Elige la nueva contraseña",
        body: "Abre el enlace, escribe la «Nueva contraseña» dos veces y pulsa «Guardar nueva contraseña».",
        warning: "El enlace caduca en 1 hora y solo se puede usar una vez.",
      },
    ],
    related: ["cuenta-y-suscripcion/cambiar-contrasena"],
  },
  {
    category,
    slug: "suscripcion",
    title: "Activar la suscripción de NotiCRM",
    summary: `Un solo plan con todo incluido, de ${PLAN.price} € a ${MIN_SEAT_PRICE} € por usuario y mes + IVA según el tamaño del equipo.`,
    keywords: ["suscripcion", "plan", "precio", "pagar", "activar", "tarjeta", "prueba gratuita", "trial"],
    audience: "Administradores",
    popular: true,
    intro: `NotiCRM tiene un único plan, con todas las funcionalidades y módulos, que se paga por usuario y mes + IVA. Cuanto más grande es el equipo, menos cuesta cada usuario (${TIERS_TEXT}). Cada espacio de trabajo empieza con ${TRIAL_DAYS} días de prueba gratis, sin tarjeta.`,
    steps: [
      { title: "Abre Suscripción", path: ["Menú de usuario", "Suscripción"], body: "Verás el estado («Prueba gratuita», «Activa», «Pago pendiente» o «Prueba finalizada»), los usuarios y el total mensual." },
      { title: "Pulsa «Activar suscripción»", body: "Se abre el pago seguro de Stripe." },
      {
        title: "Completa el pago",
        body: "Introduce tu tarjeta, la dirección de facturación y, si quieres, tu NIF y un código promocional.",
        tip: "Si pagas durante la prueba, no pierdes los días que te quedan: no se cobra nada hasta que termine.",
      },
    ],
    result: "Verás «¡Suscripción activada!» y el estado pasará a **Activa**.",
    faq: [
      {
        q: "¿Qué pasa si termina la prueba y no pago?",
        a: "El espacio de trabajo pasa a solo lectura: no se pierde ningún dato y puedes activarlo cuando quieras.",
      },
      {
        q: "¿Cómo se cobra cuando añado o quito usuarios?",
        a: "El número de usuarios se ajusta solo al invitar o revocar miembros, y Stripe prorratea la diferencia. Si cambias de tramo, todos los usuarios pasan a pagar el precio del nuevo tramo.",
      },
      { q: "No soy administrador", a: "Solo los administradores pueden activar la suscripción. Pídeselo a uno." },
    ],
    related: ["cuenta-y-suscripcion/facturas-y-cancelacion", "equipo-y-ajustes/invitar-miembros"],
  },
  {
    category,
    slug: "facturas-y-cancelacion",
    title: "Descargar facturas, cambiar la tarjeta o cancelar",
    summary: "Gestiona el método de pago, las facturas de NotiCRM y la cancelación desde Stripe.",
    keywords: ["facturas noticrm", "tarjeta", "metodo de pago", "cancelar", "baja", "stripe", "portal"],
    audience: "Administradores",
    intro: "Las facturas de tu suscripción, el método de pago y la cancelación se gestionan en el portal seguro de Stripe.",
    steps: [
      { title: "Abre Suscripción", path: ["Menú de usuario", "Suscripción"], body: "Pulsa «Gestionar en Stripe»." },
      { title: "Haz lo que necesites", body: "En el portal puedes descargar tus facturas, cambiar la tarjeta, actualizar los datos de facturación o cancelar la suscripción." },
    ],
    faq: [
      { q: "¿Qué pasa si cancelo?", a: "El espacio de trabajo pasa a solo lectura y tus datos se conservan. Puedes volver a activarlo cuando quieras." },
      {
        q: "¿Estas facturas son las de mis clientes?",
        a: "No. Aquí están las facturas que NotiCRM te emite a ti. Las facturas que emites a tus clientes están en el [módulo de Facturación](/ayuda/facturacion/crear-factura).",
      },
    ],
    related: ["cuenta-y-suscripcion/suscripcion", "equipo-y-ajustes/eliminar-espacio"],
  },
];
