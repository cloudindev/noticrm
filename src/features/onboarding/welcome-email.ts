import { emailLayout, escapeHtml, sendEmail, SUPPORT_EMAIL } from "@/features/auth/server/email";

export type WelcomeEmailInput = {
  /** Absolute app origin, e.g. https://noticrm.com */
  appUrl: string;
  firstName: string;
  tenantName: string;
  slug: string;
  trialEndsAt: Date | null;
};

/** Builds the welcome email sent after a workspace is created. Pure: exported for previews/tests. */
export function buildWelcomeEmail(input: WelcomeEmailInput) {
  const tenant = escapeHtml(input.tenantName);
  const name = escapeHtml(input.firstName.trim());
  const homeUrl = `${input.appUrl}/${input.slug}/home`;
  const base = `${input.appUrl}/${input.slug}`;
  const host = input.appUrl.replace(/^https?:\/\//, "");
  const trialEnd = input.trialEndsAt
    ? new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Madrid" }).format(
        input.trialEndsAt
      )
    : null;
  const link = (path: string, label: string) =>
    `<a href="${escapeHtml(`${base}${path}`)}" style="color:#2f6bff;text-decoration:none;font-weight:600;white-space:nowrap">${label}&nbsp;→</a>`;

  return {
    subject: `Tu espacio de trabajo ${input.tenantName} está listo`,
    link: homeUrl,
    html: emailLayout({
      preheader: `Ya puedes importar tus contactos y crear tu primera oportunidad en ${input.tenantName}.`,
      title: name ? `Te damos la bienvenida, ${name}` : "Te damos la bienvenida a NotiCRM",
      body:
        `<p>Tu espacio de trabajo <strong>${tenant}</strong> ya está listo. Desde hoy puedes gestionar contactos, oportunidades, tareas y facturas en un solo lugar.</p>` +
        (trialEnd ? `<p>Tienes <strong>14 días de prueba gratis</strong> con todas las funciones, sin tarjeta.</p>` : ""),
      details: [
        { label: "Espacio de trabajo", value: input.tenantName },
        { label: "Dirección", value: `${host}/${input.slug}` },
        ...(trialEnd ? [{ label: "Prueba gratuita", value: `hasta el ${trialEnd}` }] : []),
      ],
      ctaLabel: "Abrir mi espacio de trabajo",
      ctaUrl: homeUrl,
      steps: {
        heading: "Primeros pasos",
        items: [
          {
            title: "Importa tus contactos",
            text: `Sube un CSV con tus empresas y personas, o añádelas a mano. ${link("/companies", "Ir a Empresas")}`,
          },
          {
            title: "Crea tu primera oportunidad",
            text: `Sigue cada venta en el tablero, de la primera llamada al cierre. ${link("/leads", "Ir a Oportunidades")}`,
          },
          {
            title: "Invita a tu equipo",
            text: `Trabajad sobre los mismos datos, con permisos por rol. ${link("/settings/members", "Invitar")}`,
          },
          {
            title: "Activa el asistente de IA",
            text: `Conecta Claude, ChatGPT o Gemini y pregunta por tus clientes y ventas. ${link("/settings/ai", "Configurar")}`,
          },
        ],
      },
      footer: `¿Tienes dudas o quieres ayuda para migrar tus datos? Escríbenos a <a href="mailto:${SUPPORT_EMAIL}" style="color:#2f6bff;text-decoration:underline">${SUPPORT_EMAIL}</a>.`,
      reason: "Recibes este email porque acabas de crear un espacio de trabajo en NotiCRM.",
    }),
  };
}

/** Best-effort: never throws. */
export async function sendWelcomeEmail(to: string, input: WelcomeEmailInput) {
  try {
    const { subject, html, link } = buildWelcomeEmail(input);
    return await sendEmail({ to, subject, html, link });
  } catch (err) {
    console.error("Welcome email error:", err);
    return false;
  }
}
