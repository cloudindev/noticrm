"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ChevronDown, Settings2 } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { categoryColor, categoryTree, groupSelection, toggleCategory, type CategoryDTO, type CategoryNode } from "../categories";

import { setCompanyCategories } from "../category-actions";

/** One chip per type: "Cliente · Arquitectos, Tiendas". */
export function CategoryChips({ tree, ids, className }: { tree: CategoryNode[]; ids: Iterable<string>; className?: string }) {
  const groups = groupSelection(tree, ids);
  if (!groups.length) return null;
  return (
    <span className={cn("flex flex-wrap items-center gap-1 min-w-0", className)}>
      {groups.map(({ type, subs }) => (
        <span
          key={type.id}
          title={subs.length ? `${type.name} › ${subs.map((s) => s.name).join(", ")}` : type.name}
          className={cn("inline-flex max-w-full items-center rounded-md border px-1.5 py-0.5 text-xs font-medium", categoryColor(type.color).chip)}
        >
          <span className="truncate">
            {type.name}
            {subs.length > 0 && <span className="font-normal opacity-80"> · {subs.map((s) => s.name).join(", ")}</span>}
          </span>
        </span>
      ))}
    </span>
  );
}

interface PickerProps {
  categories: CategoryDTO[];
  value: string[];
  onToggle: (id: string) => void;
  trigger: React.ReactNode;
  triggerClassName?: string;
  disabled?: boolean;
  /** Settings link for admins ("Gestionar tipos"). */
  manageHref?: string;
  align?: "start" | "end";
}

/** Multi-select popover: types with their subtypes indented below. Stays open while toggling. */
export function CategoryPicker({ categories, value, onToggle, trigger, triggerClassName, disabled, manageHref, align = "start" }: PickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const tree = useMemo(() => categoryTree(categories), [categories]);
  const selected = new Set(value);
  const searching = query.trim() !== "";

  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) setQuery("");
      }}
    >
      <PopoverTrigger disabled={disabled} className={triggerClassName}>
        {trigger}
      </PopoverTrigger>
      <PopoverContent className="w-[260px] p-0" align={align}>
        {tree.length === 0 ? (
          <div className="p-4 text-center text-xs text-muted-foreground space-y-2">
            <p>Aún no hay tipos de empresa.</p>
            {manageHref ? (
              <Link href={manageHref} className="inline-flex font-medium text-[#2f6bff] hover:underline">
                Crear tipos en Ajustes
              </Link>
            ) : (
              <p>Pide a un administrador que los cree en Ajustes.</p>
            )}
          </div>
        ) : (
          <Command>
            <CommandInput placeholder="Buscar tipo…" value={query} onValueChange={setQuery} className="h-9 text-xs" />
            <CommandList className="max-h-[300px]">
              <CommandEmpty>Sin resultados.</CommandEmpty>
              <CommandGroup>
                {tree.map((t) => (
                  <React.Fragment key={t.id}>
                    <CommandItem value={t.name} onSelect={() => onToggle(t.id)} className="text-xs cursor-pointer gap-2">
                      <Checkbox checked={selected.has(t.id)} className="h-3.5 w-3.5 pointer-events-none" />
                      <span className={cn("h-2 w-2 rounded-full shrink-0", categoryColor(t.color).dot)} />
                      <span className="truncate font-medium">{t.name}</span>
                    </CommandItem>
                    {t.children.map((c) => (
                      <CommandItem
                        key={c.id}
                        value={`${t.name} › ${c.name}`}
                        onSelect={() => onToggle(c.id)}
                        className={cn("text-xs cursor-pointer gap-2", !searching && "pl-7")}
                      >
                        <Checkbox checked={selected.has(c.id)} className="h-3.5 w-3.5 pointer-events-none" />
                        <span className="truncate">
                          {searching && <span className="text-muted-foreground">{t.name} › </span>}
                          {c.name}
                        </span>
                      </CommandItem>
                    ))}
                  </React.Fragment>
                ))}
              </CommandGroup>
            </CommandList>
            {manageHref && (
              <Link
                href={manageHref}
                className="flex items-center gap-2 border-t border-border/50 px-3 h-9 text-xs text-muted-foreground hover:text-foreground hover:bg-muted/40"
              >
                <Settings2 size={13} /> Gestionar tipos
              </Link>
            )}
          </Command>
        )}
      </PopoverContent>
    </Popover>
  );
}

/** Sidebar value on the company record: chips + picker, saved on every toggle (in order). */
export function CompanyCategoriesValue({
  tenantSlug,
  companyId,
  categories,
  initialIds,
  canEdit,
  manageHref,
  className,
}: {
  tenantSlug: string;
  companyId: string;
  categories: CategoryDTO[];
  initialIds: string[];
  canEdit: boolean;
  manageHref?: string;
  className?: string;
}) {
  const tree = useMemo(() => categoryTree(categories), [categories]);
  const [ids, setIds] = useState(initialIds);
  const [pending, setPending] = useState(0);
  // Take fresh server data (e.g. a type deleted in another tab), but not while our own saves are in
  // flight: an intermediate refresh would briefly undo the clicks still queued.
  const [synced, setSynced] = useState(initialIds);
  if (synced !== initialIds && pending === 0) {
    setSynced(initialIds);
    setIds(initialIds);
  }
  // Saves run one after another, each with the full selection at the time of the click.
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const confirmed = useRef(initialIds);

  const onToggle = (id: string) => {
    const next = toggleCategory(categories, ids, id);
    setIds(next);
    setPending((n) => n + 1);
    queue.current = queue.current.then(async () => {
      const res = await setCompanyCategories(tenantSlug, companyId, next).catch(() => ({ error: "No se pudo guardar el tipo" }));
      if ("error" in res) {
        toast.error(res.error);
        setIds(confirmed.current);
      } else confirmed.current = res.ids;
      setPending((n) => n - 1);
    });
  };

  const hasValue = groupSelection(tree, ids).length > 0;
  return (
    <CategoryPicker
      categories={categories}
      value={ids}
      onToggle={onToggle}
      disabled={!canEdit}
      manageHref={manageHref}
      triggerClassName={className}
      trigger={
        <>
          {hasValue ? (
            <CategoryChips tree={tree} ids={ids} className="py-1" />
          ) : (
            <span className="text-muted-foreground/50">{canEdit ? "Añadir…" : "—"}</span>
          )}
          {canEdit && <ChevronDown size={12} className="ml-auto shrink-0 text-muted-foreground opacity-60" />}
        </>
      }
    />
  );
}
