import { Resend } from "resend";

const FROM = process.env.EMAIL_FROM || "NotiCRM <no-reply@noticrm.cloudin.pro>";

// Reserved test domains never receive real mail: skip the API call for them.
const NO_DELIVERY = /@(example\.(com|org|net)|[^@]+\.(test|invalid|localhost))$/i;

let client: Resend | null = null;
function getClient() {
  if (!process.env.RESEND_API_KEY) return null;
  client ??= new Resend(process.env.RESEND_API_KEY);
  return client;
}

/**
 * Sends a transactional email. Never throws: returns false when the email could not be sent.
 * `link` is logged server-side when sending is not possible so flows keep working in dev.
 */
export async function sendEmail(opts: { to: string; subject: string; html: string; link?: string }): Promise<boolean> {
  const resend = getClient();
  const logLink = (reason: string) => {
    if (opts.link) console.info(`[email:${reason}] ${opts.subject} -> ${opts.to}: ${opts.link}`);
  };

  if (!resend || NO_DELIVERY.test(opts.to)) {
    logLink(resend ? "skipped-test-domain" : "no-api-key");
    return false;
  }
  try {
    const { error } = await resend.emails.send({ from: FROM, to: opts.to, subject: opts.subject, html: opts.html });
    if (error) {
      console.error("Resend error:", error);
      logLink("failed");
      return false;
    }
    return true;
  } catch (err) {
    console.error("Resend error:", err);
    logLink("failed");
    return false;
  }
}

export function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** Minimal, neutral email layout with a single call-to-action button. */
export function emailLayout(opts: { title: string; body: string; ctaLabel: string; ctaUrl: string; footer?: string }) {
  return `<!doctype html><html><body style="margin:0;padding:24px;background:#f6f6f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#18181b">
  <div style="max-width:480px;margin:0 auto;background:#fff;border:1px solid #e4e4e7;border-radius:10px;padding:28px">
    <div style="font-weight:700;font-size:15px;margin-bottom:20px">noticrm</div>
    <h1 style="font-size:18px;font-weight:600;margin:0 0 12px">${opts.title}</h1>
    <div style="font-size:14px;line-height:1.55;color:#3f3f46">${opts.body}</div>
    <p style="margin:24px 0"><a href="${opts.ctaUrl}" style="background:#2f6bff;color:#fff;padding:10px 18px;text-decoration:none;border-radius:6px;font-size:14px;font-weight:500;display:inline-block">${opts.ctaLabel}</a></p>
    <p style="font-size:12px;color:#71717a;line-height:1.5;margin:0">Si el botón no funciona, copia este enlace en tu navegador:<br><span style="word-break:break-all">${opts.ctaUrl}</span></p>
    ${opts.footer ? `<p style="font-size:12px;color:#71717a;margin:16px 0 0">${opts.footer}</p>` : ""}
  </div></body></html>`;
}
