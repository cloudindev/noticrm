// Per-viewer table layout (column order and visibility), kept in this browser's localStorage.
// The first column (the record name) is always first and always shown.

export type ColumnPrefs = { order: string[]; hidden: string[] };

export const columnPrefsKey = (tenantSlug: string, entityType: string) => `noticrm:cols:${tenantSlug}:${entityType}`;

export function parseColumnPrefs(raw: string | null): ColumnPrefs | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<ColumnPrefs>;
    if (!Array.isArray(v.order) || !Array.isArray(v.hidden)) return null;
    return { order: v.order.map(String), hidden: v.hidden.map(String) };
  } catch {
    return null;
  }
}

/**
 * Effective layout for the table's columns. Columns the saved layout doesn't know (added since)
 * go at the end with their default visibility; saved keys that no longer exist are ignored.
 */
export function resolveColumns(columns: { key: string; hidden?: boolean }[], prefs: ColumnPrefs | null) {
  const [first, ...rest] = columns;
  if (!first) return { order: [] as string[], hidden: new Set<string>() };
  const keys = new Set(rest.map((c) => c.key));
  const known = new Set(prefs?.order ?? []);
  const order = prefs ? [...prefs.order.filter((k) => keys.has(k)), ...rest.map((c) => c.key).filter((k) => !known.has(k))] : rest.map((c) => c.key);
  const savedHidden = new Set(prefs?.hidden ?? []);
  const hidden = new Set(rest.filter((c) => (known.has(c.key) ? savedHidden.has(c.key) : c.hidden)).map((c) => c.key));
  return { order: [first.key, ...order], hidden };
}

/** Moves `key` to where `target` is (after it when moving right, before it when moving left). */
export function moveKey(order: string[], key: string, target: string) {
  const from = order.indexOf(key);
  const to = order.indexOf(target);
  if (from < 0 || to < 0 || from === to) return order;
  const next = order.filter((k) => k !== key);
  next.splice(to, 0, key);
  return next;
}

// ---- Browser store (useSyncExternalStore). Falls back to memory when storage is unavailable.

const listeners = new Set<() => void>();
const memory = new Map<string, string | null>();

export function subscribeColumnPrefs(cb: () => void) {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
}

export function readColumnPrefs(key: string): string | null {
  if (memory.has(key)) return memory.get(key) ?? null;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Saves (or with null, resets) the layout and re-renders every table using it. */
export function writeColumnPrefs(key: string, prefs: ColumnPrefs | null) {
  const raw = prefs ? JSON.stringify(prefs) : null;
  try {
    if (raw) localStorage.setItem(key, raw);
    else localStorage.removeItem(key);
    memory.delete(key);
  } catch {
    // Private mode / storage disabled: the layout lasts until the page is reloaded.
    memory.set(key, raw);
  }
  listeners.forEach((l) => l());
}
