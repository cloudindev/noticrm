"use client";

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { 
  Plus, 
  ListFilter, 
  LayoutGrid,
  Calendar,
  User as UserIcon,
  ArrowUpRight,
  MoreHorizontal,
  CheckSquare, 
  Trash2,
  Clock,
  ArrowDownUp,
  Rows3,
  X
} from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { InlineTaskCreator } from './inline-task-creator';
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
  DropdownMenuPortal
} from '@/components/ui/dropdown-menu';
import { Switch } from '@/components/ui/switch';

import { createTask, updateTaskStatus, deleteTask, updateTask } from '../actions';
import { useTransition } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { addDays, endOfWeek, isBefore, isToday, nextMonday, startOfDay } from 'date-fns';
import type { MemberItem, TaskDTO } from '@/lib/queries';
import type { Permissions } from '@/lib/tenant';
import { entityPath } from '@/lib/crm-client';
import { useHydrated } from '@/features/records/components/client-only';
import { DueLabel } from './due-label';

type TaskItem = TaskDTO;

interface TasksClientProps {
  initialTasks: TaskDTO[];
  tenantSlug: string;
  members: MemberItem[];
  currentUserId: string;
  permissions: Permissions;
}

/** Due dates are stored at 12:00 UTC of the chosen calendar day (stable across timezones). */
const dueIso = (d: Date) => new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), 12)).toISOString();

/** Columns: check · title · due · record · assignee · actions (record/assignee fold into the title below md). */
const GRID = 'grid-cols-[20px_minmax(0,1fr)_auto_28px] md:grid-cols-[20px_minmax(0,1fr)_150px_180px_160px_40px]';

const ActiveCheck = () => (
  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="8" cy="8" r="8" fill="#2f6bff"/>
    <path d="M4.5 8L7 10.5L11.5 5.5" stroke="white" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
);

export function TasksClient({ initialTasks, tenantSlug, members, currentUserId, permissions }: TasksClientProps) {
  const [tasks, setTasks] = useState<TaskItem[]>(initialTasks);
  // Date groups and "Hoy"/"Atrasada" depend on the viewer's clock: render the list after hydration.
  const hydrated = useHydrated();
  const [isCreating, setIsCreating] = useState(false);
  const [, startTransition] = useTransition();

  // Settings states
  const [sortBy, setSortBy] = useState<"dueDate" | "assignee" | "createdAt">("dueDate");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [groupBy, setGroupBy] = useState<"dueDate" | "assignee" | "createdAt" | "none">("dueDate");
  const [showCompleted, setShowCompleted] = useState(true);

  // Filters state
  type FilterField = "assignee" | "record";
  type FilterOperator = "is" | "is_not";
  interface ActiveFilter {
    id: string;
    field: FilterField;
    operator: FilterOperator | null;
    value: string;
  }
  const [filters, setFilters] = useState<ActiveFilter[]>([]);

  const addFilter = (field: FilterField) => {
    setFilters([...filters, { id: `filt-${Date.now()}`, field, operator: null, value: "" }]);
  };
  const updateFilter = (id: string, updates: Partial<ActiveFilter>) => {
    setFilters(filters.map(f => f.id === id ? { ...f, ...updates } : f));
  };
  const removeFilter = (id: string) => {
    setFilters(filters.filter(f => f.id !== id));
  };

  // Resync the optimistic list when the server sends new tasks (adjust state during render).
  const [syncedTasks, setSyncedTasks] = useState(initialTasks);
  if (initialTasks !== syncedTasks) {
    setSyncedTasks(initialTasks);
    setTasks(initialTasks);
  }

  const patchTask = (task: TaskItem, patch: { dueDate?: string | null; assigneeId?: string | null }) => {
    const member = patch.assigneeId !== undefined ? members.find((m) => m.id === patch.assigneeId) : undefined;
    const next: TaskItem = {
      ...task,
      ...(patch.dueDate !== undefined ? { dueDate: patch.dueDate } : {}),
      ...(patch.assigneeId !== undefined
        ? { assignee: member ? { id: member.id, name: member.name, initials: member.initials, avatar: member.avatar } : null }
        : {}),
    };
    setTasks((prev) => prev.map((t) => (t.id === task.id ? next : t)));
    startTransition(async () => {
      const result = await updateTask(tenantSlug, task.id, patch);
      if ('error' in result) {
        toast.error(result.error);
        setTasks((prev) => prev.map((t) => (t.id === task.id ? task : t)));
      } else {
        toast.success(patch.assigneeId !== undefined ? `Tarea asignada a ${member?.name ?? 'nadie'}` : 'Fecha actualizada');
      }
    });
  };

  const toggleTask = (id: string, currentlyCompleted: boolean) => {
    setTasks(prev => prev.map(t => t.id === id ? { ...t, completed: !currentlyCompleted } : t));
    
    startTransition(async () => {
      const result = await updateTaskStatus(tenantSlug, id, !currentlyCompleted);
      if ('error' in result) {
        toast.error(result.error);
        setTasks(prev => prev.map(t => t.id === id ? { ...t, completed: currentlyCompleted } : t));
      }
    });
  };

  const handleCreateTask = (title: string, createMore: boolean, assigneeId?: string, recordId?: string, recordType?: string, selectedDate?: Date, recordName?: string) => {
    const due = selectedDate 
        ? new Date(Date.UTC(selectedDate.getFullYear(), selectedDate.getMonth(), selectedDate.getDate(), 12, 0, 0))
        : null;
    const member = members.find(m => m.id === (assigneeId || currentUserId));

    const optimisticTask: TaskItem = {
      id: `temp-${Date.now()}`,
      title,
      completed: false,
      dueDate: due ? due.toISOString() : null,
      createdAt: new Date().toISOString(),
      assignee: member ? { id: member.id, name: member.name, initials: member.initials, avatar: member.avatar } : null,
      record: recordId && recordType && recordName ? { id: recordId, type: recordType as 'COMPANY' | 'PERSON' | 'LEAD', name: recordName } : null,
    };
    
    setTasks(prev => [optimisticTask, ...prev]);
    
    if (!createMore) {
      setIsCreating(false);
    }

    startTransition(async () => {
      const result = await createTask(tenantSlug, title, due ? due.toISOString() : null, assigneeId ?? null, recordId ?? null, recordType ?? null);
      if ('error' in result) {
        toast.error(result.error);
        setTasks(prev => prev.filter(t => t.id !== optimisticTask.id));
      } else {
        setTasks(prev => prev.map(t => t.id === optimisticTask.id ? { ...t, id: result.task.id } : t));
      }
    });
  };

  const handleDeleteTask = (id: string) => {
    const task = tasks.find((t) => t.id === id);
    if (!task || !confirm(`¿Eliminar la tarea «${task.title}»?`)) return;
    const previousTasks = [...tasks];
    setTasks(prev => prev.filter(t => t.id !== id));
    
    startTransition(async () => {
      const result = await deleteTask(tenantSlug, id);
      if ('error' in result) {
        toast.error(result.error);
        setTasks(previousTasks);
      }
    });
  };

  // Pipeline
  let processed = [...tasks];
  if (!showCompleted) {
    processed = processed.filter(t => !t.completed);
  }

  // 1. Filter
  if (filters.length > 0) {
    processed = processed.filter(t => {
      return filters.every(f => {
        if (!f.operator || !f.value.trim()) return true; // ignore incomplete filter visually
        const lowerVal = f.value.toLowerCase();
        let taskValue = "";
        
        if (f.field === "assignee") taskValue = (t.assignee?.name ?? "").toLowerCase();
        else if (f.field === "record") taskValue = (t.record?.name ?? "").toLowerCase();
        
        const isMatch = taskValue.includes(lowerVal);
        return f.operator === "is" ? isMatch : !isMatch;
      });
    });
  }

  // 2. Sort
  processed.sort((a, b) => {
    let valA: string | number = 0;
    let valB: string | number = 0;
    
    if (sortBy === "dueDate") {
      valA = a.dueDate ? new Date(a.dueDate).getTime() : 9999999999999;
      valB = b.dueDate ? new Date(b.dueDate).getTime() : 9999999999999;
    } else if (sortBy === "createdAt") {
      valA = new Date(a.createdAt).getTime();
      valB = new Date(b.createdAt).getTime();
    } else if (sortBy === "assignee") {
      valA = (a.assignee?.name ?? "").toLowerCase();
      valB = (b.assignee?.name ?? "").toLowerCase();
    }

    if (valA < valB) return sortOrder === "asc" ? -1 : 1;
    if (valA > valB) return sortOrder === "asc" ? 1 : -1;
    return 0;
  });

  // 2. Group
  let groupedTasks: Array<{ id: string, label: string, items: TaskItem[] }> = [];

  if (groupBy === "dueDate") {
    const pastAndToday: TaskItem[] = [];
    const thisWeek: TaskItem[] = [];
    const upcoming: TaskItem[] = [];
    const noDate: TaskItem[] = [];
    const done: TaskItem[] = [];

    const now = new Date();
    // Week starts on Monday = 1
    const endOfCurrentWeek = endOfWeek(now, { weekStartsOn: 1 });

    processed.forEach(task => {
      if (task.completed) {
        done.push(task);
      } else if (!task.dueDate) {
        noDate.push(task);
      } else {
        const dd = startOfDay(new Date(task.dueDate));
        if (isBefore(dd, startOfDay(now)) || isToday(dd)) {
          pastAndToday.push(task);
        } else if (isBefore(dd, endOfCurrentWeek) || dd.getTime() === startOfDay(endOfCurrentWeek).getTime()) {
          thisWeek.push(task);
        } else {
          upcoming.push(task);
        }
      }
    });

    if (pastAndToday.length > 0) groupedTasks.push({ id: 'today', label: 'Hoy y atrasadas', items: pastAndToday });
    if (thisWeek.length > 0) groupedTasks.push({ id: 'week', label: 'Esta semana', items: thisWeek });
    if (upcoming.length > 0) groupedTasks.push({ id: 'upcoming', label: 'Próximas', items: upcoming });
    if (noDate.length > 0) groupedTasks.push({ id: 'nodate', label: 'Sin fecha', items: noDate });
    if (done.length > 0) groupedTasks.push({ id: 'done', label: 'Completadas', items: done });
  } else if (groupBy === "assignee") {
    const g: Record<string, TaskItem[]> = {};
    processed.forEach(t => {
      const name = t.assignee?.name || "Sin asignar";
      if (!g[name]) g[name] = [];
      g[name].push(t);
    });
    groupedTasks = Object.keys(g).sort().map(k => ({ id: k, label: k, items: g[k] }));
  } else if (groupBy === "createdAt") {
    const g: Record<string, TaskItem[]> = {};
    processed.forEach(t => {
      const key = new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric' }).format(new Date(t.createdAt));
      (g[key] ??= []).push(t);
    });
    groupedTasks = Object.keys(g).map(k => ({ id: k, label: k.charAt(0).toUpperCase() + k.slice(1), items: g[k] }));
  } else {
    groupedTasks = [{ id: 'all', label: '', items: processed }]; // No grouping label
  }

  const renderRow = (task: TaskItem) => {
    const mine = task.assignee?.id === currentUserId;
    const canDeleteTask = permissions.canDelete || mine;
    const temp = task.id.startsWith('temp-');
    const recordLink = task.record ? (
      <Link href={entityPath(tenantSlug, task.record.type, task.record.id)} className="flex items-center gap-1.5 hover:text-foreground min-w-0">
        <div className="flex bg-muted-foreground/10 text-muted-foreground p-[2px] rounded-[3px] shrink-0"><ArrowUpRight size={10} /></div>
        <span className="truncate">{task.record.name}</span>
      </Link>
    ) : null;
    return (
    <div
      key={task.id}
      className={`group grid ${GRID} gap-2 md:gap-4 items-center px-4 md:px-6 py-2.5 hover:bg-muted/30 transition-colors ${task.completed ? 'opacity-60' : ''}`}
    >
      <div className="w-[20px] flex justify-center">
        <Checkbox 
          checked={task.completed} 
          onCheckedChange={() => toggleTask(task.id, task.completed)}
          disabled={temp}
          aria-label={task.completed ? 'Marcar como pendiente' : 'Marcar como completada'}
          className="rounded-full h-4 w-4 border-border/70 data-[state=checked]:bg-muted-foreground data-[state=checked]:border-foreground data-[state=checked]:text-background shadow-none" 
        />
      </div>
      <div className="min-w-0">
        <div className={`text-[13px] truncate font-medium ${task.completed ? 'line-through text-muted-foreground' : 'text-foreground'}`}>
          {task.title}
        </div>
        {/* Below md the record and assignee columns collapse into a second line. */}
        <div className="md:hidden flex items-center gap-2 mt-0.5 text-xs text-muted-foreground min-w-0">
          {recordLink}
          <span className="shrink-0">{task.assignee ? (mine ? 'Tú' : task.assignee.name) : 'Sin asignar'}</span>
        </div>
      </div>
      <DueLabel dueDate={task.dueDate} completed={task.completed} className="text-xs md:text-[13px] font-medium whitespace-nowrap" />
      <div className="hidden md:block text-[13px] text-muted-foreground truncate">
        {recordLink ?? <span className="text-muted-foreground/50">—</span>}
      </div>
      <div className="hidden md:flex flex-row items-center gap-2 min-w-0">
        {task.assignee ? (
        <div className="flex items-center gap-1.5 bg-muted/50 border border-border/50 px-1.5 py-0.5 rounded-full min-w-0">
          <Avatar className="h-[14px] w-[14px] rounded-full shrink-0">
            {task.assignee.avatar && <AvatarImage src={task.assignee.avatar} alt={task.assignee.name} />}
            <AvatarFallback className="text-[7px] bg-[#00a4ef] text-white font-bold">{task.assignee.initials}</AvatarFallback>
          </Avatar>
          <span className="text-xs text-muted-foreground font-medium truncate pr-1">{mine ? 'Tú' : task.assignee.name}</span>
        </div>
        ) : <span className="text-xs text-muted-foreground/60">Sin asignar</span>}
      </div>
      <div className="flex justify-end md:opacity-0 md:group-hover:opacity-100 focus-within:opacity-100 has-[[data-popup-open]]:opacity-100 transition-opacity">
        {!temp && (permissions.canEdit || canDeleteTask) && (
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label="Acciones de la tarea"
            className="inline-flex items-center justify-center h-7 w-7 rounded-sm text-muted-foreground hover:bg-muted hover:text-foreground outline-none border-0 ring-0 focus-visible:ring-2 focus-visible:ring-ring/40"
          >
            <MoreHorizontal size={14} />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-[200px] p-1.5 rounded-xl border border-border/40 shadow-xl min-w-0 z-50">
            {permissions.canEdit && (
              <>
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger className="flex items-center gap-2 text-xs px-2 py-2 cursor-pointer font-medium rounded-md">
                    <Calendar size={14} className="text-muted-foreground" /> Cambiar fecha
                  </DropdownMenuSubTrigger>
                  <DropdownMenuPortal>
                    <DropdownMenuSubContent className="w-[180px]">
                      {([
                        ['Hoy', new Date()],
                        ['Mañana', addDays(new Date(), 1)],
                        ['Próxima semana', nextMonday(new Date())],
                      ] as const).map(([label, d]) => (
                        <DropdownMenuItem key={label} onClick={() => patchTask(task, { dueDate: dueIso(d) })} className="text-xs cursor-pointer font-medium">
                          {label}
                        </DropdownMenuItem>
                      ))}
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onClick={() => patchTask(task, { dueDate: null })} className="text-xs cursor-pointer font-medium text-muted-foreground">
                        Sin fecha
                      </DropdownMenuItem>
                    </DropdownMenuSubContent>
                  </DropdownMenuPortal>
                </DropdownMenuSub>
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger className="flex items-center gap-2 text-xs px-2 py-2 cursor-pointer font-medium rounded-md">
                    <UserIcon size={14} className="text-muted-foreground" /> Reasignar
                  </DropdownMenuSubTrigger>
                  <DropdownMenuPortal>
                    <DropdownMenuSubContent className="w-[220px] max-h-72 overflow-y-auto">
                      {members.map((m) => (
                        <DropdownMenuItem
                          key={m.id}
                          onClick={() => m.id !== task.assignee?.id && patchTask(task, { assigneeId: m.id })}
                          className="flex justify-between text-xs cursor-pointer font-medium gap-2"
                        >
                          <span className="truncate">{m.id === currentUserId ? `${m.name} (tú)` : m.name}</span>
                          {task.assignee?.id === m.id && <ActiveCheck />}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuSubContent>
                  </DropdownMenuPortal>
                </DropdownMenuSub>
              </>
            )}
            {permissions.canEdit && canDeleteTask && <DropdownMenuSeparator />}
            {canDeleteTask && (
              <DropdownMenuItem
                onClick={() => handleDeleteTask(task.id)}
                className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-2 text-xs text-red-600 focus:bg-red-500/10 focus:text-red-600 transition-colors"
              >
                <Trash2 size={14} />
                <span className="font-medium">Eliminar tarea</span>
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
        )}
      </div>
    </div>
    );
  };

  return (
    <div className="flex flex-col h-full bg-background">
      {/* Header & Toolbar */}
      <div className="flex flex-col shrink-0">
        <div className="flex items-center justify-between border-b border-border/40 px-4 md:px-6 py-3">
          <div className="flex items-center gap-2.5">
            <CheckSquare size={18} className="text-muted-foreground" />
            <h1 className="text-sm font-semibold tracking-tight">Tareas</h1>
          </div>
        </div>

        {/* Toolbar */}
        <div className="flex items-center justify-between gap-2 px-4 md:px-6 py-3 border-b border-border/20 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap min-w-0">
            
            {/* SORTING MENU (Attio Style) */}
            <DropdownMenu>
              <DropdownMenuTrigger nativeButton={false} render={
                <div role="button" tabIndex={0} className="inline-flex cursor-pointer items-center justify-center h-8 gap-2 bg-muted/30 shadow-sm border border-border/60 text-xs text-muted-foreground font-medium rounded-md px-3 hover:bg-muted/50">
                  <ArrowDownUp size={14} />
                  <span className="hidden sm:inline">Ordenado por</span> <span className="text-foreground font-medium flex items-center gap-1">
                    {sortBy === "dueDate" ? "Fecha vencimiento" : sortBy === "assignee" ? "Asignado a" : "Fecha creación"}
                  </span>
                </div>
              } />
              <DropdownMenuContent className="w-[200px]" align="start">
                <DropdownMenuItem onClick={() => setSortBy("dueDate")} className="flex justify-between text-xs cursor-pointer items-center font-medium">
                   <div className="flex items-center gap-2 text-muted-foreground hover:text-foreground"><Calendar size={15} /> Fecha vencimiento</div>
                   {sortBy === "dueDate" && <ActiveCheck />}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setSortBy("assignee")} className="flex justify-between text-xs cursor-pointer items-center font-medium mt-1">
                   <div className="flex items-center gap-2 text-muted-foreground"><UserIcon size={15} /> Asignado a</div>
                   {sortBy === "assignee" && <ActiveCheck />}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setSortBy("createdAt")} className="flex justify-between text-xs cursor-pointer items-center font-medium mt-1">
                   <div className="flex items-center gap-2 text-muted-foreground"><Clock size={15} /> Fecha de creación</div>
                   {sortBy === "createdAt" && <ActiveCheck />}
                </DropdownMenuItem>
                
                <DropdownMenuSeparator className="my-2" />
                
                <DropdownMenuItem onClick={() => setSortOrder("asc")} className="flex justify-between text-xs cursor-pointer items-center font-medium">
                   <div className="flex items-center gap-2 text-muted-foreground"><ArrowDownUp size={15} /> Ascendente</div>
                   {sortOrder === "asc" && <ActiveCheck />}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setSortOrder("desc")} className="flex justify-between text-xs cursor-pointer items-center font-medium mt-1">
                   <div className="flex items-center gap-2 text-muted-foreground"><ArrowDownUp size={15} className="rotate-180" /> Descendente</div>
                   {sortOrder === "desc" && <ActiveCheck />}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <DropdownMenu>
              <DropdownMenuTrigger nativeButton={false} render={
                <div role="button" tabIndex={0} className="inline-flex cursor-pointer items-center justify-center h-8 gap-2 bg-muted/30 shadow-sm border border-border/60 text-xs text-muted-foreground font-medium rounded-md px-3 hover:bg-muted/50">
                  <ListFilter size={14} />
                  Filtros
                </div>
              } />
              <DropdownMenuContent className="w-[180px]" align="start">
                <div className="text-xs font-semibold text-muted-foreground px-2 py-1.5">Añadir filtro local</div>
                <DropdownMenuItem onClick={() => addFilter("assignee")} className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                  <UserIcon size={14} className="text-muted-foreground" /> Asignado a
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => addFilter("record")} className="flex items-center gap-2 text-xs font-medium cursor-pointer mt-1">
                  <Rows3 size={14} className="text-muted-foreground" /> Registro
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Active Filters inline */}
            {filters.length > 0 && (
              <>
                <div className="w-[1px] h-4 bg-border/60 mx-1"></div>
                {filters.map(f => (
                  <div key={f.id} className="flex items-center h-8 rounded-md border border-border/60 shadow-sm text-xs bg-background group/filter">
                    {/* Field name */}
                    <div className="flex items-center gap-1.5 px-2.5 h-full font-medium text-foreground bg-muted/20 border-r border-border/40 shrink-0">
                      {f.field === "assignee" ? <UserIcon size={13} className="text-muted-foreground" /> : <Rows3 size={13} className="text-muted-foreground" />}
                      {f.field === "assignee" ? "Asignado a" : "Registro"}
                    </div>

                    {/* Operator Select */}
                    <DropdownMenu>
                      <DropdownMenuTrigger nativeButton={false} render={
                        <div role="button" tabIndex={0} className={`flex items-center px-2.5 h-full cursor-pointer hover:bg-muted/30 ${!f.operator ? "text-muted-foreground" : "text-foreground font-medium"}`}>
                          {f.operator === "is" ? "es" : f.operator === "is_not" ? "no es" : "condición…"}
                        </div>
                      } />
                      <DropdownMenuContent className="w-[140px] p-1.5" align="start">
                        <DropdownMenuItem onClick={() => updateFilter(f.id, { operator: "is" })} className="font-medium text-xs cursor-pointer">es</DropdownMenuItem>
                        <DropdownMenuItem onClick={() => updateFilter(f.id, { operator: "is_not" })} className="font-medium text-xs cursor-pointer">no es</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>

                    {/* Value Input */}
                    {f.operator && (
                      <div className="flex items-center px-2 h-full border-l border-border/40 cursor-text min-w-[80px]">
                        <input 
                          type="text" 
                          className="bg-transparent border-none outline-none w-full text-xs font-medium placeholder:text-muted-foreground/60 focus:ring-0" 
                          placeholder="Valor..." 
                          value={f.value} 
                          autoFocus
                          onChange={(e) => updateFilter(f.id, { value: e.target.value })}
                        />
                      </div>
                    )}

                    {/* Remove Filter */}
                    <button
                      type="button"
                      aria-label="Quitar filtro"
                      className="flex items-center justify-center w-7 h-full border-l border-border/40 hover:bg-red-500/10 hover:text-red-600 text-muted-foreground cursor-pointer transition-colors"
                      onClick={() => removeFilter(f.id)}
                    >
                      <X size={13} />
                    </button>
                  </div>
                ))}
                
                <DropdownMenu>
                  <DropdownMenuTrigger nativeButton={false} render={
                    <div role="button" tabIndex={0} className="flex items-center justify-center h-8 w-8 rounded-md border border-dashed border-border/60 hover:bg-muted/50 cursor-pointer text-muted-foreground">
                      <Plus size={14} />
                    </div>
                  } />
                  <DropdownMenuContent className="w-[180px]" align="start">
                    <div className="text-xs font-semibold text-muted-foreground px-2 py-1.5">Añadir otro filtro</div>
                    <DropdownMenuItem onClick={() => addFilter("assignee")} className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                      <UserIcon size={14} className="text-muted-foreground" /> Asignado a
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => addFilter("record")} className="flex items-center gap-2 text-xs font-medium cursor-pointer mt-1">
                      <Rows3 size={14} className="text-muted-foreground" /> Registro
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            )}
          </div>
          
          <div className="flex items-center gap-2">
            
            {/* VIEW SETTINGS (Attio Style) */}
            <DropdownMenu>
              <DropdownMenuTrigger nativeButton={false} render={
                <div role="button" tabIndex={0} className="inline-flex cursor-pointer items-center justify-center h-8 gap-2 text-xs text-muted-foreground font-medium rounded-md px-3 bg-muted/30 shadow-sm border border-border/60 hover:bg-muted/50">
                  <LayoutGrid size={14} className="text-muted-foreground" />
                  Vista
                </div>
              } />
              <DropdownMenuContent className="w-[240px] p-1.5" align="end">
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger className="flex items-center justify-between text-xs px-2 py-2 cursor-pointer font-medium hover:bg-muted/50 rounded-md">
                    <div className="flex items-center gap-2">
                      <Rows3 size={15} className="opacity-70" /> Agrupar por <span className="text-muted-foreground font-normal ml-1">
                        {groupBy === "dueDate" ? "Fecha vencimiento" : groupBy === "assignee" ? "Asignado a" : groupBy === "createdAt" ? "Fecha creación" : "Ninguno"}
                      </span>
                    </div>
                  </DropdownMenuSubTrigger>
                  <DropdownMenuPortal>
                    <DropdownMenuSubContent className="w-[200px]">
                      <DropdownMenuItem onClick={() => setGroupBy("none")} className="flex justify-between text-xs cursor-pointer font-medium">
                        <div className="flex items-center gap-2"><LayoutGrid size={14} className="opacity-70" /> Ninguno</div>
                        {groupBy === "none" && <ActiveCheck />}
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onClick={() => setGroupBy("dueDate")} className="flex justify-between text-xs cursor-pointer font-medium">
                        <div className="flex items-center gap-2"><Calendar size={14} className="opacity-70" /> Fecha vencimiento</div>
                        {groupBy === "dueDate" && <ActiveCheck />}
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => setGroupBy("assignee")} className="flex justify-between text-xs cursor-pointer font-medium mt-1">
                        <div className="flex items-center gap-2"><UserIcon size={14} className="opacity-70" /> Asignado a</div>
                        {groupBy === "assignee" && <ActiveCheck />}
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => setGroupBy("createdAt")} className="flex justify-between text-xs cursor-pointer font-medium mt-1">
                        <div className="flex items-center gap-2"><Clock size={14} className="opacity-70" /> Fecha de creación</div>
                        {groupBy === "createdAt" && <ActiveCheck />}
                      </DropdownMenuItem>
                    </DropdownMenuSubContent>
                  </DropdownMenuPortal>
                </DropdownMenuSub>
                <DropdownMenuSeparator className="my-1" />
                <div 
                  className="flex items-center justify-between text-xs px-2 py-2 hover:bg-muted/50 rounded-md cursor-pointer font-medium"
                  onClick={(e) => {
                    e.preventDefault();
                    setShowCompleted(!showCompleted);
                  }}
                >
                  <div className="flex items-center gap-2">
                    <CheckSquare size={15} className="opacity-70" /> Mostrar completadas
                  </div>
                  <Switch checked={showCompleted} onCheckedChange={setShowCompleted} />
                </div>
              </DropdownMenuContent>
            </DropdownMenu>

            {permissions.canCreate && (
              <Button size="sm" className="h-8 gap-1.5 shadow-sm bg-[#2f6bff] hover:bg-[#1a55e8] text-white rounded-md font-medium" onClick={() => setIsCreating(true)}>
                <Plus size={16} />
                Nueva tarea
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Main Table Area */}
      <div className="flex-1 overflow-auto bg-background">
        {/* Table Header */}
        <div className={`grid ${GRID} gap-2 md:gap-4 items-center px-4 md:px-6 py-2 border-b border-border/40 bg-muted/10 text-xs font-semibold text-muted-foreground sticky top-0 z-10`}>
          <div className="w-[20px]"></div>
          <div>Tarea</div>
          <div className="flex items-center gap-1.5"><Calendar size={12} /> Vencimiento</div>
          <div className="hidden md:flex items-center gap-1.5"><ArrowUpRight size={12} /> Registro</div>
          <div className="hidden md:flex items-center gap-1.5"><UserIcon size={12} /> Asignada a</div>
          <div></div>
        </div>

        {/* Inline Task Creation */}
        {isCreating && (
          <div className="px-4 py-3 bg-muted/10 border-b border-border/40">
            <InlineTaskCreator 
              tenantSlug={tenantSlug}
              members={members}
              currentUserId={currentUserId}
              onClose={() => setIsCreating(false)} 
              onSave={handleCreateTask} 
            />
          </div>
        )}

        {/* Task List */}
        <div className={`pb-12 ${isCreating ? 'opacity-40 pointer-events-none' : ''} transition-opacity duration-200 relative`}>
          
          {!hydrated && (
            <div aria-busy="true" aria-label="Cargando tareas">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="flex h-11 items-center gap-4 border-b border-border/30 px-4 md:px-6">
                  <div className="h-4 w-4 shrink-0 rounded-full bg-muted animate-pulse" />
                  <div className="h-3.5 rounded bg-muted animate-pulse" style={{ width: `${160 + ((i * 41) % 140)}px` }} />
                </div>
              ))}
            </div>
          )}
          {hydrated && groupedTasks.map((group, i) => (
            <React.Fragment key={group.id}>
              {group.label && (
                <div className={`flex items-center gap-2 px-4 md:px-6 py-2.5 border-b border-border/30 bg-background sticky z-10 w-full ${i === 0 ? "top-[36px]" : "top-[36px] mt-2"}`}>
                  <span className="text-[13px] font-semibold text-foreground">{group.label}</span>
                  <span className="flex items-center justify-center bg-muted border border-border/50 text-muted-foreground text-[10px] font-bold h-[18px] min-w-[18px] px-1 rounded-md">{group.items.length}</span>
                </div>
              )}
              {group.items.length > 0 ? (
                <div className="divide-y divide-border/40">
                  {group.items.map(renderRow)}
                </div>
              ) : (
                <div className="px-6 py-4 text-xs text-muted-foreground italic">
                  No hay tareas en esta sección.
                </div>
              )}
            </React.Fragment>
          ))}
          
          {hydrated && processed.length === 0 && !isCreating && (
            <div className="p-12 text-center text-muted-foreground text-sm">
              {tasks.length === 0
                ? 'Aún no hay tareas. Crea la primera con «Nueva tarea».'
                : filters.length > 0 || !showCompleted
                  ? 'Ninguna tarea coincide con los filtros.'
                  : 'No hay tareas para mostrar. ¡Todo al día! 🎉'}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
