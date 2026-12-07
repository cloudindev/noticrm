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
 * `text` is the plain-text alternative; when omitted it is taken from an `emailLayout` HTML.
 */
export async function sendEmail(opts: {
  to: string;
  subject: string;
  html: string;
  text?: string;
  link?: string;
  /** Where replies go (e.g. the visitor who wrote through the contact form). */
  replyTo?: string;
}): Promise<boolean> {
  const resend = getClient();
  const logLink = (reason: string) => {
    if (opts.link) console.info(`[email:${reason}] ${opts.subject} -> ${opts.to}: ${opts.link}`);
  };

  if (!resend || NO_DELIVERY.test(opts.to)) {
    logLink(resend ? "skipped-test-domain" : "no-api-key");
    return false;
  }
  const { html, text } = splitEmailText(opts.html);
  try {
    const { error } = await resend.emails.send({
      from: FROM,
      to: opts.to,
      subject: opts.subject,
      html,
      ...((opts.text ?? text) ? { text: opts.text ?? text } : {}),
      ...(opts.replyTo ? { replyTo: opts.replyTo } : {}),
    });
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

/* ----------------------------------------------------------------------------
 * Layout
 * ------------------------------------------------------------------------- */

const BRAND = "#2f6bff";
const INK = "#0f172a";
const BODY = "#3f3f46";
const MUTED = "#71717a";
const BORDER = "#e4e7ec";
const CANVAS = "#f4f5f7";
const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const MONO = "ui-monospace,SFMono-Regular,Menlo,Consolas,monospace";
export const SUPPORT_EMAIL = "hola@noticrm.com";

/** The plain-text alternative travels inside the HTML (as a comment) so callers keep a single string. */
const TEXT_MARKER = /<!--noticrm:text:([A-Za-z0-9+/=]*)-->/;

/** Splits an `emailLayout` HTML into the HTML to send and its plain-text alternative. */
export function splitEmailText(html: string): { html: string; text?: string } {
  const m = html.match(TEXT_MARKER);
  if (!m) return { html };
  return { html: html.replace(TEXT_MARKER, ""), text: Buffer.from(m[1]!, "base64").toString("utf8") };
}

/** Converts the small HTML snippets used in email bodies (<p>, <br>, <strong>, <a>, lists) to text. */
export function htmlToText(html: string): string {
  return html
    .replace(/<a\s[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, (_, href: string, label: string) => {
      const l = label.replace(/<[^>]+>/g, "").trim();
      const h = href.replace(/&amp;/g, "&");
      if (!l || l === h || `mailto:${l}` === h) return l || h;
      return `${l} (${h})`;
    })
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<li[^>]*>/gi, "- ")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<\/(div|li|h[1-6]|tr)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export type EmailLayoutOptions = {
  /** Heading (HTML-escaped by the caller). */
  title: string;
  /** Main copy as HTML snippets (escaped by the caller). */
  body: string;
  ctaLabel: string;
  ctaUrl: string;
  /** Small print under the button (HTML, escaped by the caller). */
  footer?: string;
  /** Inbox preview line (plain text). Defaults to the text of the body. */
  preheader?: string;
  /** Key/value summary shown in a grey box above the button (plain text). */
  details?: { label: string; value: string }[];
  /** Numbered list rendered after the button (e.g. "primeros pasos"). Titles/texts are HTML escaped by the caller. */
  steps?: { heading: string; items: { title: string; text: string }[] };
  /** Why the recipient got this email (plain text), shown in the outer footer. */
  reason?: string;
};

function button(label: string, url: string) {
  const href = escapeHtml(url);
  const text = escapeHtml(label);
  // Outlook desktop ignores padding on <a>: draw the button with VML there.
  const vmlWidth = Math.max(200, Math.round(label.length * 8.6 + 56));
  return `<table role="presentation" border="0" cellspacing="0" cellpadding="0" style="margin:0">
  <tr><td align="center" bgcolor="${BRAND}" style="border-radius:8px;background-color:${BRAND}">
    <!--[if mso]><v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="${href}" style="height:46px;v-text-anchor:middle;width:${vmlWidth}px" arcsize="18%" stroke="f" fillcolor="${BRAND}"><w:anchorlock/><center style="color:#ffffff;font-family:Arial,sans-serif;font-size:15px;font-weight:bold">${text}</center></v:roundrect><![endif]-->
    <!--[if !mso]><!--><a href="${href}" target="_blank" style="display:inline-block;padding:13px 26px;font-family:${FONT};font-size:15px;line-height:20px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:8px;background-color:${BRAND};mso-hide:all">${text}</a><!--<![endif]-->
  </td></tr>
</table>`;
}

function detailsBox(details: { label: string; value: string }[]) {
  const rows = details
    .map(
      (d, i) => `<tr>
        <td valign="top" class="nc-dk${i === 0 ? " nc-first" : ""}" style="padding:${i === 0 ? "0" : "8px"} 16px 0 0;font-family:${FONT};font-size:13px;line-height:20px;color:${MUTED};white-space:nowrap">${escapeHtml(d.label)}</td>
        <td valign="top" class="nc-dv" style="padding:${i === 0 ? "0" : "8px"} 0 0 0;font-family:${FONT};font-size:13px;line-height:20px;color:${INK};font-weight:600;overflow-wrap:anywhere">${escapeHtml(d.value)}</td>
      </tr>`
    )
    .join("");
  return `<table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="margin:0 0 28px">
  <tr><td style="padding:16px 18px;background-color:#f8fafc;border:1px solid ${BORDER};border-radius:10px">
    <table role="presentation" border="0" cellspacing="0" cellpadding="0">${rows}</table>
  </td></tr>
</table>`;
}

/**
 * Transactional email layout: table-based, inline styles, 600px max width, bulletproof CTA button
 * (VML for Outlook), hidden preheader, fallback link and footer. The returned HTML embeds the
 * plain-text version, which `sendEmail` extracts and sends as the text/plain part.
 */
export function emailLayout(opts: EmailLayoutOptions) {
  const preheaderText = (opts.preheader ?? htmlToText(opts.body).replace(/\s+/g, " ")).slice(0, 150);
  const preheader = escapeHtml(preheaderText);
  const ctaUrl = escapeHtml(opts.ctaUrl);
  const year = new Date().getFullYear();
  // Long hidden filler stops clients from pulling body text into the inbox preview.
  const filler = "&#847;&zwnj;&nbsp;".repeat(60);

  const bodyHtml = opts.body
    .replace(/<p(\s[^>]*)?>/gi, `<p style="margin:0 0 16px;font-family:${FONT};font-size:15px;line-height:24px;color:${BODY}">`)
    .replace(/<strong>/gi, `<strong style="color:${INK};font-weight:600">`);

  const html = `<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office" lang="es">
<head>
<meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta http-equiv="X-UA-Compatible" content="IE=edge" />
<meta name="x-apple-disable-message-reformatting" />
<meta name="format-detection" content="telephone=no,address=no,email=no,date=no,url=no" />
<meta name="color-scheme" content="light only" />
<meta name="supported-color-schemes" content="light only" />
<title>${escapeHtml(htmlToText(opts.title))}</title>
<!--[if mso]><noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript><![endif]-->
<style type="text/css">
  body,table,td,a{-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%}
  table,td{mso-table-lspace:0pt;mso-table-rspace:0pt}
  img{-ms-interpolation-mode:bicubic;border:0;outline:none;text-decoration:none}
  body{margin:0!important;padding:0!important;width:100%!important}
  a[x-apple-data-detectors]{color:inherit!important;text-decoration:none!important;font-size:inherit!important;font-family:inherit!important;font-weight:inherit!important;line-height:inherit!important}
  u + #body a{color:inherit;text-decoration:none}
  @media only screen and (max-width:620px){
    .nc-outer{padding:20px 12px!important}
    .nc-card{padding:28px 22px!important}
    .nc-title{font-size:21px!important;line-height:28px!important}
    .nc-cta,.nc-cta table{width:100%!important}
    .nc-cta a{display:block!important}
    .nc-dk,.nc-dv{display:block!important;width:100%!important}
    .nc-dk{padding:10px 0 0!important;font-size:12px!important;line-height:16px!important}
    .nc-dk.nc-first{padding-top:0!important}
    .nc-dv{padding:1px 0 0!important}
  }
</style>
</head>
<body id="body" style="margin:0;padding:0;background-color:${CANVAS};word-spacing:normal">
<div style="display:none;font-size:1px;color:${CANVAS};line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all">${preheader}${filler}</div>
<div role="article" aria-roledescription="email" aria-label="${escapeHtml(htmlToText(opts.title))}" lang="es" style="background-color:${CANVAS}">
<table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color:${CANVAS}">
  <tr><td align="center" class="nc-outer" style="padding:40px 16px">
    <!--[if mso]><table role="presentation" width="600" border="0" cellspacing="0" cellpadding="0" align="center"><tr><td><![endif]-->
    <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="max-width:600px;margin:0 auto">
      <!-- Brand -->
      <tr><td style="padding:0 4px 20px">
        <table role="presentation" border="0" cellspacing="0" cellpadding="0"><tr>
          <td width="28" height="28" align="center" valign="middle" bgcolor="${INK}" style="width:28px;height:28px;border-radius:7px;background-color:${INK};font-family:${MONO};font-size:11px;line-height:28px;font-weight:700;color:#ffffff;letter-spacing:-0.5px">N/</td>
          <td style="padding-left:9px;font-family:${FONT};font-size:16px;line-height:28px;font-weight:700;color:${INK};letter-spacing:-0.2px">NotiCRM</td>
        </tr></table>
      </td></tr>
      <!-- Card -->
      <tr><td class="nc-card" bgcolor="#ffffff" style="background-color:#ffffff;border:1px solid ${BORDER};border-radius:14px;padding:40px 40px 36px">
        <h1 class="nc-title" style="margin:0 0 16px;font-family:${FONT};font-size:23px;line-height:30px;font-weight:700;color:${INK};letter-spacing:-0.3px">${opts.title}</h1>
        ${bodyHtml}
        <div style="height:8px;line-height:8px;font-size:8px">&nbsp;</div>
        ${opts.details?.length ? detailsBox(opts.details) : ""}
        <table role="presentation" class="nc-cta" border="0" cellspacing="0" cellpadding="0"><tr><td>${button(opts.ctaLabel, opts.ctaUrl)}</td></tr></table>
        ${opts.steps?.items.length ? stepsBlock(opts.steps.heading, opts.steps.items) : ""}
        <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="margin-top:28px">
          <tr><td style="border-top:1px solid ${BORDER};padding-top:20px;font-family:${FONT};font-size:12.5px;line-height:19px;color:${MUTED}">
            ¿El botón no funciona? Copia y pega este enlace en tu navegador:<br />
            <a href="${ctaUrl}" target="_blank" style="color:${BRAND};text-decoration:underline;word-break:break-all">${ctaUrl}</a>
            ${opts.footer ? `<p style="margin:12px 0 0;font-family:${FONT};font-size:12.5px;line-height:19px;color:${MUTED}">${opts.footer}</p>` : ""}
          </td></tr>
        </table>
      </td></tr>
      <!-- Footer -->
      <tr><td align="center" style="padding:24px 16px 0;font-family:${FONT};font-size:12px;line-height:18px;color:${MUTED}">
        ${opts.reason ? `${escapeHtml(opts.reason)}<br />` : ""}
        <strong style="color:${BODY};font-weight:600">NotiCRM</strong> · <a href="mailto:${SUPPORT_EMAIL}" style="color:${MUTED};text-decoration:underline">${SUPPORT_EMAIL}</a><br />
        © ${year} NotiCRM · CRM para equipos B2B
      </td></tr>
    </table>
    <!--[if mso]></td></tr></table><![endif]-->
  </td></tr>
</table>
</div>
</body>
</html>`;

  const text = [
    "NotiCRM",
    "",
    htmlToText(opts.title),
    "",
    htmlToText(opts.body),
    ...(opts.details?.length ? ["", ...opts.details.map((d) => `${d.label}: ${d.value}`)] : []),
    "",
    `${opts.ctaLabel}: ${opts.ctaUrl}`,
    ...(opts.steps?.items.length
      ? [
          "",
          htmlToText(opts.steps.heading).toUpperCase(),
          ...opts.steps.items.map((it, i) => `${i + 1}. ${htmlToText(it.title)}: ${htmlToText(it.text)}`),
        ]
      : []),
    ...(opts.footer ? ["", htmlToText(opts.footer)] : []),
    "",
    "--",
    ...(opts.reason ? [opts.reason] : []),
    `NotiCRM · ${SUPPORT_EMAIL}`,
  ].join("\n");

  return `${html}<!--noticrm:text:${Buffer.from(text, "utf8").toString("base64")}-->`;
}

function stepsBlock(title: string, items: { title: string; text: string }[]) {
  const rows = items
    .map(
      (it, i) => `<tr>
        <td width="34" valign="top" style="padding:0 0 14px;width:34px">
          <table role="presentation" border="0" cellspacing="0" cellpadding="0"><tr><td width="22" height="22" align="center" valign="middle" bgcolor="#eef3ff" style="width:22px;height:22px;border-radius:11px;background-color:#eef3ff;font-family:${FONT};font-size:12px;line-height:22px;font-weight:700;color:${BRAND}">${i + 1}</td></tr></table>
        </td>
        <td valign="top" style="padding:1px 0 14px;font-family:${FONT};font-size:14px;line-height:21px;color:${BODY}">
          <strong style="color:${INK};font-weight:600">${it.title}</strong><br />${it.text}
        </td>
      </tr>`
    )
    .join("");
  return `<table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="margin-top:32px">
  <tr><td style="padding:0 0 14px;font-family:${FONT};font-size:12px;line-height:16px;font-weight:600;color:${MUTED};letter-spacing:0.6px;text-transform:uppercase">${title}</td></tr>
  <tr><td><table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0">${rows}</table></td></tr>
</table>`;
}
