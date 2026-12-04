"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, CornerDownRight, Loader2, Plus, Sparkles, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { inputCls, primaryBtn } from "@/features/invoicing/components/ui";
import { CATEGORY_COLORS, MAX_CATEGORY_NAME, SUGGESTED_CATEGORIES, categoryColor, categoryTree, type CategoryDTO } from "../categories";
import {
  addSuggestedCompanyCategories,
  createCompanyCategory,
  deleteCompanyCategory,
  moveCompanyCategory,
  updateCompanyCategory,
} from "../category-actions";

type Row = CategoryDTO & { count: number };
type Res = { success: true } | { error: string };

const companies = (n: number) => (n === 1 ? "1 empresa" : `${n} empresas`);
const iconBtn =
  "inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30 disabled:pointer-events-none";

export function CompanyTypesManager({ tenantSlug, canManage, categories }: { tenantSlug: string; canManage: boolean; categories: Row[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [newType, setNewType] = useState("");
  const [addingSubTo, setAddingSubTo] = useState<string | null>(null);
  const [newSub, setNewSub] = useState("");
  const counts = new Map(categories.map((c) => [c.id, c.count]));
  const tree = categoryTree(categories);

  const run = async (key: string, fn: () => Promise<Res>, ok?: string) => {
    setBusy(key);
    const res = await fn().catch(() => ({ error: "Ha ocurrido un error inesperado" }) as Res);
    setBusy(null);
    if ("error" in res) {
      toast.error(res.error);
      return false;
    }
    if (ok) toast.success(ok);
    router.refresh();
    return true;
  };

  const addType = async () => {
    const name = newType.trim();
    if (!name) return;
    const color = Object.keys(CATEGORY_COLORS)[(tree.length + 1) % Object.keys(CATEGORY_COLORS).length];
    if (await run("new-type", () => createCompanyCategory(tenantSlug, { name, color }))) setNewType("");
  };

  const addSub = async (parentId: string) => {
    const name = newSub.trim();
    if (!name) return;
    if (await run(`new-sub-${parentId}`, () => createCompanyCategory(tenantSlug, { name, parentId }))) setNewSub("");
  };

  const remove = (c: CategoryDTO, subs: number) => {
    const n = counts.get(c.id) ?? 0;
    const what = c.parentId ? `el subtipo «${c.name}»` : `el tipo «${c.name}»${subs ? ` y sus ${subs === 1 ? "subtipo" : `${subs} subtipos`}` : ""}`;
    const msg = `¿Eliminar ${what}?${n ? `\n\nSe quitará de ${companies(n)}; las empresas no se borran.` : ""}`;
    if (confirm(msg)) void run(`del-${c.id}`, () => deleteCompanyCategory(tenantSlug, c.id), "Eliminado");
  };

  if (!tree.length) {
    return (
      <div className="space-y-4">
        <div className="rounded-xl border border-dashed border-border p-8 text-center">
          <p className="text-sm font-medium">Aún no hay tipos de empresa</p>
          <p className="mt-1 text-[13px] text-muted-foreground">
            {canManage ? `Empieza con los habituales (${SUGGESTED_CATEGORIES.map((s) => s.name).join(", ")}) o crea los tuyos.` : "Un administrador puede crearlos aquí."}
          </p>
          {canManage && (
            <Button
              className={cn("mt-4 gap-1.5", primaryBtn)}
              size="sm"
              disabled={busy !== null}
              onClick={() => run("suggested", () => addSuggestedCompanyCategories(tenantSlug))}
            >
              {busy === "suggested" ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
              Añadir tipos sugeridos
            </Button>
          )}
        </div>
        {canManage && <NewTypeInput value={newType} onChange={setNewType} onAdd={addType} busy={busy === "new-type"} />}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-border/60 divide-y divide-border/50">
        {tree.map((t, ti) => (
          <div key={t.id} className="py-1">
            <div className="group flex items-center gap-2 px-3 min-h-10">
              <ColorButton
                color={t.color}
                disabled={!canManage || busy !== null}
                onPick={(color) => run(`color-${t.id}`, () => updateCompanyCategory(tenantSlug, t.id, { color }))}
              />
              <NameEditor
                name={t.name}
                canEdit={canManage && busy === null}
                onSave={(name) => run(`name-${t.id}`, () => updateCompanyCategory(tenantSlug, t.id, { name }))}
                className="font-medium"
              />
              <span className="ml-auto shrink-0 text-xs text-muted-foreground tabular-nums">{companies(counts.get(t.id) ?? 0)}</span>
              {canManage && (
                <div className="flex shrink-0 items-center">
                  <button
                    type="button"
                    className={cn(iconBtn, "w-auto gap-1 px-2 text-xs")}
                    disabled={busy !== null}
                    onClick={() => {
                      setAddingSubTo(addingSubTo === t.id ? null : t.id);
                      setNewSub("");
                    }}
                  >
                    <Plus size={13} /> Subtipo
                  </button>
                  <button type="button" className={iconBtn} title="Subir" disabled={busy !== null || ti === 0} onClick={() => run(`mv-${t.id}`, () => moveCompanyCategory(tenantSlug, t.id, "up"))}>
                    <ArrowUp size={14} />
                  </button>
                  <button
                    type="button"
                    className={iconBtn}
                    title="Bajar"
                    disabled={busy !== null || ti === tree.length - 1}
                    onClick={() => run(`mv-${t.id}`, () => moveCompanyCategory(tenantSlug, t.id, "down"))}
                  >
                    <ArrowDown size={14} />
                  </button>
                  <button type="button" className={cn(iconBtn, "hover:text-red-600")} title="Eliminar" disabled={busy !== null} onClick={() => remove(t, t.children.length)}>
                    {busy === `del-${t.id}` ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                  </button>
                </div>
              )}
            </div>

            {t.children.map((c, ci) => (
              <div key={c.id} className="group flex items-center gap-2 pl-6 pr-3 min-h-9">
                <CornerDownRight size={13} className="shrink-0 text-muted-foreground/50" />
                <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", categoryColor(t.color).dot)} />
                <NameEditor
                  name={c.name}
                  canEdit={canManage && busy === null}
                  onSave={(name) => run(`name-${c.id}`, () => updateCompanyCategory(tenantSlug, c.id, { name }))}
                />
                <span className="ml-auto shrink-0 text-xs text-muted-foreground tabular-nums">{companies(counts.get(c.id) ?? 0)}</span>
                {canManage && (
                  <div className="flex shrink-0 items-center">
                    <button type="button" className={iconBtn} title="Subir" disabled={busy !== null || ci === 0} onClick={() => run(`mv-${c.id}`, () => moveCompanyCategory(tenantSlug, c.id, "up"))}>
                      <ArrowUp size={14} />
                    </button>
                    <button
                      type="button"
                      className={iconBtn}
                      title="Bajar"
                      disabled={busy !== null || ci === t.children.length - 1}
                      onClick={() => run(`mv-${c.id}`, () => moveCompanyCategory(tenantSlug, c.id, "down"))}
                    >
                      <ArrowDown size={14} />
                    </button>
                    <button type="button" className={cn(iconBtn, "hover:text-red-600")} title="Eliminar" disabled={busy !== null} onClick={() => remove(c, 0)}>
                      {busy === `del-${c.id}` ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                    </button>
                  </div>
                )}
              </div>
            ))}

            {addingSubTo === t.id && (
              <form
                className="flex items-center gap-2 pl-6 pr-3 py-1.5"
                onSubmit={(e) => {
                  e.preventDefault();
                  void addSub(t.id);
                }}
              >
                <CornerDownRight size={13} className="shrink-0 text-muted-foreground/50" />
                <input
                  autoFocus
                  value={newSub}
                  maxLength={MAX_CATEGORY_NAME}
                  onChange={(e) => setNewSub(e.target.value)}
                  onKeyDown={(e) => e.key === "Escape" && setAddingSubTo(null)}
                  placeholder={`Nuevo subtipo de ${t.name} (p. ej. Tiendas)`}
                  className={cn(inputCls, "max-w-xs")}
                />
                <Button type="submit" size="sm" className={primaryBtn} disabled={!newSub.trim() || busy !== null}>
                  {busy === `new-sub-${t.id}` ? <Loader2 size={14} className="animate-spin" /> : "Añadir"}
                </Button>
                <Button type="button" size="sm" variant="ghost" onClick={() => setAddingSubTo(null)}>
                  Cancelar
                </Button>
              </form>
            )}
          </div>
        ))}
      </div>

      {canManage && <NewTypeInput value={newType} onChange={setNewType} onAdd={addType} busy={busy === "new-type"} />}
      {canManage && <p className="text-xs text-muted-foreground">Haz clic en un nombre para cambiarlo. Al marcar un subtipo en una empresa se marca también su tipo.</p>}
    </div>
  );
}

function NewTypeInput({ value, onChange, onAdd, busy }: { value: string; onChange: (v: string) => void; onAdd: () => void; busy: boolean }) {
  return (
    <form
      className="flex items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        onAdd();
      }}
    >
      <input value={value} maxLength={MAX_CATEGORY_NAME} onChange={(e) => onChange(e.target.value)} placeholder="Nuevo tipo (p. ej. Distribuidor)" className={cn(inputCls, "max-w-xs")} />
      <Button type="submit" size="sm" className={cn("gap-1.5", primaryBtn)} disabled={!value.trim() || busy}>
        {busy ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
        Añadir tipo
      </Button>
    </form>
  );
}

function NameEditor({ name, canEdit, onSave, className }: { name: string; canEdit: boolean; onSave: (name: string) => Promise<boolean>; className?: string }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(name);
  const commit = async () => {
    const next = draft.trim();
    if (!next || next === name) return setEditing(false);
    if (await onSave(next)) setEditing(false);
  };
  if (editing)
    return (
      <input
        autoFocus
        value={draft}
        maxLength={MAX_CATEGORY_NAME}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") void commit();
          if (e.key === "Escape") setEditing(false);
        }}
        className={cn(inputCls, "h-7 max-w-xs")}
      />
    );
  return (
    <button
      type="button"
      disabled={!canEdit}
      onClick={() => {
        setDraft(name);
        setEditing(true);
      }}
      className={cn("min-w-0 truncate rounded px-1 -mx-1 text-left text-[13px] hover:bg-muted/60 disabled:hover:bg-transparent disabled:cursor-default", className)}
    >
      {name}
    </button>
  );
}

function ColorButton({ color, disabled, onPick }: { color: string; disabled: boolean; onPick: (color: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        disabled={disabled}
        title="Color"
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md hover:bg-muted disabled:hover:bg-transparent"
      >
        <span className={cn("h-3 w-3 rounded-full", categoryColor(color).dot)} />
      </PopoverTrigger>
      <PopoverContent className="w-auto p-2" align="start">
        <div className="grid grid-cols-4 gap-1.5">
          {Object.entries(CATEGORY_COLORS).map(([key, c]) => (
            <button
              key={key}
              type="button"
              title={c.label}
              onClick={() => {
                setOpen(false);
                if (key !== color) onPick(key);
              }}
              className={cn("flex h-7 w-7 items-center justify-center rounded-md hover:bg-muted", key === color && "ring-2 ring-[#2f6bff]/40")}
            >
              <span className={cn("h-3.5 w-3.5 rounded-full", c.dot)} />
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
