"use client";

import React from "react";
import Link from "next/link";
import { ChevronLeft, FileDown } from "lucide-react";

export function PrintToolbar({ backHref, title }: { backHref: string; title: string }) {
  return (
    <div className="no-print sticky top-0 z-10 flex h-12 items-center justify-between border-b border-zinc-200 bg-white/90 px-4 backdrop-blur sm:px-6">
      <Link href={backHref} className="flex items-center gap-1 text-sm text-zinc-500 hover:text-zinc-900">
        <ChevronLeft size={16} /> Volver
      </Link>
      <span className="hidden truncate px-3 text-sm font-medium text-zinc-700 sm:block">{title}</span>
      <button
        type="button"
        onClick={() => window.print()}
        className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#2f6bff] px-3 text-[13px] font-medium text-white hover:bg-[#1a55e8]"
      >
        <FileDown size={14} /> Descargar PDF
      </button>
    </div>
  );
}
