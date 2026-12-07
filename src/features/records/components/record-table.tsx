"use client";

import React, { useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronDown,
  ChevronUp,
  Columns3,
  Download,
  GripVertical,
  ListFilter,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import type { EntityType } from "@/lib/crm-client";
import { deleteRecord } from "../actions";
import { importRecords } from "../import-actions";
import { downloadFile, parseCsv, toCsv } from "./csv";
import { rememberListOrder } from "./record-nav";
import { columnPrefsKey, moveKey, parseColumnPrefs, readColumnPrefs, resolveColumns, subscribeColumnPrefs, writeColumnPrefs } from "../column-prefs";

export type Column<R> = {
  key: string;
  label: string;
  icon?: React.ReactNode;
  width?: number;
  /** Raw value used for sort, filter and CSV. */
  value: (row: R) => string | number | null | undefined;
  render?: (row: R) => React.ReactNode;
  align?: "left" | "right";
  hidden?: boolean;
  /** Filter UI: free text (contains) or select among distinct values. */
  filter?: "text" | "select" | "none";
  /** Multi-valued column (e.g. company types): filters match any of these instead of `value`. */
  filterValues?: (row: R) => string[];
};

type Filter = { id: string; key: string; op: "contains" | "is" | "is_not" | "empty" | "not_empty"; value: string };

interface Props<R extends { id: string }> {
  tenantSlug: string;
  entityType: EntityType;
  title: string;
  icon: React.ReactNode;
  rows: R[];
  columns: Column<R>[];
  rowHref: (row: R) => string;
  onCreate?: () => void;
  createLabel?: string;
  canDelete: boolean;
  canExport: boolean;
  canCreate: boolean;
  exportName: string;
  headerExtra?: React.ReactNode;
  emptyState?: React.ReactNode;
  /** Replaces the table body (e.g. kanban board) while keeping toolbar/filters. */
  renderBody?: (rows: R[]) => React.ReactNode;
}

const OPS: Record<Filter["op"], string> = {
  contains: "contiene",
  is: "es",
  is_not: "no es",
  empty: "está vacío",
  not_empty: "no está vacío",
};

export function RecordTable<R extends { id: string }>(p: Props<R>) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<{ key: string; dir: "asc" | "desc" } | null>(null);
  const [filters, setFilters] = useState<Filter[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [importOpen, setImportOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const colByKey = useMemo(() => Object.fromEntries(p.columns.map((c) => [c.key, c])), [p.columns]);

  // Column order and visibility: saved per viewer (this browser), per workspace and entity.
  const prefsKey = columnPrefsKey(p.tenantSlug, p.entityType);
  const rawPrefs = useSyncExternalStore(subscribeColumnPrefs, () => readColumnPrefs(prefsKey), () => null);
  const { order, hidden } = useMemo(() => resolveColumns(p.columns, parseColumnPrefs(rawPrefs)), [p.columns, rawPrefs]);
  const orderedCols = order.map((k) => colByKey[k]).filter(Boolean);
  const visibleCols = orderedCols.filter((c) => !hidden.has(c.key));
  const saveLayout = (nextOrder: string[], nextHidden: Set<string>) => writeColumnPrefs(prefsKey, { order: nextOrder.slice(1), hidden: [...nextHidden] });
  const toggleHidden = (key: string) => {
    const n = new Set(hidden);
    if (n.has(key)) n.delete(key);
    else n.add(key);
    saveLayout(order, n);
  };
  const moveColumn = (key: string, target: string) => {
    if (key === order[0] || target === order[0]) return;
    saveLayout(moveKey(order, key, target), hidden);
  };
  // Drag and drop (table headers and the Columnas list).
  const [dragKey, setDragKey] = useState<string | null>(null);
  const [overKey, setOverKey] = useState<string | null>(null);
  const dragProps = (key: string) => ({
    draggable: true,
    onDragStart: (e: React.DragEvent) => {
      setDragKey(key);
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", key);
    },
    onDragOver: (e: React.DragEvent) => {
      if (!dragKey) return;
      e.preventDefault();
      if (overKey !== key) setOverKey(key);
    },
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      if (dragKey) moveColumn(dragKey, key);
      setDragKey(null);
      setOverKey(null);
    },
    onDragEnd: () => {
      setDragKey(null);
      setOverKey(null);
    },
  });
  /** Where the dragged column would land: a line on the left or right edge of the target. */
  const dropEdge = (key: string) => {
    if (!dragKey || overKey !== key || dragKey === key) return null;
    return order.indexOf(dragKey) < order.indexOf(key) ? "right" : "left";
  };

  const processed = useMemo(() => {
    const q = query.trim().toLowerCase();
    let rows = p.rows;
    if (q) {
      rows = rows.filter((r) =>
        p.columns.some((c) => {
          const v = c.value(r);
          return v !== null && v !== undefined && String(v).toLowerCase().includes(q);
        })
      );
    }
    for (const f of filters) {
      const col = colByKey[f.key];
      if (!col) continue;
      if (col.filterValues) {
        const values = col.filterValues;
        rows = rows.filter((r) => {
          const vs = values(r).map((v) => v.toLowerCase());
          const needle = f.value.toLowerCase();
          switch (f.op) {
            case "empty":
              return vs.length === 0;
            case "not_empty":
              return vs.length > 0;
            case "is":
              return !needle || vs.includes(needle);
            case "is_not":
              return !needle || !vs.includes(needle);
            case "contains":
              return !needle || vs.some((v) => v.includes(needle));
          }
        });
        continue;
      }
      rows = rows.filter((r) => {
        const raw = col.value(r);
        const v = raw === null || raw === undefined ? "" : String(raw).toLowerCase();
        const needle = f.value.toLowerCase();
        switch (f.op) {
          case "empty":
            return v === "";
          case "not_empty":
            return v !== "";
          case "is":
            return !needle || v === needle;
          case "is_not":
            return !needle || v !== needle;
          case "contains":
            return !needle || v.includes(needle);
        }
      });
    }
    if (sort) {
      const col = colByKey[sort.key];
      if (col) {
        rows = [...rows].sort((a, b) => {
          const va = col.value(a);
          const vb = col.value(b);
          if (va === vb) return 0;
          if (va === null || va === undefined || va === "") return 1;
          if (vb === null || vb === undefined || vb === "") return -1;
          const cmp =
            typeof va === "number" && typeof vb === "number"
              ? va - vb
              : String(va).localeCompare(String(vb), "es", { numeric: true, sensitivity: "base" });
          return sort.dir === "asc" ? cmp : -cmp;
        });
      }
    }
    return rows;
  }, [p.rows, p.columns, query, filters, sort, colByKey]);

  // The record page's previous/next arrows follow the list as shown (sorted and filtered).
  const openRow = (row: R) => {
    rememberListOrder(p.tenantSlug, p.entityType, processed.map((r) => r.id));
    router.push(p.rowHref(row));
  };

  const toggleSort = (key: string) =>
    setSort((s) => (!s || s.key !== key ? { key, dir: "asc" } : s.dir === "asc" ? { key, dir: "desc" } : null));

  const allSelected = processed.length > 0 && processed.every((r) => selected.has(r.id));
  const toggleAll = () => setSelected(allSelected ? new Set() : new Set(processed.map((r) => r.id)));
  const toggleOne = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const bulkDelete = async () => {
    // Only rows that still exist (a selection can outlive a refresh).
    const ids = p.rows.filter((r) => selected.has(r.id)).map((r) => r.id);
    if (!ids.length || !confirm(`¿Eliminar ${ids.length} registro(s)? Esta acción no se puede deshacer.`)) return;
    setDeleting(true);
    let ok = 0;
    const errors = new Set<string>();
    for (const id of ids) {
      const res = await deleteRecord(p.tenantSlug, p.entityType, id);
      if ("error" in res) errors.add(res.error);
      else ok++;
    }
    setDeleting(false);
    setSelected(new Set());
    errors.forEach((e) => toast.error(e));
    if (ok) toast.success(ok === 1 ? "1 registro eliminado" : `${ok} registros eliminados`);
    router.refresh();
  };

  const exportCsv = () => {
    const rows = selected.size ? processed.filter((r) => selected.has(r.id)) : processed;
    const cols = orderedCols;
    downloadFile(
      `${p.exportName}-${new Date().toISOString().slice(0, 10)}.csv`,
      toCsv(
        cols.map((c) => c.label),
        rows.map((r) => cols.map((c) => c.value(r)))
      )
    );
  };

  const filterableCols = p.columns.filter((c) => c.filter !== "none");
  const distinct = (key: string) => {
    const col = colByKey[key];
    const all = col.filterValues ? p.rows.flatMap((r) => col.filterValues!(r)) : p.rows.map((r) => col.value(r));
    return [...new Set(all.filter((v) => v !== null && v !== undefined && v !== ""))]
      .map(String)
      .sort((a, b) => a.localeCompare(b, "es"))
      .slice(0, col.filterValues ? 200 : 50);
  };

  return (
    <div className="flex h-full flex-col bg-background">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-border/40 px-4 sm:px-6 h-12 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="shrink-0">{p.icon}</span>
          <h1 className="text-sm font-semibold tracking-tight truncate">{p.title}</h1>
          <span className="text-xs text-muted-foreground">{p.rows.length}</span>
        </div>
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {p.headerExtra}
          {p.canCreate && (
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setImportOpen(true)} aria-label="Importar CSV" title="Importar CSV">
              <Upload size={14} /> <span className="hidden sm:inline">Importar</span>
            </Button>
          )}
          {p.canExport && (
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={exportCsv}
              aria-label="Exportar CSV"
              title={selected.size ? `Exportar ${selected.size} seleccionados` : "Exportar CSV"}
            >
              <Download size={14} /> <span className="hidden sm:inline">Exportar</span>
            </Button>
          )}
          {p.canCreate && p.onCreate && (
            <Button size="sm" onClick={p.onCreate} aria-label={p.createLabel ?? "Nuevo"} className="gap-1.5 bg-[#2f6bff] hover:bg-[#1a55e8] text-white">
              <Plus size={15} /> <span className="hidden sm:inline">{p.createLabel ?? "Nuevo"}</span>
            </Button>
          )}
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex items-center gap-2 px-4 sm:px-6 py-2.5 border-b border-border/30 shrink-0 flex-wrap">
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-2.5 top-2 h-4 w-4 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar…"
            className="h-8 w-full rounded-md border border-border/60 bg-background pl-8 pr-2 text-sm outline-none focus:ring-2 focus:ring-[#2f6bff]/15"
          />
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md border border-border/60 text-xs font-medium text-muted-foreground hover:bg-muted/50">
            <ListFilter size={14} /> Filtrar
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-52">
            {filterableCols.map((c) => (
              <DropdownMenuItem
                key={c.key}
                className="text-xs cursor-pointer gap-2"
                onClick={() =>
                  setFilters((f) => [...f, { id: `${c.key}-${Date.now()}`, key: c.key, op: c.filter === "select" ? "is" : "contains", value: "" }])
                }
              >
                {c.icon} {c.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        {filters.map((f) => {
          const col = colByKey[f.key];
          return (
            <div key={f.id} className="flex items-center h-8 rounded-md border border-border/60 text-xs bg-background overflow-hidden">
              <span className="px-2.5 h-full flex items-center bg-muted/30 border-r border-border/40 font-medium">{col?.label}</span>
              <select
                value={f.op}
                onChange={(e) => setFilters((fs) => fs.map((x) => (x.id === f.id ? { ...x, op: e.target.value as Filter["op"] } : x)))}
                className="h-full px-1.5 bg-transparent outline-none"
              >
                {(Object.keys(OPS) as Filter["op"][]).map((op) => (
                  <option key={op} value={op}>
                    {OPS[op]}
                  </option>
                ))}
              </select>
              {f.op !== "empty" && f.op !== "not_empty" &&
                (col?.filter === "select" ? (
                  <select
                    value={f.value}
                    onChange={(e) => setFilters((fs) => fs.map((x) => (x.id === f.id ? { ...x, value: e.target.value } : x)))}
                    className="h-full px-1.5 bg-transparent outline-none border-l border-border/40 max-w-[160px]"
                  >
                    <option value="">Cualquiera</option>
                    {distinct(f.key).map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    autoFocus
                    value={f.value}
                    onChange={(e) => setFilters((fs) => fs.map((x) => (x.id === f.id ? { ...x, value: e.target.value } : x)))}
                    placeholder="Valor…"
                    className="h-full px-2 w-28 bg-transparent outline-none border-l border-border/40"
                  />
                ))}
              <button
                type="button"
                onClick={() => setFilters((fs) => fs.filter((x) => x.id !== f.id))}
                className="h-full px-1.5 border-l border-border/40 text-muted-foreground hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/15"
              >
                <X size={13} />
              </button>
            </div>
          );
        })}

        <div className="ml-auto flex items-center gap-2">
          {selected.size > 0 && (
            <>
              <span className="text-xs text-muted-foreground">{selected.size} seleccionados</span>
              {p.canDelete && (
                <Button variant="outline" size="sm" className="gap-1.5 text-red-600 dark:text-red-400" disabled={deleting} onClick={bulkDelete}>
                  <Trash2 size={13} /> Eliminar
                </Button>
              )}
            </>
          )}
          {!p.renderBody && (
            <Popover>
              <PopoverTrigger className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md border border-border/60 text-xs font-medium text-muted-foreground hover:bg-muted/50">
                <Columns3 size={14} /> Columnas
              </PopoverTrigger>
              <PopoverContent align="end" className="w-64 p-1.5">
                <p className="px-2 pt-1 pb-1.5 text-[11px] text-muted-foreground">Arrastra para cambiar el orden. También puedes arrastrar las cabeceras de la tabla.</p>
                {orderedCols.slice(1).map((c, i, list) => {
                  const edge = dropEdge(c.key);
                  return (
                    <div
                      key={c.key}
                      {...dragProps(c.key)}
                      className={cn(
                        "group/col flex items-center gap-1.5 h-8 pl-1 pr-1 rounded-md text-xs hover:bg-muted/60",
                        dragKey === c.key && "opacity-40",
                        edge === "left" && "shadow-[inset_0_2px_0_#2f6bff]",
                        edge === "right" && "shadow-[inset_0_-2px_0_#2f6bff]"
                      )}
                    >
                      <GripVertical size={13} className="shrink-0 cursor-grab text-muted-foreground/50" />
                      <button type="button" onClick={() => toggleHidden(c.key)} className="flex flex-1 min-w-0 items-center gap-2 h-full text-left">
                        <Checkbox checked={!hidden.has(c.key)} className="h-3.5 w-3.5 pointer-events-none" />
                        <span className="truncate">{c.label}</span>
                      </button>
                      <button
                        type="button"
                        disabled={i === 0}
                        onClick={() => moveColumn(c.key, list[i - 1].key)}
                        aria-label={`Mover ${c.label} arriba`}
                        className="h-6 w-6 shrink-0 inline-flex items-center justify-center rounded text-muted-foreground opacity-0 group-hover/col:opacity-100 focus-visible:opacity-100 hover:bg-muted disabled:invisible"
                      >
                        <ChevronUp size={13} />
                      </button>
                      <button
                        type="button"
                        disabled={i === list.length - 1}
                        onClick={() => moveColumn(c.key, list[i + 1].key)}
                        aria-label={`Mover ${c.label} abajo`}
                        className="h-6 w-6 shrink-0 inline-flex items-center justify-center rounded text-muted-foreground opacity-0 group-hover/col:opacity-100 focus-visible:opacity-100 hover:bg-muted disabled:invisible"
                      >
                        <ChevronDown size={13} />
                      </button>
                    </div>
                  );
                })}
                {rawPrefs && (
                  <button
                    type="button"
                    onClick={() => writeColumnPrefs(prefsKey, null)}
                    className="mt-1 w-full rounded-md border-t border-border/50 px-2 pt-2 pb-1 text-left text-xs text-muted-foreground hover:text-foreground"
                  >
                    Restablecer columnas
                  </button>
                )}
              </PopoverContent>
            </Popover>
          )}
        </div>
      </div>

      {/* Body */}
      {p.renderBody ? (
        <div className="flex-1 overflow-hidden">{p.renderBody(processed)}</div>
      ) : (
        <div className="flex-1 overflow-auto">
          {p.rows.length === 0 && p.emptyState ? (
            p.emptyState
          ) : (
            <table className="w-max min-w-full border-separate border-spacing-0 text-[13px]">
              <thead className="sticky top-0 z-20 bg-background">
                <tr>
                  <th className="sticky left-0 z-30 bg-background border-b border-r border-border/50 w-10 px-3">
                    <Checkbox checked={allSelected} onCheckedChange={toggleAll} className="h-4 w-4" />
                  </th>
                  {visibleCols.map((c, i) => (
                    <th
                      key={c.key}
                      {...(i > 0 ? dragProps(c.key) : {})}
                      title={i > 0 ? "Arrastra para mover la columna" : undefined}
                      style={{ width: c.width, minWidth: c.width }}
                      className={cn(
                        "h-9 border-b border-r border-border/50 px-3 text-left font-medium text-muted-foreground whitespace-nowrap bg-background",
                        i === 0 && "sticky left-10 z-30",
                        i > 0 && "cursor-grab active:cursor-grabbing",
                        dragKey === c.key && "opacity-40",
                        dropEdge(c.key) === "left" && "shadow-[inset_2px_0_0_#2f6bff]",
                        dropEdge(c.key) === "right" && "shadow-[inset_-2px_0_0_#2f6bff]"
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => toggleSort(c.key)}
                        className={cn("group flex items-center gap-1.5 w-full hover:text-foreground", c.align === "right" && "justify-end")}
                      >
                        {c.icon}
                        <span className="truncate">{c.label}</span>
                        {sort?.key === c.key ? (
                          sort.dir === "asc" ? <ArrowUp size={12} /> : <ArrowDown size={12} />
                        ) : (
                          <ArrowUpDown size={11} className="opacity-0 group-hover:opacity-50" />
                        )}
                      </button>
                    </th>
                  ))}
                  <th className="border-b border-border/50 w-full" />
                </tr>
              </thead>
              <tbody>
                {processed.map((row) => (
                  <tr
                    key={row.id}
                    tabIndex={0}
                    onClick={() => openRow(row)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && e.target === e.currentTarget) openRow(row);
                    }}
                    className={cn(
                      "group cursor-pointer outline-none focus-visible:bg-muted/40",
                      selected.has(row.id) ? "bg-[#2f6bff]/5" : "hover:bg-muted/30"
                    )}
                  >
                    <td
                      className="sticky left-0 z-10 bg-background group-hover:bg-muted/30 border-b border-r border-border/40 px-3"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Checkbox checked={selected.has(row.id)} onCheckedChange={() => toggleOne(row.id)} className="h-4 w-4" />
                    </td>
                    {visibleCols.map((c, i) => (
                      <td
                        key={c.key}
                        style={{ width: c.width, minWidth: c.width, maxWidth: c.width }}
                        className={cn(
                          "h-10 border-b border-r border-border/40 px-3 truncate",
                          i === 0 && "sticky left-10 z-10 bg-background group-hover:bg-muted/30 font-medium",
                          c.align === "right" && "text-right tabular-nums"
                        )}
                      >
                        {c.render ? c.render(row) : (c.value(row) ?? <span className="text-muted-foreground/40">—</span>)}
                      </td>
                    ))}
                    <td className="border-b border-border/40" />
                  </tr>
                ))}
                {processed.length === 0 && (
                  <tr>
                    <td colSpan={visibleCols.length + 2} className="h-32 text-center text-muted-foreground">
                      No hay resultados con estos filtros.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </div>
      )}

      <ImportDialog open={importOpen} onOpenChange={setImportOpen} tenantSlug={p.tenantSlug} entityType={p.entityType} title={p.title} />
    </div>
  );
}

const IMPORT_HINTS: Record<EntityType, string> = {
  COMPANY: "nombre, tipo (p. ej. «Cliente / Arquitectos; Proveedor»), web, email, teléfono, sector, ciudad, país, cif, descripción…",
  PERSON: "nombre, apellidos, email, teléfono, cargo, empresa, ciudad, linkedin…",
  LEAD: "nombre, valor, fase, empresa, origen, cierre previsto, descripción…",
};

function ImportDialog({
  open,
  onOpenChange,
  tenantSlug,
  entityType,
  title,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  tenantSlug: string;
  entityType: EntityType;
  title: string;
}) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [parsed, setParsed] = useState<{ headers: string[]; rows: Record<string, string>[]; name: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const onFile = async (file: File) => {
    const text = await file.text();
    const { headers, rows } = parseCsv(text);
    if (!headers.length) return toast.error("No se han encontrado columnas en el archivo");
    setParsed({ headers, rows, name: file.name });
  };

  const run = async () => {
    if (!parsed) return;
    setBusy(true);
    const res = await importRecords(tenantSlug, entityType, parsed.rows);
    setBusy(false);
    if ("error" in res) return toast.error(res.error);
    toast.success(`${res.created} registros importados${res.skippedCount ? ` · ${res.skippedCount} filas omitidas` : ""}`);
    [...res.skipped, ...(res.warnings ?? [])].forEach((s) => toast.warning(s));
    setParsed(null);
    onOpenChange(false);
    router.refresh();
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) setParsed(null);
        onOpenChange(o);
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Importar {title.toLowerCase()} desde CSV</DialogTitle>
        </DialogHeader>
        {!parsed ? (
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="w-full border-2 border-dashed border-border rounded-xl p-8 text-center hover:bg-muted/30"
            >
              <Upload className="mx-auto mb-2 text-muted-foreground" />
              <div className="text-sm font-medium">Selecciona un archivo .csv</div>
              <div className="text-xs text-muted-foreground mt-1">Separado por comas o punto y coma, con cabecera en la primera fila.</div>
            </button>
            <p className="text-xs text-muted-foreground">Columnas reconocidas: {IMPORT_HINTS[entityType]}</p>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onFile(f);
                e.target.value = "";
              }}
            />
          </div>
        ) : (
          <div className="space-y-4">
            <div className="text-sm">
              <span className="font-medium">{parsed.name}</span> · {parsed.rows.length} filas · {parsed.headers.length} columnas
            </div>
            <div className="max-h-48 overflow-auto rounded-lg border text-xs">
              <table className="w-full">
                <thead className="bg-muted/40 sticky top-0">
                  <tr>
                    {parsed.headers.map((h) => (
                      <th key={h} className="px-2 py-1.5 text-left font-medium whitespace-nowrap">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {parsed.rows.slice(0, 5).map((r, i) => (
                    <tr key={i} className="border-t">
                      {parsed.headers.map((h) => (
                        <td key={h} className="px-2 py-1 whitespace-nowrap max-w-[160px] truncate">
                          {r[h]}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setParsed(null)}>
                Cambiar archivo
              </Button>
              <Button onClick={run} disabled={busy} className="bg-[#2f6bff] hover:bg-[#1a55e8] text-white">
                {busy ? "Importando…" : `Importar ${parsed.rows.length} filas`}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
