"use client";

import React, { useSyncExternalStore } from "react";
import Link from "next/link";
import { DragDropContext, Draggable, Droppable, type DropResult } from "@hello-pangea/dnd";
import { Calendar, MessageSquare, User } from "lucide-react";
import { CompanyLogo } from "@/features/companies/components/companies-client";
import { compactMoney, formatDay, formatMoney } from "@/lib/crm-client";
import { LEAD_STAGES } from "../constants";
import type { LeadRow } from "./leads-client";
import { rememberListOrder } from "@/features/records/components/record-nav";

const noopSubscribe = () => () => {};

interface BoardViewProps {
  leads: LeadRow[];
  onDragEnd: (result: DropResult) => void;
  tenantSlug: string;
  /** Members without edit rights can browse the board but not drag cards between stages. */
  canEdit?: boolean;
}

export function BoardView({ leads, onDragEnd, tenantSlug, canEdit = true }: BoardViewProps) {
  // @hello-pangea/dnd must only render on the client.
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);
  if (!mounted) return null;
  // The opportunity's previous/next arrows follow the board: column by column, top to bottom.
  const boardOrder = () => LEAD_STAGES.flatMap((stage) => leads.filter((l) => l.status === stage.id).map((l) => l.id));

  return (
    <div className="h-full w-full overflow-x-auto overflow-y-hidden bg-muted/20 p-3 sm:p-5 flex gap-3 sm:gap-4">
      <DragDropContext onDragEnd={onDragEnd}>
        {LEAD_STAGES.map((stage) => {
          const items = leads.filter((l) => l.status === stage.id);
          const total = items.reduce((s, l) => s + (l.value ?? 0), 0);
          return (
            <div key={stage.id} className="flex flex-col w-[290px] shrink-0 h-full">
              <div className="flex items-center justify-between mb-3 px-1">
                <div className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full ${stage.color}`} />
                  <h3 className="font-semibold text-[13px]">{stage.label}</h3>
                  <span className="text-[11px] text-muted-foreground bg-background border border-border/50 px-1.5 rounded">{items.length}</span>
                </div>
                <span className="text-[11px] font-medium text-muted-foreground" title={formatMoney(total)}>
                  {total ? compactMoney(total) : ""}
                </span>
              </div>
              <Droppable droppableId={stage.id}>
                {(provided, snapshot) => (
                  <div
                    ref={provided.innerRef}
                    {...provided.droppableProps}
                    className={`flex-1 overflow-y-auto rounded-xl p-1.5 transition-colors ${snapshot.isDraggingOver ? "bg-[#2f6bff]/5 ring-1 ring-[#2f6bff]/20" : ""}`}
                  >
                    {items.map((lead, index) => (
                      <Draggable key={lead.id} draggableId={lead.id} index={index} isDragDisabled={!canEdit}>
                        {(prov, snap) => (
                          <div ref={prov.innerRef} {...prov.draggableProps} {...prov.dragHandleProps} style={prov.draggableProps.style} className="mb-2">
                            <Link
                              href={`/${tenantSlug}/leads/${lead.id}`}
                              onClick={() => rememberListOrder(tenantSlug, "LEAD", boardOrder())}
                              className={`block rounded-xl bg-background p-3.5 border border-border/50 shadow-xs hover:shadow-md transition-shadow ${snap.isDragging ? "shadow-lg ring-1 ring-[#2f6bff]/30" : ""}`}
                            >
                              <div className="flex items-start justify-between gap-2 mb-2">
                                <div className="font-semibold text-[13px] leading-snug">{lead.name}</div>
                                {lead.value !== null && (
                                  <span className="shrink-0 text-[11px] font-semibold text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
                                    {formatMoney(lead.value)}
                                  </span>
                                )}
                              </div>
                              {lead.companyName && (
                                <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-1">
                                  <CompanyLogo name={lead.companyName} logoUrl={lead.companyLogoUrl} size={14} />
                                  <span className="truncate">{lead.companyName}</span>
                                </div>
                              )}
                              <div className="flex items-center gap-3 text-[11px] text-muted-foreground mt-2">
                                {lead.dueDate && (
                                  <span className="flex items-center gap-1">
                                    <Calendar size={12} /> {formatDay(lead.dueDate, "d MMM")}
                                  </span>
                                )}
                                {lead.personName && (
                                  <span className="flex items-center gap-1 truncate">
                                    <User size={12} /> {lead.personName}
                                  </span>
                                )}
                                {lead.hasNotes && <MessageSquare size={12} className="ml-auto" />}
                              </div>
                            </Link>
                          </div>
                        )}
                      </Draggable>
                    ))}
                    {provided.placeholder}
                    {items.length === 0 && !snapshot.isDraggingOver && canEdit && (
                      <div className="text-[11px] text-muted-foreground/70 text-center py-6 border border-dashed border-border/60 rounded-xl">
                        Arrastra aquí
                      </div>
                    )}
                  </div>
                )}
              </Droppable>
            </div>
          );
        })}
      </DragDropContext>
    </div>
  );
}
