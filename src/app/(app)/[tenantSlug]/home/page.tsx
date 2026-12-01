import React from "react";
import { startOfMonth } from "date-fns";
import { prisma } from "@/lib/prisma";
import { canAccess, isAdmin, ownerScope, requirePageContext } from "@/lib/tenant";
import type { Prisma } from "@prisma/client";
import { getActivities, getTasks, resolveRecordNames } from "@/lib/queries";
import { OPEN_STAGES } from "@/features/leads/constants";
import { HomeClient } from "@/features/ai/components/home-client";
import { GettingStarted } from "@/features/onboarding/components/getting-started";

export default async function HomePage({ params }: { params: Promise<{ tenantSlug: string }> }) {
  const { tenantSlug } = await params;
  const ctx = await requirePageContext(tenantSlug);
  const t = ctx.tenant;
  const scope = ownerScope(ctx);
  const m = ctx.membership;
  const leadsOk = canAccess(m, "leads");
  const tasksOk = canAccess(m, "tasks");

  // The activity feed only shows records the member may see (sections + "only my records" scope).
  const sections = [
    { type: "COMPANY", ok: canAccess(m, "companies") },
    { type: "PERSON", ok: canAccess(m, "people") },
    { type: "LEAD", ok: leadsOk },
  ].filter((x) => x.ok);
  let activityWhere: Prisma.ActivityWhereInput = { entityType: { in: sections.map((x) => x.type) } };
  if (scope.ownerId) {
    const where = { tenantId: t.id, ownerId: scope.ownerId };
    const owned = await Promise.all(
      sections.map(async ({ type }) => {
        const rows =
          type === "COMPANY"
            ? await prisma.company.findMany({ where, select: { id: true } })
            : type === "PERSON"
              ? await prisma.person.findMany({ where, select: { id: true } })
              : await prisma.lead.findMany({ where, select: { id: true } });
        return { entityType: type, entityId: { in: rows.map((r) => r.id) } };
      })
    );
    activityWhere = { OR: owned };
  }

  const [open, wonMonth, tasks, tasksDue, activities, chats, newCompanies] = await Promise.all([
    leadsOk
      ? prisma.lead.aggregate({ where: { tenantId: t.id, ...scope, status: { in: OPEN_STAGES } }, _sum: { value: true }, _count: { _all: true } })
      : null,
    leadsOk
      ? prisma.lead.aggregate({
          where: { tenantId: t.id, ...scope, status: "WON", closedAt: { gte: startOfMonth(new Date()) } },
          _sum: { value: true },
          _count: { _all: true },
        })
      : null,
    tasksOk ? getTasks(t.id, { assigneeId: ctx.userId, status: { not: "COMPLETED" } }, 8) : [],
    tasksOk
      ? prisma.task.count({ where: { tenantId: t.id, assigneeId: ctx.userId, status: { not: "COMPLETED" }, dueDate: { lte: new Date() } } })
      : 0,
    getActivities(t.id, activityWhere, 30).then((rows) => {
      // The same event can be logged on several records (e.g. an email on the person and the deal).
      const seen = new Set<string>();
      return rows.filter((a) => {
        const k = `${a.summary}|${a.createdAt.slice(0, 19)}`;
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      }).slice(0, 12);
    }),
    prisma.aiChat.findMany({
      where: { tenantId: t.id, userId: ctx.userId },
      orderBy: { updatedAt: "desc" },
      take: 8,
      select: { id: true, title: true },
    }),
    canAccess(m, "companies") ? prisma.company.count({ where: { tenantId: t.id, ...scope, createdAt: { gte: startOfMonth(new Date()) } } }) : 0,
  ]);
  const nameOf = await resolveRecordNames(t.id, activities.map((a) => ({ type: a.entityType, id: a.entityId })));
  const recordNames = Object.fromEntries(
    activities.flatMap((a) => {
      const name = nameOf(a.entityType, a.entityId);
      return name ? [[`${a.entityType}:${a.entityId}`, name]] : [];
    })
  );

  const provider = t.aiProvider as "gemini" | "openai" | "anthropic";
  const providerKey = provider === "anthropic" ? t.anthropicApiKey : provider === "openai" ? t.openaiApiKey : t.geminiApiKey;

  return (
    <HomeClient
      tenantSlug={tenantSlug}
      gettingStarted={<GettingStarted tenantSlug={tenantSlug} />}
      firstName={(ctx.userName ?? "").split(" ")[0] || "de nuevo"}
      aiReady={t.aiEnabled && Boolean(providerKey)}
      aiProvider={provider}
      canConfigureAi={isAdmin(m)}
      access={{ leads: leadsOk, tasks: tasksOk, companies: canAccess(m, "companies"), reports: isAdmin(m) }}
      recordNames={recordNames}
      chats={chats}
      tasks={tasks}
      activities={activities}
      kpis={{
        openCount: open?._count._all ?? 0,
        openValue: open?._sum.value ?? 0,
        wonCount: wonMonth?._count._all ?? 0,
        wonValue: wonMonth?._sum.value ?? 0,
        tasksDue,
        newCompanies,
      }}
    />
  );
}
