"use client";

import React, { useEffect, useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { globalSearch, type SearchHit } from "@/features/records/actions";
import type { EntityType } from "@/lib/crm-client";
import { Building2, Target, User, Check, Loader2, Plus } from "lucide-react";

export function useRecordSearch(tenantSlug: string, query: string, types: EntityType[] | undefined, enabled = true) {
  const [results, setResults] = useState<SearchHit[]>([]);
  const [loading, setLoading] = useState(false);
  const typesKey = types?.join(",") ?? "";
  // Flag loading as soon as a new search is due (same trigger as the effect below), during render.
  const [requested, setRequested] = useState({ tenantSlug, query, typesKey, enabled: false });
  if (
    requested.tenantSlug !== tenantSlug ||
    requested.query !== query ||
    requested.typesKey !== typesKey ||
    requested.enabled !== enabled
  ) {
    setRequested({ tenantSlug, query, typesKey, enabled });
    if (enabled) setLoading(true);
  }
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    const handle = setTimeout(async () => {
      const hits = await globalSearch(tenantSlug, query, typesKey ? (typesKey.split(",") as EntityType[]) : undefined);
      if (!cancelled) {
        setResults(hits);
        setLoading(false);
      }
    }, 180);
    return () => {
      cancelled = true;
      clearTimeout(handle);
    };
  }, [tenantSlug, query, typesKey, enabled]);
  return { results, loading };
}

export const EntityIcon = ({ type, size = 12 }: { type: EntityType; size?: number }) => {
  const cls = "flex items-center justify-center rounded-[4px] text-white shrink-0";
  if (type === "COMPANY")
    return (
      <span className={`${cls} bg-[#2f6bff]`} style={{ width: size + 6, height: size + 6 }}>
        <Building2 size={size} strokeWidth={2.5} />
      </span>
    );
  if (type === "PERSON")
    return (
      <span className={`${cls} bg-emerald-500`} style={{ width: size + 6, height: size + 6 }}>
        <User size={size} strokeWidth={2.5} />
      </span>
    );
  return (
    <span className={`${cls} bg-[#f26522]`} style={{ width: size + 6, height: size + 6 }}>
      <Target size={size} strokeWidth={2.5} />
    </span>
  );
};

interface RecordPickerProps {
  tenantSlug: string;
  types: EntityType[];
  selectedId?: string | null;
  onSelect: (hit: SearchHit | null) => void;
  trigger: React.ReactNode;
  allowClear?: boolean;
  placeholder?: string;
  triggerClassName?: string;
  disabled?: boolean;
  /** When set, typing a name with no exact match offers "{createLabel} «text»"; resolves to the new record. */
  onCreate?: (text: string) => Promise<SearchHit | null>;
  createLabel?: string;
}

const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

export function RecordPicker({
  tenantSlug,
  types,
  selectedId,
  onSelect,
  trigger,
  allowClear = true,
  placeholder = "Buscar…",
  triggerClassName,
  disabled,
  onCreate,
  createLabel = "Crear",
}: RecordPickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const { results, loading } = useRecordSearch(tenantSlug, query, types, open);
  const text = query.trim();
  const canOfferCreate = !!onCreate && text !== "" && !results.some((r) => fold(r.title) === fold(text));

  const create = async () => {
    if (!onCreate || creating || !text) return;
    setCreating(true);
    const hit = await onCreate(text);
    setCreating(false);
    if (hit) {
      onSelect(hit);
      setOpen(false);
      setQuery("");
    }
  };

  return (
    <Popover open={open} onOpenChange={(o) => !creating && setOpen(o)}>
      <PopoverTrigger disabled={disabled} className={triggerClassName}>
        {trigger}
      </PopoverTrigger>
      <PopoverContent className="w-[280px] p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput placeholder={placeholder} value={query} onValueChange={setQuery} className="h-9 text-xs" />
          <CommandList>
            {!loading && !canOfferCreate && <CommandEmpty>Sin resultados.</CommandEmpty>}
            <CommandGroup>
              {allowClear && selectedId && (
                <CommandItem
                  value="__clear"
                  onSelect={() => {
                    onSelect(null);
                    setOpen(false);
                  }}
                  className="text-xs text-muted-foreground cursor-pointer"
                >
                  Quitar selección
                </CommandItem>
              )}
              {results.map((hit) => (
                <CommandItem
                  key={`${hit.type}-${hit.id}`}
                  value={`${hit.type}-${hit.id}`}
                  onSelect={() => {
                    onSelect(hit);
                    setOpen(false);
                    setQuery("");
                  }}
                  className="text-xs cursor-pointer gap-2"
                >
                  <EntityIcon type={hit.type} size={10} />
                  <span className="font-medium truncate">{hit.title}</span>
                  {hit.subtitle && <span className="text-muted-foreground truncate">{hit.subtitle}</span>}
                  {hit.id === selectedId && <Check size={14} className="ml-auto" />}
                </CommandItem>
              ))}
              {canOfferCreate && (
                <CommandItem value="__create" disabled={creating} onSelect={() => void create()} className="text-xs cursor-pointer gap-2 text-primary">
                  {creating ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
                  <span className="truncate">
                    {createLabel} «{text}»
                  </span>
                </CommandItem>
              )}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
