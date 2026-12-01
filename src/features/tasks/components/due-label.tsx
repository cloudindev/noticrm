"use client";

import React from "react";
import { cn } from "@/lib/utils";
import { useHydrated } from "@/features/records/components/client-only";
import { dueLabel } from "./task-utils";

/** "Hoy" / "Atrasada · 3 dic" depends on the viewer's clock, so it is only computed in the browser. */
export function DueLabel({ dueDate, completed = false, className }: { dueDate: string | null; completed?: boolean; className?: string }) {
  const hydrated = useHydrated();
  if (!hydrated) return <span className={cn(className, "text-muted-foreground")}>{dueDate ? " " : "Sin fecha"}</span>;
  const due = dueLabel(dueDate, completed);
  return <span className={cn(className, completed ? "text-muted-foreground" : due.className)}>{due.label}</span>;
}
