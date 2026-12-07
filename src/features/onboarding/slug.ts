/*
 * Workspace handle ("slug") rules, shared by the onboarding wizard (live validation) and the server
 * actions (authoritative check). Pure functions: safe to import from client and server code.
 */

export const SLUG_MIN = 3;
export const SLUG_MAX = 30;

/**
 * Handles that would clash with top-level routes, static files or obvious brand/infra names.
 * Keep in sync with the folders in src/app and the public paths in src/proxy.ts.
 */
export const RESERVED_SLUGS: ReadonlySet<string> = new Set([
  // App routes
  "api", "app", "login", "logout", "register", "signup", "signin", "signout", "forgot-password",
  "reset-password", "invite", "invites", "onboarding", "settings", "account", "billing", "home",
  "dashboard", "terms", "privacy", "legal", "cookies", "pricing", "precios", "help", "ayuda", "support",
  "soporte", "docs", "blog", "about", "contact", "contacto", "status", "security", "new", "auth",
  // Public product pages
  "funcionalidades", "features", "crm-con-ia", "ia", "facturacion", "firma-electronica", "firma",
  // Framework / static files
  "_next", "static", "public", "assets", "fonts", "images", "img", "favicon-ico", "icon-svg", "robots-txt",
  "sitemap-xml", "opengraph-image", "manifest", "sw",
  // Infra / brand
  "www", "mail", "email", "smtp", "ftp", "cdn", "admin", "administrator", "root", "system", "noticrm",
  "staff", "team", "null", "undefined",
]);

/** Lowercase, strip accents, collapse anything that isn't [a-z0-9] into single hyphens. */
export function slugify(value: string, max = SLUG_MAX): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+/, "")
    .slice(0, max)
    .replace(/-+$/, "");
}

/**
 * Sanitises what the user is typing in the handle field: keeps a trailing hyphen so "acme-" can
 * become "acme-crm", but drops invalid characters, leading and repeated hyphens.
 */
export function sanitizeSlugInput(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[\s_.]+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-{2,}/g, "-")
    .replace(/^-+/, "")
    .slice(0, SLUG_MAX);
}

/** Final form of a handle as stored in the database. */
export function normalizeSlug(value: string): string {
  return slugify(value);
}

export type SlugProblem = "empty" | "short" | "long" | "format" | "reserved";

/** Returns why a (normalised) handle can't be used, or null when it's valid. */
export function slugProblem(slug: string): SlugProblem | null {
  if (!slug) return "empty";
  if (slug.length < SLUG_MIN) return "short";
  if (slug.length > SLUG_MAX) return "long";
  if (!/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(slug) || slug.includes("--")) return "format";
  if (RESERVED_SLUGS.has(slug)) return "reserved";
  return null;
}

export const SLUG_MESSAGES: Record<SlugProblem | "taken", string> = {
  empty: "Elige un identificador para tu espacio de trabajo.",
  short: `Usa al menos ${SLUG_MIN} caracteres.`,
  long: `Usa como máximo ${SLUG_MAX} caracteres.`,
  format: "Solo letras minúsculas, números y guiones (sin guion al principio ni al final).",
  reserved: "Ese identificador está reservado. Elige otro.",
  taken: "Ese identificador ya está en uso.",
};
