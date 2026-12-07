"use client";

import React, { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import type { DropResult } from "@hello-pangea/dnd";
import { Building2, Calendar, Clock, Euro, LayoutGrid, List, Percent, Tag, Target, User, Compass } from "lucide-react";
import { RecordTable, type Column } from "@/features/records/components/record-table";
import { CompanyLogo } from "@/features/companies/components/companies-client";
import { formatDay, formatMoney } from "@/lib/crm-client";
import type { Permissions } from "@/lib/tenant";
import { cn } from "@/lib/utils";
import { updateLeadStage } from "../actions";
import { stageColor, stageLabel, stageProbability } from "../constants";
import { LeadCreatorModal } from "./lead-creator-modal";
import { BoardView } from "./board-view";
import { TimelineView } from "./timeline-view";

export type LeadRow = {
  id: string;
  name: string;
  status: string;
  value: number | null;
  currency: string;
  probability: number | null;
  source: string | null;
  dueDate: string | null;
  companyId: string | null;
  companyName: string | null;
  companyLogoUrl: string | null;
  personName: string | null;
  owner: string | null;
  hasNotes: boolean;
  createdAt: string;
};

type ViewMode = "board" | "table" | "timeline";

const VIEW_KEY = "noticrm:leads-view";
const noopSubscribe = () => () => {};
const readSavedView = () => localStorage.getItem(VIEW_KEY) as ViewMode | null;

interface Props {
  rows: LeadRow[];
  tenantSlug: string;
  permissions: Permissions;
  companies: { id: string; name: string; logoUrl?: string | null }[];
  people: { id: string; name: string; lastName: string | null; companyId: string | null }[];
}

export function LeadsClient({ rows: initial, tenantSlug, permissions, companies, people }: Props) {
  const router = useRouter();
  const [rows, setRows] = useState(initial);
  const [creatorOpen, setCreatorOpen] = useState(false);
  // Resync the optimistic rows when the server sends new ones.
  const [syncedRows, setSyncedRows] = useState(initial);
  if (initial !== syncedRows) {
    setSyncedRows(initial);
    setRows(initial);
  }

  // Persist the chosen view between visits. The saved one is read only on the client
  // (server snapshot null → "board", as before) and an explicit pick in this session wins.
  const savedView = useSyncExternalStore(noopSubscribe, readSavedView, () => null);
  const [pickedView, setPickedView] = useState<ViewMode | null>(null);
  const view: ViewMode = pickedView ?? (savedView || "board");
  const changeView = (v: ViewMode) => {
    setPickedView(v);
    localStorage.setItem(VIEW_KEY, v);
  };

  const onDragEnd = async (result: DropResult) => {
    const { destination, source, draggableId } = result;
    if (!destination || destination.droppableId === source.droppableId) return;
    if (!permissions.canEdit) return toast.error("No tienes permiso para editar oportunidades");
    const stage = destination.droppableId;
    const prev = rows;
    setRows((r) => r.map((l) => (l.id === draggableId ? { ...l, status: stage, probability: stageProbability(stage) } : l)));
    const res = await updateLeadStage(tenantSlug, draggableId, stage);
    if ("error" in res) {
      toast.error(res.error);
      setRows(prev);
    }
  };

  const columns: Column<LeadRow>[] = [
    {
      key: "name",
      label: "Oportunidad",
      icon: <Target size={13} />,
      width: 240,
      value: (r) => r.name,
    },
    {
      key: "status",
      label: "Fase",
      icon: <Tag size={13} />,
      width: 160,
      filter: "select",
      value: (r) => stageLabel(r.status),
      render: (r) => (
        <span className="inline-flex items-center gap-1.5 rounded-md border border-border/60 px-1.5 py-0.5 text-xs font-medium">
          <span className={`h-1.5 w-1.5 rounded-full ${stageColor(r.status)}`} />
          {stageLabel(r.status)}
        </span>
      ),
    },
    {
      key: "value",
      label: "Valor",
      icon: <Euro size={13} />,
      width: 130,
      align: "right",
      filter: "none",
      value: (r) => r.value,
      render: (r) => formatMoney(r.value),
    },
    {
      key: "company",
      label: "Empresa",
      icon: <Building2 size={13} />,
      width: 190,
      filter: "select",
      value: (r) => r.companyName,
      render: (r) =>
        r.companyId && r.companyName ? (
          <Link
            href={`/${tenantSlug}/companies/${r.companyId}`}
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1.5 rounded-md border border-border/50 px-1.5 py-0.5 hover:bg-muted max-w-full"
          >
            <CompanyLogo name={r.companyName} logoUrl={r.companyLogoUrl} size={14} />
            <span className="truncate">{r.companyName}</span>
          </Link>
        ) : r.companyName ? (
          // From the web form, not saved as a company until the opportunity is won.
          <span className="inline-flex items-center gap-1.5 rounded-md border border-dashed border-border px-1.5 py-0.5 max-w-full text-muted-foreground" title="Sin guardar: se crea al ganar la oportunidad">
            <CompanyLogo name={r.companyName} logoUrl={null} size={14} />
            <span className="truncate">{r.companyName}</span>
          </span>
        ) : (
          <span className="text-muted-foreground/40">—</span>
        ),
    },
    { key: "person", label: "Contacto", icon: <User size={13} />, width: 160, filter: "select", value: (r) => r.personName },
    {
      key: "probability",
      label: "Prob.",
      icon: <Percent size={13} />,
      width: 90,
      align: "right",
      filter: "none",
      value: (r) => r.probability,
      render: (r) => (r.probability !== null ? `${r.probability}%` : "—"),
    },
    {
      key: "dueDate",
      label: "Cierre previsto",
      icon: <Calendar size={13} />,
      width: 140,
      filter: "none",
      value: (r) => r.dueDate?.slice(0, 10) ?? null,
      render: (r) => (r.dueDate ? formatDay(r.dueDate) : "—"),
    },
    { key: "source", label: "Origen", icon: <Compass size={13} />, width: 120, filter: "select", value: (r) => r.source },
    { key: "owner", label: "Responsable", icon: <User size={13} />, width: 150, filter: "select", value: (r) => r.owner },
    { key: "createdAt", label: "Creada", icon: <Clock size={13} />, width: 120, filter: "none", hidden: true, value: (r) => r.createdAt.slice(0, 10) },
  ];

  const viewToggle = (
    <div className="flex items-center bg-muted/40 p-0.5 rounded-md border border-border/50">
      {(
        [
          ["board", "Tablero", <LayoutGrid key="b" size={13} />],
          ["table", "Tabla", <List key="t" size={13} />],
          ["timeline", "Previsión", <Clock key="c" size={13} />],
        ] as const
      ).map(([id, label, icon]) => (
        <button
          key={id}
          type="button"
          onClick={() => changeView(id)}
          aria-label={label}
          aria-pressed={view === id}
          title={label}
          className={cn(
            "flex items-center gap-1.5 h-7 px-2 sm:px-2.5 text-xs rounded-[5px]",
            view === id ? "bg-background shadow-sm font-medium" : "text-muted-foreground hover:text-foreground"
          )}
        >
          {icon} <span className="hidden sm:inline">{label}</span>
        </button>
      ))}
    </div>
  );

  return (
    <>
      <RecordTable
        tenantSlug={tenantSlug}
        entityType="LEAD"
        title="Oportunidades"
        icon={
          <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#f26522] text-white">
            <Target size={14} strokeWidth={2.5} />
          </span>
        }
        rows={rows}
        columns={columns}
        rowHref={(r) => `/${tenantSlug}/leads/${r.id}`}
        onCreate={() => setCreatorOpen(true)}
        createLabel="Nueva oportunidad"
        canCreate={permissions.canCreate}
        canDelete={permissions.canDelete}
        canExport={permissions.canExport}
        exportName="oportunidades"
        headerExtra={viewToggle}
        emptyState={
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <div className="h-12 w-12 rounded-xl bg-[#f26522]/10 text-[#f26522] flex items-center justify-center mb-4">
              <Target size={22} />
            </div>
            <h3 className="font-semibold">Aún no hay oportunidades</h3>
            <p className="text-sm text-muted-foreground mt-1">Crea tu primera oportunidad o importa un CSV.</p>
            {permissions.canCreate && (
              <button type="button" onClick={() => setCreatorOpen(true)} className="mt-4 text-sm font-medium text-[#2f6bff] hover:underline">
                Crear oportunidad
              </button>
            )}
          </div>
        }
        renderBody={
          view === "board"
            ? (filtered) => <BoardView leads={filtered} onDragEnd={onDragEnd} tenantSlug={tenantSlug} canEdit={permissions.canEdit} />
            : view === "timeline"
              ? (filtered) => <TimelineView leads={filtered} tenantSlug={tenantSlug} />
              : undefined
        }
      />
      <LeadCreatorModal
        open={creatorOpen}
        onOpenChange={(o) => {
          setCreatorOpen(o);
          if (!o) router.refresh();
        }}
        tenantSlug={tenantSlug}
        companies={companies}
        people={people}
        canCreate={permissions.canCreate}
      />
    </>
  );
}
