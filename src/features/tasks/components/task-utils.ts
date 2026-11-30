import { format, isBefore, isToday, isTomorrow, startOfDay } from "date-fns";
import { es } from "date-fns/locale";

export function dueLabel(dueDate: string | null, completed = false) {
  if (!dueDate) return { label: "Sin fecha", className: "text-muted-foreground" };
  const d = new Date(dueDate);
  if (isToday(d)) return { label: "Hoy", className: "text-orange-500" };
  if (isTomorrow(d)) return { label: "Mañana", className: "text-foreground" };
  if (!completed && isBefore(startOfDay(d), startOfDay(new Date())))
    return { label: `Atrasada · ${format(d, "d MMM", { locale: es })}`, className: "text-red-500" };
  return { label: format(d, "d MMM yyyy", { locale: es }), className: "text-foreground" };
}
