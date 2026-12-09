import React from "react";
import { prisma } from "@/lib/prisma";
import { canAccess, isAdmin, requirePageContext } from "@/lib/tenant";
import { initialsOf } from "@/lib/initials";
import { AppSidebar } from "@/components/app/app-sidebar";
import { CommandPaletteProvider } from "@/components/app/command-palette";
import { TrialBanner } from "@/features/billing/components/trial-banner";
import { billingState } from "@/features/billing/plans";
import { syncMailboxInBackground } from "@/features/mailbox/server/auto-sync";

export default async function AppLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ tenantSlug: string }>;
}) {
  const { tenantSlug } = await params;
  const ctx = await requirePageContext(tenantSlug);
  const m = ctx.membership;
  // New emails with contacts land in the CRM without waiting for the daily sync.
  syncMailboxInBackground(ctx.tenant.id, ctx.userId);

  const [user, memberships, openTasks] = await Promise.all([
    prisma.user.findUnique({ where: { id: ctx.userId }, select: { name: true, email: true, image: true } }),
    prisma.membership.findMany({
      where: { userId: ctx.userId },
      include: { tenant: { select: { slug: true, name: true, logoUrl: true } } },
      orderBy: { createdAt: "asc" },
    }),
    prisma.task.count({ where: { tenantId: ctx.tenant.id, assigneeId: ctx.userId, status: { not: "COMPLETED" } } }),
  ]);

  const userName = user?.name || user?.email || "Usuario";
  const billingEnabled = (ctx.tenant.modules ?? []).includes("billing");
  const billing = billingState(ctx.tenant);

  const access = {
    companies: canAccess(m, "companies"),
    people: canAccess(m, "people"),
    leads: canAccess(m, "leads"),
    tasks: canAccess(m, "tasks"),
    admin: isAdmin(m),
  };

  return (
    <CommandPaletteProvider tenantSlug={tenantSlug} billingEnabled={billingEnabled} access={access}>
      <div className="flex h-screen w-full overflow-hidden bg-background">
        <AppSidebar
          tenantSlug={tenantSlug}
          tenantName={ctx.tenant.name}
          tenantLogoUrl={ctx.tenant.logoUrl}
          workspaces={memberships.map((x) => x.tenant)}
          user={{ name: userName, email: user?.email ?? "", initials: initialsOf(userName), image: user?.image ?? null }}
          access={access}
          openTasks={openTasks}
          billingEnabled={billingEnabled}
        />
        <div className="flex flex-1 min-w-0 flex-col pt-12 md:pt-0">
          <TrialBanner state={billing} tenantSlug={tenantSlug} admin={isAdmin(m)} />
          <main className="flex-1 min-h-0 overflow-y-auto">{children}</main>
        </div>
      </div>
    </CommandPaletteProvider>
  );
}
