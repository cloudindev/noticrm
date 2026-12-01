"use client";

import React, { useState } from "react";
import { buttonVariants } from "@/components/ui/button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator } from "@/components/ui/command";
import { cn } from "@/lib/utils";
import { Check, ChevronsUpDown, Loader2, Plus } from "lucide-react";

export type ComboOption = { id: string; label: string; group?: string };
export type ComboCreateInput = { name: string; lastName?: string; email?: string };

interface CreatableComboboxProps {
  kind: "company" | "person";
  options: ComboOption[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  /** Trigger content when something is selected (the placeholder is rendered otherwise). */
  selectedContent?: React.ReactNode;
  canCreate: boolean;
  /** Creates the record and selects it; resolves to true on success. */
  onCreate: (input: ComboCreateInput) => Promise<boolean>;
}

const COPY = {
  company: { search: "Buscar empresa...", empty: "No se encontraron empresas.", create: "Crear empresa", new: "Nueva empresa…" },
  person: { search: "Buscar contacto...", empty: "No se encontraron contactos.", create: "Crear contacto", new: "Nuevo contacto…" },
} as const;

const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();

/** "Ana López García" → { name: "Ana", lastName: "López García" }. */
export function splitFullName(full: string) {
  const parts = full.trim().split(/\s+/).filter(Boolean);
  return { name: parts[0] ?? "", lastName: parts.slice(1).join(" ") };
}

/**
 * Searchable picker that can also create the record inline: typing a name with no exact match
 * offers "Crear … «texto»", and "Nueva …" opens a tiny form (name, plus surname/email for contacts).
 * The form lives in a portal outside the parent <form>, and uses type="button" only, so it never
 * submits the surrounding dialog.
 */
export function CreatableCombobox({ kind, options, selectedId, onSelect, selectedContent, canCreate, onCreate }: CreatableComboboxProps) {
  const copy = COPY[kind];
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<"list" | "form">("list");
  const [form, setForm] = useState({ name: "", lastName: "", email: "" });
  const [creating, setCreating] = useState(false);

  const onOpenChange = (next: boolean) => {
    if (creating) return;
    setOpen(next);
    if (!next) {
      setQuery("");
      setMode("list");
    }
  };

  const q = norm(query);
  const matches = q ? options.filter((o) => norm(o.label).includes(q)) : options;
  const exact = q !== "" && options.some((o) => norm(o.label) === q);
  const groups: { name: string | undefined; items: ComboOption[] }[] = [];
  for (const o of matches) {
    const g = groups.find((x) => x.name === o.group);
    if (g) g.items.push(o);
    else groups.push({ name: o.group, items: [o] });
  }

  const create = async (input: ComboCreateInput) => {
    if (!input.name.trim() || creating) return;
    setCreating(true);
    const ok = await onCreate(input);
    setCreating(false);
    if (ok) {
      setOpen(false);
      setQuery("");
      setMode("list");
    }
  };

  const openForm = () => {
    const text = query.trim();
    setForm(kind === "person" ? { ...splitFullName(text), email: "" } : { name: text, lastName: "", email: "" });
    setMode("form");
  };

  const submitForm = () =>
    create(kind === "person" ? { name: form.name, lastName: form.lastName, email: form.email } : { name: form.name });

  const onFormKey = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      void submitForm();
    }
  };

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger className={cn(buttonVariants({ variant: "outline" }), "w-full justify-between hover:bg-muted/50")}>
        {selectedContent ?? <span className="text-muted-foreground font-normal">No especificado</span>}
        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
      </PopoverTrigger>
      <PopoverContent className="w-(--anchor-width) min-w-[260px] p-0" align="start">
        {mode === "form" ? (
          <div className="p-3 space-y-2.5">
            <div className="text-xs font-semibold text-muted-foreground">{kind === "company" ? "Nueva empresa" : "Nuevo contacto"}</div>
            {kind === "company" ? (
              <Input autoFocus placeholder="Nombre de la empresa" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} onKeyDown={onFormKey} />
            ) : (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <Input autoFocus placeholder="Nombre" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} onKeyDown={onFormKey} />
                  <Input placeholder="Apellidos" value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} onKeyDown={onFormKey} />
                </div>
                <Input type="email" placeholder="Email (opcional)" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} onKeyDown={onFormKey} />
              </>
            )}
            <div className="flex justify-end gap-2 pt-1">
              <Button type="button" variant="ghost" size="sm" disabled={creating} onClick={() => setMode("list")}>
                Volver
              </Button>
              <Button type="button" size="sm" disabled={creating || !form.name.trim()} onClick={() => void submitForm()}>
                {creating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Crear"}
              </Button>
            </div>
          </div>
        ) : (
          <Command shouldFilter={false}>
            <CommandInput placeholder={copy.search} value={query} onValueChange={setQuery} />
            <CommandList>
              {matches.length === 0 && !(canCreate && q) && <div className="py-6 text-center text-sm text-muted-foreground">{copy.empty}</div>}
              {groups.map((g) => (
                <CommandGroup key={g.name ?? "_"} heading={g.name}>
                  {g.items.map((o) => (
                    <CommandItem
                      key={o.id}
                      value={o.id}
                      onSelect={() => {
                        onSelect(o.id === selectedId ? null : o.id);
                        onOpenChange(false);
                      }}
                    >
                      <Check className={cn("mr-2 h-4 w-4", selectedId === o.id ? "opacity-100" : "opacity-0")} />
                      <span className="truncate">{o.label}</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              ))}
              {canCreate && (
                <>
                  {matches.length > 0 && <CommandSeparator />}
                  <CommandGroup>
                    {q && !exact && (
                      <CommandItem
                        value="__create"
                        disabled={creating}
                        onSelect={() => void create(kind === "person" ? splitFullName(query) : { name: query.trim() })}
                        className="text-primary"
                      >
                        {creating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
                        <span className="truncate">
                          {copy.create} «{query.trim()}»
                        </span>
                      </CommandItem>
                    )}
                    <CommandItem value="__new" disabled={creating} onSelect={openForm} className="text-muted-foreground">
                      <Plus className="mr-2 h-4 w-4" />
                      {copy.new}
                    </CommandItem>
                  </CommandGroup>
                </>
              )}
            </CommandList>
          </Command>
        )}
      </PopoverContent>
    </Popover>
  );
}
