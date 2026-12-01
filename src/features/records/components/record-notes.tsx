"use client";

import React, { useState } from "react";
import { toast } from "sonner";
import { MoreHorizontal, Pencil, StickyNote, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import type { EntityType } from "@/lib/crm-client";
import type { NoteDTO } from "@/lib/queries";
import { createNote, deleteNote, updateNote } from "../actions";
import { TimeAgo } from "./client-only";

interface Props {
  tenantSlug: string;
  entityType: EntityType;
  entityId: string;
  recordName: string;
  notes: NoteDTO[];
  currentUserId: string;
  isAdmin: boolean;
}

export function RecordNotes({ tenantSlug, entityType, entityId, recordName, notes: initial, currentUserId, isAdmin }: Props) {
  const [notes, setNotes] = useState(initial);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");

  // Resync the optimistic list when the server sends new notes (adjust state during render).
  const [syncedNotes, setSyncedNotes] = useState(initial);
  if (initial !== syncedNotes) {
    setSyncedNotes(initial);
    setNotes(initial);
  }

  const add = async () => {
    if (!draft.trim()) return;
    setSaving(true);
    const res = await createNote(tenantSlug, entityType, entityId, draft);
    setSaving(false);
    if ("error" in res) return toast.error(res.error);
    setNotes((n) => [{ ...res.note, authorId: currentUserId }, ...n]);
    setDraft("");
    toast.success("Nota guardada");
  };

  const remove = async (id: string) => {
    if (!confirm("¿Borrar esta nota?")) return;
    const prev = notes;
    setNotes((n) => n.filter((x) => x.id !== id));
    const res = await deleteNote(tenantSlug, id);
    if ("error" in res) {
      toast.error(res.error);
      setNotes(prev);
    }
  };

  const saveEdit = async (id: string) => {
    const res = await updateNote(tenantSlug, id, editDraft);
    if ("error" in res) return toast.error(res.error);
    setNotes((n) => n.map((x) => (x.id === id ? { ...x, content: editDraft.trim() } : x)));
    setEditingId(null);
  };

  return (
    <div className="space-y-5">
      <div className="border border-border/60 rounded-xl p-3 bg-background shadow-xs focus-within:border-[#2f6bff]/50 focus-within:ring-2 focus-within:ring-[#2f6bff]/10 transition-all">
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) add();
          }}
          className="w-full bg-transparent resize-none outline-none text-sm min-h-[72px]"
          placeholder={`Escribe una nota sobre ${recordName}…`}
        />
        <div className="flex items-center justify-between pt-2 border-t border-border/30">
          <span className="text-[11px] text-muted-foreground">⌘ + Enter para guardar</span>
          <Button size="sm" onClick={add} disabled={saving || !draft.trim()} className="bg-[#2f6bff] hover:bg-[#1a55e8] text-white">
            {saving ? "Guardando…" : "Guardar nota"}
          </Button>
        </div>
      </div>

      {notes.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-10 text-center text-muted-foreground">
          <StickyNote size={28} className="opacity-30 mb-2" />
          <p className="text-sm">Aún no hay notas.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {notes.map((n) => {
            const canManage = n.authorId === currentUserId || isAdmin;
            return (
              <div key={n.id} className="group border border-border/50 rounded-xl p-4 bg-muted/10">
                <div className="flex items-center justify-between mb-2">
                  <div className="text-xs text-muted-foreground">
                    <span className="font-semibold text-foreground">{n.authorName ?? "Alguien"}</span>
                    {" · "}
                    <TimeAgo iso={n.createdAt} />
                  </div>
                  {canManage && editingId !== n.id && (
                    <DropdownMenu>
                      <DropdownMenuTrigger
                        aria-label="Opciones de la nota"
                        className="sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 data-[popup-open]:opacity-100 h-6 w-6 inline-flex items-center justify-center rounded hover:bg-muted text-muted-foreground">
                        <MoreHorizontal size={14} />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-36">
                        <DropdownMenuItem
                          className="text-xs gap-2 cursor-pointer"
                          onClick={() => {
                            setEditingId(n.id);
                            setEditDraft(n.content);
                          }}
                        >
                          <Pencil size={13} /> Editar
                        </DropdownMenuItem>
                        <DropdownMenuItem className="text-xs gap-2 cursor-pointer text-red-600" onClick={() => remove(n.id)}>
                          <Trash2 size={13} /> Borrar
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </div>
                {editingId === n.id ? (
                  <div className="space-y-2">
                    <textarea
                      autoFocus
                      value={editDraft}
                      onChange={(e) => setEditDraft(e.target.value)}
                      className="w-full rounded-md border border-border bg-background p-2 text-sm outline-none min-h-[80px]"
                    />
                    <div className="flex justify-end gap-2">
                      <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>
                        Cancelar
                      </Button>
                      <Button size="sm" onClick={() => saveEdit(n.id)}>
                        Guardar
                      </Button>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm whitespace-pre-wrap leading-relaxed">{n.content}</p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
