import React from "react";
import {
  BarChart2,
  Blocks,
  Building2,
  CheckSquare,
  CreditCard,
  FileSignature,
  Mail,
  Receipt,
  Rocket,
  Sparkles,
  Target,
  Users,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { HelpCategory, HelpIconName } from "../types";

const ICONS: Record<HelpIconName, LucideIcon> = {
  rocket: Rocket,
  building: Building2,
  target: Target,
  check: CheckSquare,
  mail: Mail,
  sparkles: Sparkles,
  receipt: Receipt,
  signature: FileSignature,
  chart: BarChart2,
  blocks: Blocks,
  users: Users,
  card: CreditCard,
};

const SIZES = {
  sm: { tile: "size-5 rounded-[5px]", icon: "size-3" },
  md: { tile: "size-9 rounded-[10px]", icon: "size-[18px]" },
  lg: { tile: "size-12 rounded-[13px]", icon: "size-6" },
};

/** Coloured square tile with the category's icon (same style as the app's object icons). */
export function CategoryIcon({ category, size = "md", className }: { category: HelpCategory; size?: keyof typeof SIZES; className?: string }) {
  const Icon = ICONS[category.icon];
  const s = SIZES[size];
  return (
    <span
      aria-hidden
      className={cn("flex shrink-0 items-center justify-center text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.18)]", s.tile, className)}
      style={{ background: category.color }}
    >
      <Icon className={s.icon} strokeWidth={2.25} />
    </span>
  );
}
