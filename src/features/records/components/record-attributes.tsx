"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Check, ChevronDown, ExternalLink } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { entityPath, formatDay, formatMoney, type EntityType } from "@/lib/crm-client";
import type { MemberItem } from "@/lib/queries";
import type { FieldDef } from "../fields";
import { updateRecordField, type SearchHit } from "../actions";
import { createCompany } from "@/features/companies/actions";
import { createPerson } from "@/features/people/actions";
import { EntityIcon, RecordPicker } from "./record-picker";
import { COUNTRIES, provincesFor } from "@/lib/geo";

export type RelationNames = Record<string, string>; // id -> display name

type Values = Record<string, unknown>;

interface Props {
  tenantSlug: string;
  entityType: EntityType;
  recordId: string;
  fields: FieldDef[];
  values: Values;
  members: MemberItem[];
  relationNames?: RelationNames;
  canEdit: boolean;
  /** Lets relation pickers create the company/contact inline ("Crear empresa «…»"). */
  canCreate?: boolean;
  onChange?: (field: string, value: unknown) => void;
}

/** A custom row (not a FieldDef) shown right after the field `after`, e.g. company types. */
export type AttributeSlot = { key: string; after: string; label: string; content: React.ReactNode };

export function RecordAttributes({ slots = [], ...props }: Props & { slots?: AttributeSlot[] }) {
  const groups: { name: string; fields: FieldDef[] }[] = [];
  for (const f of props.fields.filter((f) => f.type !== "textarea")) {
    const g = f.group ?? "Detalles";
    let group = groups.find((x) => x.name === g);
    if (!group) groups.push((group = { name: g, fields: [] }));
    group.fields.push(f);
  }
  return (
    <div className="space-y-7">
      {groups.map((g) => (
        <div key={g.name} className="space-y-2">
          <h4 className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">{g.name}</h4>
          <div className="space-y-0.5">
            {g.fields.map((f) => (
              <React.Fragment key={f.key}>
                <AttributeRow def={f} {...props} />
                {slots
                  .filter((s) => s.after === f.key)
                  .map((s) => (
                    <div key={s.key} className={rowCls}>
                      <span className="text-muted-foreground truncate" title={s.label}>
                        {s.label}
                      </span>
                      <div className="min-w-0">{s.content}</div>
                    </div>
                  ))}
              </React.Fragment>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function useFieldSaver({ tenantSlug, entityType, recordId, values, onChange }: Props, field: string) {
  const external = values[field] ?? null;
  const [value, setValue] = useState<unknown>(external);
  const [saving, setSaving] = useState(false);
  // Resync when this field's value changes upstream (adjust state during render). Comparing the
  // field's own value, not the whole object, keeps a save in flight from being clobbered when
  // another field's save lands first.
  const [synced, setSynced] = useState({ external, field });
  if (synced.external !== external || synced.field !== field) {
    setSynced({ external, field });
    setValue(external);
  }

  const save = async (next: unknown) => {
    const prev = value;
    const normalized = next === "" ? null : next;
    if ((normalized ?? null) === (prev ?? null)) return true;
    setValue(normalized);
    setSaving(true);
    const res = await updateRecordField(tenantSlug, entityType, recordId, field, normalized);
    setSaving(false);
    if ("error" in res) {
      toast.error(res.error);
      setValue(prev);
      return false;
    }
    setValue(res.value ?? null);
    onChange?.(field, res.value ?? null);
    for (const [k, v] of Object.entries(res.also ?? {})) onChange?.(k, v ?? null);
    return true;
  };
  return { value, save, saving };
}

const rowCls = "grid grid-cols-[118px_1fr] items-center min-h-[34px] gap-2 text-[13px]";
export const valueBtnCls =
  "w-full min-h-[30px] text-left px-2 -ml-2 rounded-md border border-transparent hover:border-border/70 hover:bg-muted/40 transition-colors flex items-center gap-1.5 truncate disabled:hover:bg-transparent disabled:hover:border-transparent disabled:cursor-default";

function Empty({ canEdit }: { canEdit: boolean }) {
  return <span className="text-muted-foreground/50">{canEdit ? "Añadir…" : "—"}</span>;
}

function AttributeRow(props: Props & { def: FieldDef }) {
  const { def } = props;
  return (
    <div className={rowCls}>
      <span className="text-muted-foreground truncate" title={def.label}>
        {def.label}
      </span>
      <div className="min-w-0">
        {def.type === "select" ? (
          <SelectValue {...props} />
        ) : def.type === "country" ? (
          <ComboValue {...props} options={[...COUNTRIES]} allowCustom placeholder="Buscar o escribir país…" />
        ) : def.type === "province" && provincesFor(props.values.addressCountry as string | null).length ? (
          <ComboValue {...props} options={provincesFor(props.values.addressCountry as string | null)} placeholder="Buscar provincia…" />
        ) : def.type === "user" ? (
          <UserValue {...props} />
        ) : def.type === "company" || def.type === "person" ? (
          <RelationValue {...props} />
        ) : (
          <InputValue {...props} />
        )}
      </div>
    </div>
  );
}

function displayValue(def: FieldDef, value: unknown) {
  if (value === null || value === undefined || value === "") return null;
  switch (def.type) {
    case "currency":
      return formatMoney(Number(value));
    case "percent":
      return `${value}%`;
    case "date":
      return formatDay(String(value));
    case "url":
      return String(value).replace(/^https?:\/\//, "").replace(/\/$/, "");
    default:
      return String(value);
  }
}

function toInputValue(def: FieldDef, value: unknown) {
  if (value === null || value === undefined) return "";
  if (def.type === "date") return String(value).slice(0, 10);
  return String(value);
}

function InputValue(props: Props & { def: FieldDef }) {
  const { def, canEdit } = props;
  const { value, save, saving } = useFieldSaver(props, def.key);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editing) inputRef.current?.focus();
  }, [editing]);

  const start = () => {
    if (!canEdit) return;
    setDraft(toInputValue(def, value));
    setEditing(true);
  };
  const commit = async () => {
    const ok = await save(draft.trim());
    if (ok) setEditing(false);
  };

  if (editing) {
    return (
      <input
        ref={inputRef}
        type={def.type === "date" ? "date" : def.type === "email" ? "email" : "text"}
        inputMode={def.type === "number" || def.type === "currency" || def.type === "percent" ? "decimal" : undefined}
        value={draft}
        placeholder={def.placeholder}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit();
          if (e.key === "Escape") setEditing(false);
        }}
        disabled={saving}
        className="w-full h-[30px] px-2 -ml-2 rounded-md border border-[#2f6bff]/60 ring-2 ring-[#2f6bff]/15 bg-background outline-none text-[13px]"
      />
    );
  }

  const shown = displayValue(def, value);
  const href =
    shown && def.type === "email"
      ? `mailto:${value}`
      : shown && def.type === "phone"
        ? `tel:${value}`
        : shown && def.type === "url"
          ? String(value)
          : null;

  return (
    <div className="group/val flex items-center gap-1 min-w-0">
      <button type="button" onClick={start} disabled={!canEdit} className={cn(valueBtnCls, "font-medium")}>
        {shown ? <span className="truncate">{shown}</span> : <Empty canEdit={canEdit} />}
      </button>
      {href && (
        <a
          href={href}
          target={def.type === "url" ? "_blank" : undefined}
          rel="noreferrer"
          className="opacity-0 group-hover/val:opacity-100 text-muted-foreground hover:text-foreground shrink-0"
          title="Abrir"
        >
          <ExternalLink size={13} />
        </a>
      )}
    </div>
  );
}

function OptionList({
  options,
  selected,
  onPick,
  allowClear,
  search,
}: {
  options: { value: string; label: string; icon?: React.ReactNode; color?: string }[];
  selected: string | null;
  onPick: (v: string | null) => void;
  allowClear: boolean;
  search?: boolean;
}) {
  return (
    <Command>
      {search && <CommandInput placeholder="Buscar…" className="h-9 text-xs" />}
      <CommandList>
        <CommandGroup>
          {allowClear && selected && (
            <CommandItem value="__clear" onSelect={() => onPick(null)} className="text-xs text-muted-foreground cursor-pointer">
              Quitar
            </CommandItem>
          )}
          {options.map((o) => (
            <CommandItem key={o.value} value={o.label} onSelect={() => onPick(o.value)} className="text-xs cursor-pointer gap-2">
              {o.icon}
              {o.color && <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", o.color)} />}
              <span className="truncate">{o.label}</span>
              {o.value === selected && <Check size={14} className="ml-auto" />}
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </Command>
  );
}

function SelectValue(props: Props & { def: FieldDef }) {
  const { def, canEdit } = props;
  const { value, save } = useFieldSaver(props, def.key);
  const [open, setOpen] = useState(false);
  const option = def.options?.find((o) => o.value === value);
  const label = option?.label;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger disabled={!canEdit} className={valueBtnCls}>
        {option?.color ? (
          // Same chip as the list (e.g. opportunity stages): colored dot, outlined.
          <span className="inline-flex items-center gap-1.5 rounded-md border border-border/60 px-1.5 py-0.5 text-xs font-medium">
            <span className={cn("h-1.5 w-1.5 rounded-full", option.color)} />
            {label}
          </span>
        ) : label ? (
          <span className="inline-flex items-center rounded-md bg-muted px-1.5 py-0.5 text-xs font-medium border border-border/50">{label}</span>
        ) : (
          <Empty canEdit={canEdit} />
        )}
        {canEdit && <ChevronDown size={12} className="ml-auto text-muted-foreground opacity-60" />}
      </PopoverTrigger>
      <PopoverContent className="w-[220px] p-0" align="start">
        <OptionList
          options={def.options ?? []}
          selected={(value as string) ?? null}
          allowClear={!def.required}
          onPick={async (v) => {
            setOpen(false);
            await save(v);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

const foldText = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

/** Searchable list of plain-text options (country, the country's provinces); optionally any typed value. */
function ComboValue(props: Props & { def: FieldDef; options: string[]; allowCustom?: boolean; placeholder?: string }) {
  const { def, canEdit, options, allowCustom } = props;
  const { value, save } = useFieldSaver(props, def.key);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const current = (value as string | null) ?? null;
  const q = foldText(query);
  const shown = q ? options.filter((o) => foldText(o).includes(q)) : options;
  const custom = allowCustom && query.trim() && !options.some((o) => foldText(o) === q) ? query.trim() : null;
  const pick = async (v: string | null) => {
    setOpen(false);
    setQuery("");
    await save(v);
  };
  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) setQuery("");
      }}
    >
      <PopoverTrigger disabled={!canEdit} className={cn(valueBtnCls, "font-medium")}>
        {current ? <span className="truncate">{current}</span> : <Empty canEdit={canEdit} />}
        {canEdit && <ChevronDown size={12} className="ml-auto shrink-0 text-muted-foreground opacity-60" />}
      </PopoverTrigger>
      <PopoverContent className="w-[240px] p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput placeholder={props.placeholder ?? "Buscar…"} value={query} onValueChange={setQuery} className="h-9 text-xs" />
          <CommandList className="max-h-[280px]">
            {!shown.length && !custom && <CommandEmpty>Sin resultados.</CommandEmpty>}
            <CommandGroup>
              {current && !q && (
                <CommandItem value="__clear" onSelect={() => pick(null)} className="text-xs text-muted-foreground cursor-pointer">
                  Quitar
                </CommandItem>
              )}
              {/* A value saved before the list existed (or typed by hand) stays visible and selected. */}
              {current && !q && !options.includes(current) && (
                <CommandItem value={`__current`} onSelect={() => setOpen(false)} className="text-xs cursor-pointer">
                  <span className="truncate">{current}</span>
                  <Check size={14} className="ml-auto" />
                </CommandItem>
              )}
              {shown.map((o) => (
                <CommandItem key={o} value={o} onSelect={() => pick(o)} className="text-xs cursor-pointer">
                  <span className="truncate">{o}</span>
                  {o === current && <Check size={14} className="ml-auto" />}
                </CommandItem>
              ))}
              {custom && (
                <CommandItem value="__custom" onSelect={() => pick(custom)} className="text-xs cursor-pointer text-primary">
                  Usar «{custom}»
                </CommandItem>
              )}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

function UserValue(props: Props & { def: FieldDef }) {
  const { def, canEdit, members } = props;
  const { value, save } = useFieldSaver(props, def.key);
  const [open, setOpen] = useState(false);
  const member = members.find((m) => m.id === value);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger disabled={!canEdit} className={valueBtnCls}>
        {member ? (
          <>
            <Avatar className="h-5 w-5">
              {member.avatar && <AvatarImage src={member.avatar} alt={member.name} />}
              <AvatarFallback className="text-[9px] bg-[#00a4ef] text-white">{member.initials}</AvatarFallback>
            </Avatar>
            <span className="truncate font-medium">{member.name}</span>
          </>
        ) : (
          <Empty canEdit={canEdit} />
        )}
      </PopoverTrigger>
      <PopoverContent className="w-[240px] p-0" align="start">
        <OptionList
          search
          options={members.map((m) => ({
            value: m.id,
            label: m.name,
            icon: (
              <Avatar className="h-5 w-5">
                {m.avatar && <AvatarImage src={m.avatar} alt={m.name} />}
                <AvatarFallback className="text-[9px] bg-[#00a4ef] text-white">{m.initials}</AvatarFallback>
              </Avatar>
            ),
          }))}
          selected={(value as string) ?? null}
          allowClear
          onPick={async (v) => {
            setOpen(false);
            await save(v);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

function RelationValue(props: Props & { def: FieldDef }) {
  const { def, canEdit, canCreate, tenantSlug, relationNames, entityType, values } = props;
  const { value, save } = useFieldSaver(props, def.key);
  const type: EntityType = def.type === "company" ? "COMPANY" : "PERSON";
  const [names, setNames] = useState<RelationNames>(relationNames ?? {});
  // Merge newly provided names into the local cache (adjust state during render).
  const [syncedNames, setSyncedNames] = useState(relationNames);
  if (relationNames !== syncedNames) {
    setSyncedNames(relationNames);
    setNames((n) => ({ ...n, ...(relationNames ?? {}) }));
  }
  const id = (value as string) ?? null;
  const name = id ? names[id] : null;

  const createInline = async (text: string): Promise<SearchHit | null> => {
    const fd = new FormData();
    if (type === "COMPANY") {
      fd.append("name", text);
      const res = await createCompany(tenantSlug, fd);
      if ("error" in res) {
        toast.error(res.error);
        return null;
      }
      toast.success(`Empresa «${text}» creada`);
      return { id: res.companyId, type: "COMPANY", title: text, subtitle: null };
    }
    const [first, ...rest] = text.split(/\s+/);
    fd.append("name", first);
    if (rest.length) fd.append("lastName", rest.join(" "));
    // A contact created from a lead joins the lead's company.
    const companyId = entityType === "LEAD" ? (values.companyId as string | null | undefined) : null;
    if (companyId) fd.append("companyId", companyId);
    const res = await createPerson(tenantSlug, fd);
    if ("error" in res) {
      toast.error(res.error);
      return null;
    }
    toast.success(`Contacto «${text}» creado`);
    return { id: res.personId, type: "PERSON", title: text, subtitle: null };
  };

  return (
    <div className="group/val flex items-center gap-1 min-w-0">
      <RecordPicker
        tenantSlug={tenantSlug}
        types={[type]}
        selectedId={id}
        disabled={!canEdit}
        placeholder={type === "COMPANY" ? "Buscar o crear empresa…" : "Buscar o crear persona…"}
        onCreate={canEdit && canCreate ? createInline : undefined}
        createLabel={type === "COMPANY" ? "Crear empresa" : "Crear contacto"}
        triggerClassName={valueBtnCls}
        trigger={
          id ? (
            <>
              <EntityIcon type={type} size={9} />
              <span className="truncate font-medium">{name ?? "Ver registro"}</span>
            </>
          ) : (
            <Empty canEdit={canEdit} />
          )
        }
        onSelect={async (hit) => {
          if (hit) setNames((n) => ({ ...n, [hit.id]: hit.title }));
          await save(hit?.id ?? null);
        }}
      />
      {id && (
        <Link
          href={entityPath(tenantSlug, type, id)}
          className="opacity-0 group-hover/val:opacity-100 text-muted-foreground hover:text-foreground shrink-0"
          title="Abrir registro"
        >
          <ExternalLink size={13} />
        </Link>
      )}
    </div>
  );
}

/** Large inline-editable description (textarea field). */
export function EditableDescription(props: Props & { field: string; placeholder?: string }) {
  const { canEdit, field } = props;
  const { value, save, saving } = useFieldSaver(props, field);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");

  if (editing) {
    return (
      <div className="space-y-2">
        <textarea
          autoFocus
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          rows={5}
          className="w-full rounded-lg border border-[#2f6bff]/50 ring-2 ring-[#2f6bff]/10 bg-background p-3 text-sm outline-none resize-y"
          placeholder={props.placeholder}
        />
        <div className="flex gap-2 justify-end">
          <button type="button" className="text-xs px-3 h-7 rounded-md hover:bg-muted" onClick={() => setEditing(false)}>
            Cancelar
          </button>
          <button
            type="button"
            disabled={saving}
            className="text-xs px-3 h-7 rounded-md bg-[#2f6bff] text-white hover:bg-[#1a55e8] disabled:opacity-60"
            onClick={async () => {
              if (await save(draft.trim())) setEditing(false);
            }}
          >
            Guardar
          </button>
        </div>
      </div>
    );
  }
  return (
    <button
      type="button"
      disabled={!canEdit}
      onClick={() => {
        setDraft((value as string) ?? "");
        setEditing(true);
      }}
      className="w-full text-left rounded-lg border border-transparent hover:border-border/60 hover:bg-muted/30 p-3 -m-3 text-sm whitespace-pre-wrap leading-relaxed disabled:hover:bg-transparent disabled:hover:border-transparent"
    >
      {(value as string) || <span className="text-muted-foreground/60">{canEdit ? props.placeholder ?? "Añadir descripción…" : "Sin descripción"}</span>}
    </button>
  );
}
