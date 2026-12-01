import React from "react";
import { TasksClient } from "@/features/tasks/components/tasks-client";
import { permissionsFor, requirePageContext } from "@/lib/tenant";
import { getMembers, getTasks } from "@/lib/queries";

export const metadata = {
  title: "Tareas | NotiCRM",
  description: "Gestiona tus tareas y seguimientos.",
};

export default async function TasksPage({ params }: { params: Promise<{ tenantSlug: string }> }) {
  const { tenantSlug } = await params;
  const ctx = await requirePageContext(tenantSlug, "tasks");

  const [tasks, members] = await Promise.all([getTasks(ctx.tenant.id), getMembers(ctx.tenant.id)]);

  return (
    <div className="h-full w-full">
      <TasksClient initialTasks={tasks} tenantSlug={tenantSlug} members={members} currentUserId={ctx.userId} permissions={permissionsFor(ctx.membership)} />
    </div>
  );
}
