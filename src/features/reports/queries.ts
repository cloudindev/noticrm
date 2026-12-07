import "server-only";

import { addMonths, differenceInCalendarDays, format, startOfMonth, startOfQuarter, startOfYear, subDays, subMonths } from "date-fns";
import { es } from "date-fns/locale";
import { prisma } from "@/lib/prisma";
import { getMembers } from "@/lib/queries";
import { OPEN_STAGES, stageColor, stageLabel, type StageId } from "@/features/leads/constants";

export type Period = "month" | "quarter" | "year" | "all";

export const PERIODS: { id: Period; label: string }[] = [
  { id: "month", label: "Este mes" },
  { id: "quarter", label: "Este trimestre" },
  { id: "year", label: "Este año" },
  { id: "all", label: "Todo" },
];

export const isPeriod = (v: unknown): v is Period => PERIODS.some((p) => p.id === v);

export function periodStart(period: Period, now = new Date()): Date | null {
  switch (period) {
    case "month":
      return startOfMonth(now);
    case "quarter":
      return startOfQuarter(now);
    case "year":
      return startOfYear(now);
    case "all":
      return null;
  }
}

/** Order used by the conversion funnel (LOST is not a step). */
const FUNNEL_STEPS: StageId[] = ["LEAD", "PROSPECTING", "QUALIFIED", "PROPOSAL", "NEGOTIATION", "WON"];

export type ReportData = Awaited<ReturnType<typeof getReport>>;

export async function getReport(tenantId: string, period: Period) {
  const now = new Date();
  const start = periodStart(period, now);
  const inPeriod = (d: Date) => !start || d >= start;

  const [leads, members, tasks, activityRows] = await Promise.all([
    prisma.lead.findMany({
      where: { tenantId },
      select: { id: true, status: true, value: true, source: true, ownerId: true, createdAt: true, closedAt: true, updatedAt: true },
    }),
    getMembers(tenantId),
    prisma.task.findMany({
      where: { tenantId, ...(start ? { createdAt: { gte: start } } : {}) },
      select: { status: true, dueDate: true },
    }),
    prisma.activity.groupBy({
      by: ["actorId"],
      where: { tenantId, createdAt: { gte: subDays(now, 30) } },
      _count: { _all: true },
    }),
  ]);

  // Leads created via the form directly as WON/LOST may lack closedAt; fall back to updatedAt.
  const closedDate = (l: (typeof leads)[number]) => l.closedAt ?? l.updatedAt;
  const val = (l: { value: number | null }) => l.value ?? 0;

  // ---- Pipeline snapshot (open opportunities right now)
  const open = leads.filter((l) => (OPEN_STAGES as string[]).includes(l.status));
  const pipeline = OPEN_STAGES.map((id) => {
    const rows = open.filter((l) => l.status === id);
    return { id, label: stageLabel(id), color: stageColor(id), count: rows.length, value: rows.reduce((s, l) => s + val(l), 0) };
  });

  // ---- Closed in period
  const won = leads.filter((l) => l.status === "WON" && inPeriod(closedDate(l)));
  const lost = leads.filter((l) => l.status === "LOST" && inPeriod(closedDate(l)));
  const wonValue = won.reduce((s, l) => s + val(l), 0);
  const wonWithValue = won.filter((l) => l.value !== null);
  const winRate = won.length + lost.length > 0 ? won.length / (won.length + lost.length) : null;
  const avgWonValue = wonWithValue.length ? wonWithValue.reduce((s, l) => s + val(l), 0) / wonWithValue.length : null;
  const avgCycleDays = won.length
    ? won.reduce((s, l) => s + Math.max(0, differenceInCalendarDays(closedDate(l), l.createdAt)), 0) / won.length
    : null;

  // ---- Funnel: leads created in the period, by the furthest stage they reached.
  const created = leads.filter((l) => inPeriod(l.createdAt));
  const stageChanges = created.length
    ? await prisma.activity.findMany({
        where: { tenantId, entityType: "LEAD", type: "STAGE_CHANGED", entityId: { in: created.map((l) => l.id) } },
        select: { entityId: true, data: true },
      })
    : [];
  const furthest = new Map<string, number>();
  const bump = (id: string, stage: unknown) => {
    const idx = FUNNEL_STEPS.indexOf(stage as StageId);
    if (idx >= 0 && idx > (furthest.get(id) ?? -1)) furthest.set(id, idx);
  };
  for (const l of created) {
    furthest.set(l.id, 0);
    bump(l.id, l.status);
  }
  for (const a of stageChanges) {
    const d = a.data as { field?: string; value?: unknown } | null;
    if (d?.field === "status") bump(a.entityId, d.value);
  }
  const funnel = FUNNEL_STEPS.map((id, i) => ({
    id,
    label: stageLabel(id),
    count: [...furthest.values()].filter((v) => v >= i).length,
  }));

  // ---- Won revenue by month (last 12 months, independent of period)
  const firstMonth = startOfMonth(subMonths(now, 11));
  const months = Array.from({ length: 12 }, (_, i) => {
    const m = addMonths(firstMonth, i);
    return { key: format(m, "yyyy-MM"), label: format(m, "MMM", { locale: es }), longLabel: format(m, "MMMM yyyy", { locale: es }), value: 0, count: 0 };
  });
  for (const l of leads) {
    if (l.status !== "WON") continue;
    const m = months.find((x) => x.key === format(closedDate(l), "yyyy-MM"));
    if (m) {
      m.value += val(l);
      m.count += 1;
    }
  }

  // ---- By source (created in period)
  const sourceMap = new Map<string, { label: string; count: number; value: number; won: number }>();
  for (const l of created) {
    const key = l.source?.trim() || "Sin origen";
    const row = sourceMap.get(key) ?? { label: key, count: 0, value: 0, won: 0 };
    row.count += 1;
    row.value += val(l);
    if (l.status === "WON") row.won += 1;
    sourceMap.set(key, row);
  }
  const bySource = [...sourceMap.values()].sort((a, b) => b.count - a.count);

  // ---- By owner
  const memberName = new Map(members.map((m) => [m.id, m]));
  const ownerKeys = new Set<string>([...members.map((m) => m.id)]);
  for (const l of leads) ownerKeys.add(l.ownerId ?? "__none__");
  const byOwner = [...ownerKeys]
    .map((id) => {
      const mine = (l: (typeof leads)[number]) => (l.ownerId ?? "__none__") === id;
      const o = open.filter(mine);
      const w = won.filter(mine);
      const ls = lost.filter(mine);
      const m = memberName.get(id);
      return {
        id,
        name: id === "__none__" ? "Sin responsable" : m?.name ?? "Antiguo miembro",
        initials: id === "__none__" ? "—" : m?.initials ?? "?",
        avatar: m?.avatar ?? "",
        openCount: o.length,
        openValue: o.reduce((s, l) => s + val(l), 0),
        wonCount: w.length,
        wonValue: w.reduce((s, l) => s + val(l), 0),
        winRate: w.length + ls.length > 0 ? w.length / (w.length + ls.length) : null,
      };
    })
    .filter((r) => r.id !== "__none__" || r.openCount + r.wonCount > 0)
    .sort((a, b) => b.wonValue - a.wonValue || b.openValue - a.openValue);

  // ---- Activity per user (last 30 days)
  const activityByUser = activityRows
    .filter((r) => r.actorId)
    .map((r) => ({ id: r.actorId!, name: memberName.get(r.actorId!)?.name ?? "Antiguo miembro", count: r._count._all }))
    .sort((a, b) => b.count - a.count);

  // ---- Tasks created in period
  const completedTasks = tasks.filter((t) => t.status === "COMPLETED").length;
  const pendingTasks = tasks.length - completedTasks;
  const overdueTasks = tasks.filter((t) => t.status !== "COMPLETED" && t.dueDate && t.dueDate < now).length;

  return {
    hasLeads: leads.length > 0,
    kpis: {
      openCount: open.length,
      openValue: open.reduce((s, l) => s + val(l), 0),
      wonCount: won.length,
      lostCount: lost.length,
      wonValue,
      winRate,
      avgWonValue,
      avgCycleDays,
      createdCount: created.length,
    },
    pipeline,
    funnel,
    months,
    bySource,
    byOwner,
    activityByUser,
    tasks: { total: tasks.length, completed: completedTasks, pending: pendingTasks, overdue: overdueTasks },
  };
}
