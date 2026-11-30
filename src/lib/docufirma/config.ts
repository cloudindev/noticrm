import "server-only";

// Server-only DocuFirma configuration. Never expose these values to the browser
// (no NEXT_PUBLIC_ prefix) and never log the partner key or the webhook secret.

const DEFAULT_API_URL = "https://docufirma.es";
const DEFAULT_RETURN_BASE_URL = "https://www.noticrm.com";

export function docufirmaConfig() {
  return {
    apiUrl: (process.env.DOCUFIRMA_API_URL?.trim() || DEFAULT_API_URL).replace(/\/+$/, ""),
    partnerKey: process.env.DOCUFIRMA_PARTNER_KEY?.trim() || null,
    webhookSecret: process.env.DOCUFIRMA_WEBHOOK_SECRET?.trim() || null,
  };
}

/** True when the partner key is present (the module can talk to DocuFirma). */
export const isDocuFirmaConfigured = () => Boolean(process.env.DOCUFIRMA_PARTNER_KEY?.trim());

/**
 * Base for success_url / cancel_url / return_url. DocuFirma only accepts HTTPS URLs on
 * noticrm.com or a subdomain, so local development keeps returning to production unless
 * DOCUFIRMA_RETURN_BASE_URL points to another HTTPS noticrm.com host (e.g. a preview alias).
 */
export function returnBaseUrl() {
  return (process.env.DOCUFIRMA_RETURN_BASE_URL?.trim() || DEFAULT_RETURN_BASE_URL).replace(/\/+$/, "");
}

/** Absolute return URL for a NotiCRM path ("/acme/settings/modules/docufirma?checkout=success"). */
export const returnUrl = (path: string) => `${returnBaseUrl()}${path.startsWith("/") ? path : `/${path}`}`;

/** Public URL DocuFirma posts webhooks to. noticrm.com redirects (308) to www, so default to www. */
export const webhookUrl = () => process.env.DOCUFIRMA_WEBHOOK_URL?.trim() || `${returnBaseUrl()}/api/docufirma/webhook`;
