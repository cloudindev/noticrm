// Company types ("Cliente", "Proveedor"…) and subtypes ("Arquitectos" under "Cliente").
// Shared by server and client: plain data helpers only.

export type CategoryDTO = { id: string; name: string; color: string; parentId: string | null; position: number };
export type CategoryNode = CategoryDTO & { children: CategoryDTO[] };

export const MAX_CATEGORIES = 200;
export const MAX_CATEGORY_NAME = 60;

/** Static class strings so Tailwind keeps them. `chip` = tag background/text, `dot` = swatch. */
export const CATEGORY_COLORS: Record<string, { label: string; chip: string; dot: string }> = {
  gray: { label: "Gris", chip: "bg-zinc-100 text-zinc-700 border-zinc-200 dark:bg-zinc-500/15 dark:text-zinc-300 dark:border-zinc-500/25", dot: "bg-zinc-400" },
  blue: { label: "Azul", chip: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/25", dot: "bg-blue-500" },
  green: { label: "Verde", chip: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/25", dot: "bg-emerald-500" },
  amber: { label: "Ámbar", chip: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/25", dot: "bg-amber-500" },
  red: { label: "Rojo", chip: "bg-red-50 text-red-700 border-red-200 dark:bg-red-500/15 dark:text-red-300 dark:border-red-500/25", dot: "bg-red-500" },
  purple: { label: "Morado", chip: "bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-500/25", dot: "bg-violet-500" },
  pink: { label: "Rosa", chip: "bg-pink-50 text-pink-700 border-pink-200 dark:bg-pink-500/15 dark:text-pink-300 dark:border-pink-500/25", dot: "bg-pink-500" },
  teal: { label: "Turquesa", chip: "bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-500/15 dark:text-teal-300 dark:border-teal-500/25", dot: "bg-teal-500" },
};
export const isCategoryColor = (c: unknown): c is string => typeof c === "string" && c in CATEGORY_COLORS;
export const categoryColor = (c: string) => CATEGORY_COLORS[c] ?? CATEGORY_COLORS.gray;

/** Offered on an empty workspace ("Añadir tipos sugeridos"). */
export const SUGGESTED_CATEGORIES: { name: string; color: string }[] = [
  { name: "Cliente", color: "green" },
  { name: "Proveedor", color: "blue" },
  { name: "Marca", color: "purple" },
  { name: "Partner", color: "amber" },
];

const byPosition = (a: CategoryDTO, b: CategoryDTO) => a.position - b.position || a.name.localeCompare(b.name, "es");

/** Types (sorted) with their subtypes (sorted). Orphans are dropped. */
export function categoryTree(cats: CategoryDTO[]): CategoryNode[] {
  return cats
    .filter((c) => !c.parentId)
    .sort(byPosition)
    .map((t) => ({ ...t, children: cats.filter((c) => c.parentId === t.id).sort(byPosition) }));
}

/** A company's selection grouped by type, in configured order: [{ type, subs }]. */
export function groupSelection(tree: CategoryNode[], ids: Iterable<string>) {
  const set = new Set(ids);
  return tree
    .filter((t) => set.has(t.id) || t.children.some((c) => set.has(c.id)))
    .map((t) => ({ type: t as CategoryDTO, subs: t.children.filter((c) => set.has(c.id)) }));
}

/** "Cliente › Arquitectos, Tiendas · Proveedor": for sorting, search, CSV and the activity log. */
export function selectionLabel(tree: CategoryNode[], ids: Iterable<string>) {
  return groupSelection(tree, ids)
    .map(({ type, subs }) => (subs.length ? `${type.name} › ${subs.map((s) => s.name).join(", ")}` : type.name))
    .join(" · ");
}

/** CSV cell, in the format the import reads back: "Cliente / Arquitectos; Cliente / Tiendas; Proveedor". */
export function selectionCsv(tree: CategoryNode[], ids: Iterable<string>) {
  return groupSelection(tree, ids)
    .flatMap(({ type, subs }) => (subs.length ? subs.map((s) => `${type.name} / ${s.name}`) : [type.name]))
    .join("; ");
}

/** Filter values: each type, plus "Type › Subtype" for each subtype. */
export function selectionFilterValues(tree: CategoryNode[], ids: Iterable<string>) {
  return groupSelection(tree, ids).flatMap(({ type, subs }) => [type.name, ...subs.map((s) => `${type.name} › ${s.name}`)]);
}

/**
 * Applies the "a subtype implies its type" rule: adds the parent of every subtype, drops unknown ids.
 * Used by the server before saving and by the picker for optimistic state.
 */
export function normalizeSelection(cats: CategoryDTO[], ids: Iterable<string>) {
  const byId = new Map(cats.map((c) => [c.id, c]));
  const out = new Set<string>();
  for (const id of ids) {
    const c = byId.get(id);
    if (!c) continue;
    out.add(c.id);
    if (c.parentId && byId.has(c.parentId)) out.add(c.parentId);
  }
  return [...out];
}

/** Toggling rules: a type off drops its subtypes; a subtype on brings its type. */
export function toggleCategory(cats: CategoryDTO[], selected: string[], id: string) {
  if (!cats.some((c) => c.id === id)) return selected;
  if (selected.includes(id)) {
    const drop = new Set([id, ...cats.filter((c) => c.parentId === id).map((c) => c.id)]);
    return selected.filter((x) => !drop.has(x));
  }
  return normalizeSelection(cats, [...selected, id]);
}

const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
export const foldCategoryName = fold;

/**
 * Parses a CSV/text cell like "Cliente / Arquitectos; Proveedor" (also "›", ">" and ",", "|" separators)
 * into category ids. A bare name matches a type first, then a subtype with that (unique) name.
 * Returns the matched ids and the parts that matched nothing.
 */
export function parseCategoryText(cats: CategoryDTO[], text: string) {
  const tree = categoryTree(cats);
  const ids: string[] = [];
  const unknown: string[] = [];
  for (const part of text.split(/[;,|]/).map((p) => p.trim()).filter(Boolean)) {
    const [a, b] = part.split(/\s*(?:\/|›|>)\s*/).map(fold);
    const type = tree.find((t) => fold(t.name) === a);
    if (b !== undefined && b !== "") {
      const sub = type?.children.find((c) => fold(c.name) === b);
      if (sub) ids.push(sub.id);
      else unknown.push(part);
      continue;
    }
    if (type) {
      ids.push(type.id);
      continue;
    }
    const subs = tree.flatMap((t) => t.children).filter((c) => fold(c.name) === a);
    if (subs.length === 1) ids.push(subs[0].id);
    else unknown.push(part);
  }
  return { ids: normalizeSelection(cats, ids), unknown };
}
