// Previous/next record arrows: neighbours of a record in an ordered list of ids.

export type RecordNeighbours = { prevId: string | null; nextId: string | null; index: number; total: number };

export function neighbours(ids: string[], id: string): RecordNeighbours {
  const at = ids.indexOf(id);
  if (at < 0) return { prevId: null, nextId: null, index: 0, total: ids.length };
  return { prevId: ids[at - 1] ?? null, nextId: ids[at + 1] ?? null, index: at, total: ids.length };
}
