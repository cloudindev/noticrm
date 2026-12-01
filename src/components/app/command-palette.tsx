"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BarChart2, Building2, CheckSquare, Home, Mail, Receipt, Settings, Search, Target, Users } from "lucide-react";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { EntityIcon, useRecordSearch } from "@/features/records/components/record-picker";
import { entityPath } from "@/lib/crm-client";

const Ctx = createContext<{ open: () => void }>({ open: () => {} });
export const useCommandPalette = () => useContext(Ctx);

export type PaletteAccess = { companies: boolean; people: boolean; leads: boolean; tasks: boolean; admin: boolean };
const FULL_ACCESS: PaletteAccess = { companies: true, people: true, leads: true, tasks: true, admin: true };

export function CommandPaletteProvider({
  tenantSlug,
  billingEnabled,
  access = FULL_ACCESS,
  children,
}: {
  tenantSlug: string;
  billingEnabled: boolean;
  /** Sections the member can open (same flags as the sidebar), so "Ir a" never links to a 404. */
  access?: PaletteAccess;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [isOpen, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const { results, loading } = useRecordSearch(tenantSlug, query, undefined, isOpen && query.trim().length > 0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Clear the query whenever the palette closes (adjust state during render, no effect).
  const [wasOpen, setWasOpen] = useState(isOpen);
  if (isOpen !== wasOpen) {
    setWasOpen(isOpen);
    if (!isOpen) setQuery("");
  }

  const go = useCallback(
    (href: string) => {
      setOpen(false);
      router.push(href);
    },
    [router]
  );

  const nav = [
    { label: "Inicio", href: `/${tenantSlug}/home`, icon: <Home size={14} />, show: true },
    { label: "Empresas", href: `/${tenantSlug}/companies`, icon: <Building2 size={14} />, show: access.companies },
    { label: "Personas", href: `/${tenantSlug}/people`, icon: <Users size={14} />, show: access.people },
    { label: "Oportunidades", href: `/${tenantSlug}/leads`, icon: <Target size={14} />, show: access.leads },
    { label: "Tareas", href: `/${tenantSlug}/tasks`, icon: <CheckSquare size={14} />, show: access.tasks },
    { label: "Correos", href: `/${tenantSlug}/emails`, icon: <Mail size={14} />, show: true },
    { label: "Informes", href: `/${tenantSlug}/reports`, icon: <BarChart2 size={14} />, show: access.admin },
    { label: "Facturación", href: `/${tenantSlug}/billing`, icon: <Receipt size={14} />, show: billingEnabled },
    { label: "Ajustes", href: `/${tenantSlug}/settings/general`, icon: <Settings size={14} />, show: true },
  ].filter((n) => n.show);

  const q = query.trim().toLowerCase();
  const navMatches = nav.filter((n) => !q || n.label.toLowerCase().includes(q));

  return (
    <Ctx.Provider value={{ open: () => setOpen(true) }}>
      {children}
      <CommandDialog open={isOpen} onOpenChange={setOpen} title="Buscar" description="Busca registros o navega" className="sm:max-w-xl">
        <Command shouldFilter={false}>
          <CommandInputWrapper query={query} setQuery={setQuery} />
          <CommandList className="max-h-[420px]">
            {q && !loading && results.length === 0 && navMatches.length === 0 && <CommandEmpty>Sin resultados para «{query}».</CommandEmpty>}
            {results.length > 0 && (
              <CommandGroup heading="Registros">
                {results.map((r) => (
                  <CommandItem
                    key={`${r.type}-${r.id}`}
                    value={`${r.type}-${r.id}`}
                    onSelect={() => go(entityPath(tenantSlug, r.type, r.id))}
                    className="gap-2.5 py-2 cursor-pointer"
                  >
                    <EntityIcon type={r.type} size={11} />
                    <span className="font-medium truncate">{r.title}</span>
                    {r.subtitle && <span className="text-xs text-muted-foreground truncate">{r.subtitle}</span>}
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
            {navMatches.length > 0 && (
              <CommandGroup heading="Ir a">
                {navMatches.map((n) => (
                  <CommandItem key={n.href} value={`nav-${n.label}`} onSelect={() => go(n.href)} className="gap-2.5 cursor-pointer">
                    <span className="text-muted-foreground">{n.icon}</span>
                    {n.label}
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </CommandDialog>
    </Ctx.Provider>
  );
}

function CommandInputWrapper({ query, setQuery }: { query: string; setQuery: (q: string) => void }) {
  return <CommandInput value={query} onValueChange={setQuery} placeholder="Busca empresas, personas, oportunidades…" />;
}

export function SearchButton() {
  const { open } = useCommandPalette();
  return (
    <button
      type="button"
      onClick={open}
      className="flex w-full items-center gap-2 rounded-md border border-border/70 bg-background px-2.5 h-8 text-[13px] text-muted-foreground hover:text-foreground hover:border-border transition-colors"
    >
      <Search size={14} />
      <span>Buscar</span>
      <kbd className="ml-auto rounded border border-border/70 bg-muted/60 px-1 font-mono text-[10px]">⌘K</kbd>
    </button>
  );
}
