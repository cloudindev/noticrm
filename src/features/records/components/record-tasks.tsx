"use client";

import React, { useState } from "react";
import { toast } from "sonner";
import { Plus, Trash2, CheckSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import type { EntityType } from "@/lib/crm-client";
import type { MemberItem, TaskDTO } from "@/lib/queries";
import { createTask, deleteTask, updateTaskStatus } from "@/features/tasks/actions";
import { InlineTaskCreator } from "@/features/tasks/components/inline-task-creator";
import { DueLabel } from "@/features/tasks/components/due-label";

interface Props {
  tenantSlug: string;
  entityType: EntityType;
  entityId: string;
  recordName: string;
  tasks: TaskDTO[];
  members: MemberItem[];
  currentUserId: string;
  canCreate?: boolean;
  /** Delete rights; members can always delete tasks assigned to themselves. */
  canDelete?: boolean;
}

export function RecordTasks({
  tenantSlug,
  entityType,
  entityId,
  recordName,
  tasks: initial,
  members,
  currentUserId,
  canCreate = true,
  canDelete = true,
}: Props) {
  const [tasks, setTasks] = useState(initial);
  const [creating, setCreating] = useState(false);
  // Resync the optimistic list when the server sends new tasks (adjust state during render).
  const [syncedTasks, setSyncedTasks] = useState(initial);
  if (initial !== syncedTasks) {
    setSyncedTasks(initial);
    setTasks(initial);
  }

  const toggle = async (t: TaskDTO) => {
    setTasks((prev) => prev.map((x) => (x.id === t.id ? { ...x, completed: !t.completed } : x)));
    const res = await updateTaskStatus(tenantSlug, t.id, !t.completed);
    if ("error" in res) {
      toast.error(res.error);
      setTasks((prev) => prev.map((x) => (x.id === t.id ? { ...x, completed: t.completed } : x)));
    }
  };

  const remove = async (t: TaskDTO) => {
    if (!confirm(`¿Eliminar la tarea «${t.title}»?`)) return;
    setTasks((prev) => prev.filter((x) => x.id !== t.id));
    const res = await deleteTask(tenantSlug, t.id);
    if ("error" in res) {
      toast.error(res.error);
      setTasks((prev) => [t, ...prev]);
    }
  };

  const create = async (title: string, createMore: boolean, assigneeId?: string, _rid?: string, _rtype?: string, date?: Date) => {
    if (!createMore) setCreating(false);
    const due = date ? new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 12)).toISOString() : null;
    const res = await createTask(tenantSlug, title, due, assigneeId ?? null, entityId, entityType);
    if ("error" in res) return toast.error(res.error);
    const member = members.find((m) => m.id === (assigneeId || currentUserId));
    setTasks((prev) => [
      {
        id: res.task.id,
        title: res.task.title,
        completed: false,
        dueDate: res.task.dueDate,
        createdAt: res.task.createdAt,
        assignee: member ? { id: member.id, name: member.name, initials: member.initials, avatar: member.avatar } : null,
        record: { type: entityType, id: entityId, name: recordName },
      },
      ...prev,
    ]);
  };

  const open = tasks.filter((t) => !t.completed);
  const done = tasks.filter((t) => t.completed);

  return (
    <div className="space-y-4">
      {creating ? (
        <InlineTaskCreator
          tenantSlug={tenantSlug}
          members={members}
          currentUserId={currentUserId}
          defaultRecord={{ id: entityId, name: recordName, type: entityType }}
          onClose={() => setCreating(false)}
          onSave={create}
        />
      ) : (
        canCreate && (
          <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setCreating(true)}>
            <Plus size={14} /> Nueva tarea
          </Button>
        )
      )}

      {tasks.length === 0 && !creating && (
        <div className="flex flex-col items-center justify-center py-10 text-center text-muted-foreground">
          <CheckSquare size={28} className="opacity-30 mb-2" />
          <p className="text-sm">No hay tareas vinculadas a este registro.</p>
        </div>
      )}

      {[...open, ...done].length > 0 && (
        <div className="border border-border/50 rounded-xl divide-y divide-border/40 bg-background">
          {[...open, ...done].map((t) => {
            return (
              <div key={t.id} className={`group flex items-center gap-3 px-4 py-2.5 ${t.completed ? "opacity-60" : ""}`}>
                <Checkbox checked={t.completed} onCheckedChange={() => toggle(t)} className="rounded-full h-4 w-4" />
                <span className={`flex-1 text-[13px] font-medium truncate ${t.completed ? "line-through text-muted-foreground" : ""}`}>
                  {t.title}
                </span>
                <DueLabel dueDate={t.dueDate} completed={t.completed} className="text-xs shrink-0" />
                {t.assignee && (
                  <Avatar className="h-5 w-5" title={t.assignee.name}>
                    {t.assignee.avatar && <AvatarImage src={t.assignee.avatar} alt={t.assignee.name} />}
                    <AvatarFallback className="text-[8px] bg-[#00a4ef] text-white">{t.assignee.initials}</AvatarFallback>
                  </Avatar>
                )}
                {(canDelete || t.assignee?.id === currentUserId) && (
                  <button
                    type="button"
                    onClick={() => remove(t)}
                    className="sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 text-muted-foreground hover:text-red-600"
                    title="Eliminar"
                    aria-label="Eliminar tarea"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
