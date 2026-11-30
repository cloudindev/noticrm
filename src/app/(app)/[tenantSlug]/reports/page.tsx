import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BarChart2 } from "lucide-react";
import { isAdmin, requirePageContext } from "@/lib/tenant";
import { compactMoney, formatMoney } from "@/lib/crm-client";
import { cn } from "@/lib/utils";
import { getReport, isPeriod, PERIODS, type Period } from "@/features/reports/queries";
import { ColumnChart, EmptyChart, Funnel, HBarList, ReportCard, SplitBar, Stat } from "@/features/reports/components/charts";

export const metadata = { title: "Informes | NotiCRM" };

const pct = (v: number | null) => (v === null ? "—" : `${Math.round(v * 100)}%`);
const days = (v: number | null) => (v === null ? "—" : `${Math.round(v)} ${Math.round(v) === 1 ? "día" : "días"}`);

export default async function ReportsPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenantSlug: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { tenantSlug } = await params;
  const ctx = await requirePageContext(tenantSlug);
  if (!isAdmin(ctx.membership)) notFound();

  const sp = await searchParams;
  const period: Period = isPeriod(sp.period) ? sp.period : "year";
  const periodLabel = period === "all" ? "desde el inicio" : PERIODS.find((p) => p.id === period)!.label.toLowerCase();
  const r = await getReport(ctx.tenant.id, period);
  const leadsHref = `/${tenantSlug}/leads`;

  return (
    <div className="w-full max-w-[1400px] mx-auto p-4 sm:p-6 md:p-8 flex flex-col gap-6">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight flex items-center gap-2">
            <BarChart2 size={20} className="text-muted-foreground" /> Informes
          </h1>
          <p className="text-sm text-muted-foreground mt-1">Métricas comerciales calculadas con los datos reales de tu espacio de trabajo.</p>
        </div>
        <nav aria-label="Periodo" className="flex w-fit rounded-lg border border-border/60 bg-muted/30 p-0.5 text-[13px]">
          {PERIODS.map((p) => (
            <Link
              key={p.id}
              href={`/${tenantSlug}/reports${p.id === "year" ? "" : `?period=${p.id}`}`}
              aria-current={p.id === period ? "page" : undefined}
              className={cn(
                "rounded-md px-2.5 sm:px-3 py-1 transition-colors whitespace-nowrap",
                p.id === period ? "bg-background shadow-sm font-medium" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {p.label}
            </Link>
          ))}
        </nav>
      </header>

      {!r.hasLeads && (
        <div className="rounded-xl border border-dashed border-border/70 p-6 text-center">
          <p className="text-sm font-medium">Aún no hay oportunidades</p>
          <p className="text-xs text-muted-foreground mt-1">
            Los informes se rellenan a medida que creas y cierras oportunidades.{" "}
            <Link href={leadsHref} className="text-[#2f6bff] hover:underline">
              Ir a oportunidades →
            </Link>
          </p>
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <Stat label="Pipeline abierto" value={compactMoney(r.kpis.openValue)} hint={`${r.kpis.openCount} oportunidades · ahora`} href={leadsHref} />
        <Stat label="Ingresos ganados" value={compactMoney(r.kpis.wonValue)} hint={`${r.kpis.wonCount} ${r.kpis.wonCount === 1 ? "ganada" : "ganadas"} · ${periodLabel}`} />
        <Stat
          label="Tasa de éxito"
          value={pct(r.kpis.winRate)}
          hint={r.kpis.wonCount + r.kpis.lostCount > 0 ? `${r.kpis.wonCount} ganadas de ${r.kpis.wonCount + r.kpis.lostCount} cerradas` : "Sin cierres en el periodo"}
        />
        <Stat label="Valor medio ganado" value={r.kpis.avgWonValue === null ? "—" : formatMoney(r.kpis.avgWonValue)} hint="por oportunidad ganada" />
        <Stat label="Ciclo medio de venta" value={days(r.kpis.avgCycleDays)} hint="de creación a ganada" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ReportCard title="Pipeline por fase" subtitle="Oportunidades abiertas en este momento (número y valor)">
          {r.kpis.openCount === 0 ? (
            <EmptyChart>No hay oportunidades abiertas.</EmptyChart>
          ) : (
            <HBarList
              caption="Pipeline por fase"
              items={r.pipeline.map((s) => ({
                key: s.id,
                label: s.label,
                value: r.pipeline.some((x) => x.value > 0) ? s.value : s.count,
                display: formatMoney(s.value),
                sub: `${s.count} ${s.count === 1 ? "oportunidad" : "oportunidades"}`,
                color: s.color,
                tooltip: `${s.label}: ${s.count} · ${formatMoney(s.value)}`,
              }))}
            />
          )}
        </ReportCard>

        <ReportCard title="Embudo de conversión" subtitle={`Oportunidades creadas (${periodLabel}) según la fase más avanzada alcanzada`}>
          {r.kpis.createdCount === 0 ? (
            <EmptyChart>No se crearon oportunidades en este periodo.</EmptyChart>
          ) : (
            <Funnel steps={r.funnel} />
          )}
        </ReportCard>

        <ReportCard title="Ingresos ganados por mes" subtitle="Últimos 12 meses, por fecha de cierre" className="lg:col-span-2">
          {r.months.every((m) => m.count === 0) ? (
            <EmptyChart>Aún no hay oportunidades ganadas en los últimos 12 meses.</EmptyChart>
          ) : (
            <ColumnChart
              caption="Ingresos ganados por mes"
              points={r.months.map((m) => ({
                key: m.key,
                label: m.label,
                value: m.value,
                display: compactMoney(m.value),
                tooltip: `${m.longLabel}: ${formatMoney(m.value)} · ${m.count} ${m.count === 1 ? "ganada" : "ganadas"}`,
              }))}
            />
          )}
        </ReportCard>

        <ReportCard title="Oportunidades por origen" subtitle={`Creadas ${periodLabel}`}>
          {r.bySource.length === 0 ? (
            <EmptyChart>No se crearon oportunidades en este periodo.</EmptyChart>
          ) : (
            <HBarList
              caption="Oportunidades por origen"
              items={r.bySource.slice(0, 8).map((s) => ({
                key: s.label,
                label: s.label,
                value: s.count,
                display: String(s.count),
                sub: `${formatMoney(s.value)} · ${s.won} ${s.won === 1 ? "ganada" : "ganadas"}`,
                tooltip: `${s.label}: ${s.count} oportunidades · ${formatMoney(s.value)}`,
              }))}
            />
          )}
        </ReportCard>

        <ReportCard title="Tareas" subtitle={`Creadas ${periodLabel}: completadas frente a pendientes`}>
          {r.tasks.total === 0 ? (
            <EmptyChart>No hay tareas en este periodo.</EmptyChart>
          ) : (
            <div className="space-y-4">
              <div className="text-2xl font-semibold tabular-nums">
                {Math.round((r.tasks.completed / r.tasks.total) * 100)}%
                <span className="ml-2 text-xs font-normal text-muted-foreground">completadas de {r.tasks.total}</span>
              </div>
              <SplitBar
                caption="Tareas completadas y pendientes"
                parts={[
                  { key: "done", label: "Completadas", value: r.tasks.completed, color: "bg-[#2f6bff]" },
                  { key: "pending", label: "Pendientes", value: r.tasks.pending, color: "bg-zinc-300 dark:bg-zinc-600" },
                ]}
              />
              {r.tasks.overdue > 0 && (
                <p className="text-xs text-muted-foreground">
                  <span className="font-medium text-red-600">{r.tasks.overdue} vencidas</span> entre las pendientes.{" "}
                  <Link href={`/${tenantSlug}/tasks`} className="text-[#2f6bff] hover:underline">
                    Ver tareas →
                  </Link>
                </p>
              )}
            </div>
          )}
        </ReportCard>

        <ReportCard title="Rendimiento por responsable" subtitle={`Abiertas ahora · ganadas ${periodLabel}`} className="lg:col-span-2">
          {r.byOwner.length === 0 ? (
            <EmptyChart>Sin datos de responsables.</EmptyChart>
          ) : (
            <div className="overflow-x-auto -mx-5 px-5">
              <table className="w-full min-w-[560px] text-[13px]">
                <thead>
                  <tr className="text-left text-xs text-muted-foreground border-b border-border/60">
                    <th className="font-medium py-2 pr-3">Responsable</th>
                    <th className="font-medium py-2 px-3 text-right">Abiertas</th>
                    <th className="font-medium py-2 px-3 text-right">Valor abierto</th>
                    <th className="font-medium py-2 px-3 text-right">Ganadas</th>
                    <th className="font-medium py-2 px-3 text-right">Valor ganado</th>
                    <th className="font-medium py-2 pl-3 text-right">Tasa de éxito</th>
                  </tr>
                </thead>
                <tbody>
                  {r.byOwner.map((o) => (
                    <tr key={o.id} className="border-b border-border/40 last:border-0">
                      <td className="py-2 pr-3">
                        <div className="flex items-center gap-2 min-w-0">
                          {o.avatar ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={o.avatar} alt="" className="h-6 w-6 rounded-full object-cover" />
                          ) : (
                            <span className="h-6 w-6 rounded-full bg-muted text-[10px] font-semibold flex items-center justify-center shrink-0">{o.initials}</span>
                          )}
                          <span className="truncate">{o.name}</span>
                        </div>
                      </td>
                      <td className="py-2 px-3 text-right tabular-nums">{o.openCount}</td>
                      <td className="py-2 px-3 text-right tabular-nums">{formatMoney(o.openValue)}</td>
                      <td className="py-2 px-3 text-right tabular-nums">{o.wonCount}</td>
                      <td className="py-2 px-3 text-right tabular-nums font-medium">{formatMoney(o.wonValue)}</td>
                      <td className="py-2 pl-3 text-right tabular-nums text-muted-foreground">{pct(o.winRate)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </ReportCard>

        <ReportCard title="Actividad por usuario" subtitle="Acciones registradas en los últimos 30 días" className="lg:col-span-2">
          {r.activityByUser.length === 0 ? (
            <EmptyChart>Sin actividad en los últimos 30 días.</EmptyChart>
          ) : (
            <HBarList
              caption="Actividad por usuario"
              items={r.activityByUser.map((a) => ({
                key: a.id,
                label: a.name,
                value: a.count,
                display: `${a.count} ${a.count === 1 ? "acción" : "acciones"}`,
              }))}
            />
          )}
        </ReportCard>
      </div>
    </div>
  );
}
