import React from "react";
import { PenLine } from "lucide-react";
import { cn } from "@/lib/utils";
import { SIGNATURE_STATUS_META } from "../messages";

export function SignatureBadge({ display, className }: { display: string; className?: string }) {
  const meta = SIGNATURE_STATUS_META[display] ?? SIGNATURE_STATUS_META.sent;
  return (
    <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded px-1.5 py-0.5 text-[11px] font-medium", meta.cls, className)}>
      <PenLine size={11} /> {meta.label}
    </span>
  );
}
