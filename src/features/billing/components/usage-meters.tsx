import React from "react";
import { Database, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { isUnlimited } from "../plans";


function Meter({ kind, icon, label, current, max }: { kind: "members" | "records"; icon: React.ReactNode; label: string; current: number; max: number }) {
  const unlimited = isUnlimited(kind, max);
  const pct = unlimited ? 0 : Math.min(100, Math.round((current / Math.max(1, max)) * 100));
  return (
    <div className="flex flex-col gap-2 min-w-0">
      <div className="flex items-center gap-2 text-[13px] font-medium">
        <span className="text-muted-foreground">{icon}</span> {label}
      </div>
      <div className="text-[13px] tabular-nums">
        <span className="font-semibold">{current.toLocaleString("es-ES")}</span>
        <span className="text-muted-foreground"> / {unlimited ? "Ilimitado" : max.toLocaleString("es-ES")}</span>
        {!unlimited && <span className="text-xs text-muted-foreground"> · {pct}%</span>}
      </div>
      <div
        className="h-1.5 w-full rounded-full bg-muted overflow-hidden"
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={unlimited ? undefined : max}
        aria-valuenow={current}
      >
        <div className={cn("h-full rounded-full", pct >= 90 ? "bg-red-500" : "bg-[#2f6bff]")} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function UsageMeters({ members, records }: { members: { current: number; max: number }; records: { current: number; max: number } }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
      <Meter kind="members" icon={<Users size={15} />} label="Miembros" current={members.current} max={members.max} />
      <Meter kind="records" icon={<Database size={15} />} label="Registros (empresas, personas y oportunidades)" current={records.current} max={records.max} />
    </div>
  );
}

export function StripeNotConfiguredNote() {
  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-[13px] text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300">
      <span className="font-medium">Pagos no configurados.</span> Este entorno no tiene Stripe conectado, así que no es posible contratar ni
      cambiar de plan por ahora.
    </div>
  );
}
