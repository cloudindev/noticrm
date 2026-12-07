/*
 * Help center content model.
 *
 * Text fields accept a tiny inline markup (rendered by <RichText>):
 *   «Nueva oportunidad»   → a UI element (button, menu, tab, field) shown as a chip
 *   **texto**             → bold
 *   [[⌘K]]                → a keyboard key
 *   [texto](/ayuda/...)   → a link (internal articles or external URLs)
 */

export type HelpCategory = {
  slug: string;
  title: string;
  description: string;
  /** Lucide icon name, resolved in components/category-icon.tsx. */
  icon: HelpIconName;
  /** Tile colour (hex), same palette as the app's object icons. */
  color: string;
};

export type HelpIconName =
  | "rocket"
  | "building"
  | "target"
  | "check"
  | "mail"
  | "sparkles"
  | "receipt"
  | "signature"
  | "chart"
  | "blocks"
  | "users"
  | "card";

export type HelpStep = {
  title: string;
  /** One paragraph per entry. */
  body: string | string[];
  /** Where to click, shown as a breadcrumb: ["Ajustes", "Miembros"]. */
  path?: string[];
  tip?: string;
  warning?: string;
};

export type HelpArticle = {
  slug: string;
  category: string;
  title: string;
  /** One sentence, shown in lists, search results and the meta description. */
  summary: string;
  /** Extra search terms (synonyms people may type). */
  keywords?: string[];
  /** Who can do it, e.g. "Administradores". */
  audience?: string;
  /** Module that must be active, e.g. "Facturación". */
  requires?: string;
  intro: string;
  before?: string[];
  steps: HelpStep[];
  /** What happens once done. */
  result?: string;
  faq?: { q: string; a: string }[];
  /** Related article ids: "categoria/articulo". */
  related?: string[];
  /** Featured on the help home. */
  popular?: boolean;
};

export type HelpSearchEntry = {
  href: string;
  title: string;
  summary: string;
  category: string;
  /** Lower-cased, accent-stripped haystack. */
  text: string;
};
