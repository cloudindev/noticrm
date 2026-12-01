/**
 * Turns a website form submission (Contact Form 7 via the "CF7 to Webhook" plugin, which POSTs
 * one JSON key per CF7 field, e.g. `your-name`, `your-email`) into the fields NotiCRM needs.
 * Field names are matched loosely (Spanish/English aliases, `your-` prefix, `_`/`-`/case/accents),
 * so most existing forms work without renaming anything. Unknown fields are kept as extra lines.
 */
import { EMAIL_RE } from "@/lib/crm";

export type WebFormSubmission = {
  name: string | null;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  phone: string | null;
  company: string | null;
  website: string | null;
  jobTitle: string | null;
  city: string | null;
  subject: string | null;
  message: string | null;
  /** Other non-empty fields, in submission order, as [original key, value]. */
  extra: [string, string][];
  /** A honeypot field was filled in: drop the submission silently. */
  spam: boolean;
};

type Field = Exclude<keyof WebFormSubmission, "extra" | "spam">;

const ALIASES: Record<Field, string[]> = {
  name: ["name", "nombre-completo", "nombre-y-apellidos", "nombre-apellidos", "full-name", "fullname", "your-name", "nombre"],
  firstName: ["first-name", "firstname", "given-name", "nombre-pila"],
  lastName: ["last-name", "lastname", "surname", "family-name", "apellido", "apellidos"],
  email: ["email", "e-mail", "mail", "correo", "correo-electronico", "email-address"],
  phone: ["phone", "tel", "telephone", "telefono", "movil", "mobile", "celular", "phone-number", "numero-telefono"],
  company: ["company", "empresa", "company-name", "nombre-empresa", "organization", "organisation", "organizacion", "negocio", "razon-social"],
  website: ["website", "web", "url", "sitio-web", "pagina-web", "site"],
  jobTitle: ["job-title", "jobtitle", "cargo", "puesto", "position", "role"],
  city: ["city", "ciudad", "localidad", "poblacion", "municipio"],
  subject: ["subject", "asunto", "tema", "motivo"],
  message: ["message", "mensaje", "comments", "comment", "comentarios", "comentario", "consulta", "details", "detalles", "descripcion"],
};

const LOOKUP = new Map<string, Field>();
for (const [field, keys] of Object.entries(ALIASES) as [Field, string[]][]) for (const k of keys) LOOKUP.set(k, field);

/** Never stored: CF7/WordPress internals, consent checkboxes, captcha tokens. */
const IGNORED = /^(_|g-recaptcha|recaptcha|cf-turnstile|h-captcha|wpcf7|acceptance|aceptacion|privacy|privacidad|gdpr|rgpd|consent|legal|terms|quiz|submit)/;
const HONEYPOT = /^(honeypot|hp|website-hp|hp-[a-z0-9-]*|[a-z0-9-]*-hp)$/;

const MAX_VALUE = 5_000;
const MAX_MESSAGE = 20_000;
const MAX_EXTRA = 40;

export function normalizeKey(key: string) {
  return key
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[\s_.]+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

/** Aliases long enough to match as a prefix of a mistyped name (e.g. `your-companydiv`, `telefono2`). */
const PREFIXES = [...LOOKUP.keys()].filter((k) => k.length >= 4).sort((a, b) => b.length - a.length);

function fieldFor(key: string): Field | null {
  const k = normalizeKey(key);
  const bare = k.replace(/^(your|tu|su)-/, "");
  const exact = LOOKUP.get(k) ?? LOOKUP.get(bare);
  if (exact) return exact;
  // Glued suffix without a separator (stray markup or a number): "companydiv" → company.
  const prefix = PREFIXES.find((a) => bare.startsWith(a) && /^[a-z0-9]{1,12}$/.test(bare.slice(a.length)));
  return prefix ? LOOKUP.get(prefix)! : null;
}

/** Strings, numbers and booleans as text; arrays (checkboxes, selects) joined; files/objects dropped. */
function valueToText(v: unknown, max = MAX_VALUE): string | null {
  if (v === null || v === undefined) return null;
  if (Array.isArray(v)) {
    const parts = v.map((x) => valueToText(x, max)).filter((x): x is string => !!x);
    return parts.length ? parts.join(", ").slice(0, max) : null;
  }
  if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") {
    const s = String(v).replace(/\u0000/g, "").trim();
    return s ? s.slice(0, max) : null;
  }
  return null;
}

export function parseWebFormSubmission(body: Record<string, unknown>): WebFormSubmission {
  const out: WebFormSubmission = {
    name: null,
    firstName: null,
    lastName: null,
    email: null,
    phone: null,
    company: null,
    website: null,
    jobTitle: null,
    city: null,
    subject: null,
    message: null,
    extra: [],
    spam: false,
  };
  for (const [key, raw] of Object.entries(body)) {
    const k = normalizeKey(key);
    if (!k) continue;
    if (HONEYPOT.test(k)) {
      if (valueToText(raw)) out.spam = true;
      continue;
    }
    if (IGNORED.test(k)) continue;
    const field = fieldFor(key);
    const value = valueToText(raw, field === "message" ? MAX_MESSAGE : MAX_VALUE);
    if (!value) continue;
    if (field && out[field] === null) out[field] = value;
    else if (out.extra.length < MAX_EXTRA) out.extra.push([key.slice(0, 80), value]);
  }

  if (out.email) {
    const e = out.email.toLowerCase();
    if (EMAIL_RE.test(e) && e.length <= 254) out.email = e;
    else {
      out.extra.push(["email", out.email]);
      out.email = null;
    }
  }
  if (out.website && !/^https?:\/\//i.test(out.website) && /\.[a-z]{2,}/i.test(out.website)) out.website = `https://${out.website}`;
  if (out.website && !/^https?:\/\//i.test(out.website)) {
    out.extra.push(["web", out.website]);
    out.website = null;
  }
  return out;
}

/** Splits the contact's name into the Person model's name / lastName. */
export function contactName(s: WebFormSubmission): { name: string; lastName: string | null } {
  if (s.firstName) return { name: s.firstName.slice(0, 120), lastName: s.lastName?.slice(0, 120) ?? null };
  if (s.name) {
    if (s.lastName) return { name: s.name.slice(0, 120), lastName: s.lastName.slice(0, 120) };
    const [first, ...rest] = s.name.split(/\s+/);
    return { name: first.slice(0, 120), lastName: rest.length ? rest.join(" ").slice(0, 120) : null };
  }
  if (s.email) return { name: s.email.split("@")[0].slice(0, 120), lastName: null };
  return { name: "Contacto web", lastName: null };
}

/** Lead notes: the message, then the other fields, then where it came from. */
export function leadNotes(s: WebFormSubmission, origin: string | null) {
  const parts: string[] = [];
  if (s.subject) parts.push(`Asunto: ${s.subject}`);
  if (s.message) parts.push(s.message);
  if (s.extra.length) parts.push(["Otros campos:", ...s.extra.map(([k, v]) => `- ${k}: ${v}`)].join("\n"));
  parts.push(`Recibido desde un formulario web (Contact Form 7)${origin ? ` de ${origin}` : ""}.`);
  return parts.join("\n\n").slice(0, 60_000);
}

/** WordPress sends `User-Agent: WordPress/6.x; https://example.com`: use the site as the origin. */
export function siteFromUserAgent(ua: string | null): string | null {
  const m = ua?.match(/WordPress\/[\d.]+;\s*(https?:\/\/[^\s;]+)/i);
  if (!m) return null;
  try {
    const u = new URL(m[1]);
    return u.host;
  } catch {
    return null;
  }
}
