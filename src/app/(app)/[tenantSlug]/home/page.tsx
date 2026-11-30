import React from "react";
import { startOfMonth } from "date-fns";
import { prisma } from "@/lib/prisma";
import { canAccess, isAdmin, ownerScope, requirePageContext } from "@/lib/tenant";
import { getActivities, getTasks } from "@/lib/queries";
import { OPEN_STAGES } from "@/features/leads/constants";
import { HomeClient } from "@/features/ai/components/home-client";

export default async function HomePage({ params }: { params: Promise<{ tenantSlug: string }> }) {
  const { tenantSlug } = await params;
  const ctx = await requirePageContext(tenantSlug);
  const t = ctx.tenant;
  const scope = ownerScope(ctx);
  const leadsOk = canAccess(ctx.membership, "leads");

  const [open, wonMonth, tasks, activities, chats, newCompanies] = await Promise.all([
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
    canAccess(ctx.membership, "tasks") ? getTasks(t.id, { assigneeId: ctx.userId, status: { not: "COMPLETED" } }, 8) : [],
    getActivities(t.id, {}, 30).then((rows) => {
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
    prisma.company.count({ where: { tenantId: t.id, ...scope, createdAt: { gte: startOfMonth(new Date()) } } }),
  ]);

  const provider = t.aiProvider as "gemini" | "openai" | "anthropic";
  const providerKey = provider === "anthropic" ? t.anthropicApiKey : provider === "openai" ? t.openaiApiKey : t.geminiApiKey;

  return (
    <HomeClient
      tenantSlug={tenantSlug}
      firstName={(ctx.userName ?? "").split(" ")[0] || "de nuevo"}
      aiReady={t.aiEnabled && Boolean(providerKey)}
      aiProvider={provider}
      canConfigureAi={isAdmin(ctx.membership)}
      chats={chats}
      tasks={tasks}
      activities={activities}
      kpis={{
        openCount: open?._count._all ?? 0,
        openValue: open?._sum.value ?? 0,
        wonCount: wonMonth?._count._all ?? 0,
        wonValue: wonMonth?._sum.value ?? 0,
        tasksDue: tasks.filter((x) => x.dueDate && new Date(x.dueDate) <= new Date()).length,
        newCompanies,
      }}
    />
  );
}
