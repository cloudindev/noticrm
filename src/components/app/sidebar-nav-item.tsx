"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export function SidebarNavItem({
  icon,
  label,
  href,
  badge,
}: {
  icon: React.ReactNode;
  label: string;
  href: string;
  badge?: React.ReactNode;
}) {
  const pathname = usePathname();
  const isActive = pathname === href || pathname.startsWith(`${href}/`);

  return (
    <Link
      href={href}
      className={cn(
        "flex items-center gap-2.5 rounded-md px-2 h-[30px] text-[13px] font-medium transition-colors",
        isActive ? "bg-muted text-foreground shadow-[inset_0_0_0_1px_var(--border)]" : "text-foreground/80 hover:bg-muted/60 hover:text-foreground"
      )}
    >
      <span className="flex w-[18px] justify-center text-muted-foreground">{icon}</span>
      <span className="truncate">{label}</span>
      {badge !== undefined && (
        <span className="ml-auto inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-[5px] bg-foreground/[0.07] px-1 text-[11px] font-semibold text-muted-foreground">
          {badge}
        </span>
      )}
    </Link>
  );
}
