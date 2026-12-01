"use server";

import { prisma } from "@/lib/prisma";
import { actionError, requireActionContext, type TenantContext, ownerScope } from "@/lib/tenant";
import { assertEntityInTenant, entityDisplayName, isEntityType, logActivity, revalidateTenant } from "@/lib/crm";

async function assertAssignee(ctx: TenantContext, assigneeId: string) {
  const m = await prisma.membership.findFirst({ where: { tenantId: ctx.tenant.id, userId: assigneeId } });
  if (!m) throw new Error("El usuario asignado no pertenece al espacio de trabajo");
}

export async function createTask(
  tenantSlug: string,
  title: string,
  dueDate?: Date | string | null,
  assigneeId?: string | null,
  relatedEntityId?: string | null,
  relatedEntityType?: string | null
) {
  try {
    const ctx = await requireActionContext(tenantSlug, { section: "tasks", operation: "create" });
    const cleanTitle = title.trim();
    if (!cleanTitle) return { error: "El título es obligatorio" };

    const assignee = assigneeId || ctx.userId;
    await assertAssignee(ctx, assignee);

    let entityType: string | null = null;
    let entityId: string | null = null;
    if (relatedEntityId && relatedEntityType) {
      if (!isEntityType(relatedEntityType)) return { error: "Registro no válido" };
      await assertEntityInTenant(ctx.tenant.id, relatedEntityType, relatedEntityId, ownerScope(ctx));
      entityType = relatedEntityType;
      entityId = relatedEntityId;
    }

    const due = dueDate ? new Date(dueDate) : null;
    if (due && Number.isNaN(due.getTime())) return { error: "Fecha no válida" };

    const task = await prisma.task.create({
      data: {
        tenantId: ctx.tenant.id,
        title: cleanTitle.slice(0, 500),
        dueDate: due,
        assigneeId: assignee,
        relatedEntityId: entityId,
        relatedEntityType: entityType,
        status: "TODO",
        priority: "MEDIUM",
      },
      include: { assignee: { select: { id: true, name: true, email: true, image: true } } },
    });

    if (entityType && entityId && isEntityType(entityType)) {
      await logActivity({
        tenantId: ctx.tenant.id,
        entityType,
        entityId,
        type: "TASK_CREATED",
        actorId: ctx.userId,
        summary: `creó la tarea «${task.title}»`,
        data: { taskId: task.id },
      });
    }

    revalidateTenant(tenantSlug);
    return {
      success: true,
      task: {
        id: task.id,
        title: task.title,
        dueDate: task.dueDate?.toISOString() ?? null,
        status: task.status,
        assignee: task.assignee,
        relatedEntityId: entityId,
        relatedEntityType: entityType,
        recordName: entityType && entityId && isEntityType(entityType) ? await entityDisplayName(ctx.tenant.id, entityType, entityId) : null,
        createdAt: task.createdAt.toISOString(),
      },
    };
  } catch (err) {
    if (err instanceof Error && /no pertenece|no encontrado/.test(err.message)) return { error: err.message };
    return actionError(err, "No se pudo crear la tarea");
  }
}

export async function updateTaskStatus(tenantSlug: string, taskId: string, completed: boolean) {
  try {
    const ctx = await requireActionContext(tenantSlug, { section: "tasks", write: true });
    const task = await prisma.task.findFirst({ where: { id: taskId, tenantId: ctx.tenant.id } });
    if (!task) return { error: "Tarea no encontrada" };
    // Members without edit rights can still complete tasks assigned to them.
    if (task.assigneeId !== ctx.userId) await requireActionContext(tenantSlug, { section: "tasks", operation: "edit" });

    await prisma.task.update({
      where: { id: taskId },
      data: { status: completed ? "COMPLETED" : "TODO", completedAt: completed ? new Date() : null },
    });

    if (completed && task.relatedEntityId && task.relatedEntityType && isEntityType(task.relatedEntityType)) {
      await logActivity({
        tenantId: ctx.tenant.id,
        entityType: task.relatedEntityType,
        entityId: task.relatedEntityId,
        type: "TASK_COMPLETED",
        actorId: ctx.userId,
        summary: `completó la tarea «${task.title}»`,
        data: { taskId },
      });
    }

    revalidateTenant(tenantSlug);
    return { success: true };
  } catch (err) {
    return actionError(err, "No se pudo actualizar la tarea");
  }
}

export async function updateTask(
  tenantSlug: string,
  taskId: string,
  patch: { title?: string; dueDate?: string | null; assigneeId?: string | null }
) {
  try {
    const ctx = await requireActionContext(tenantSlug, { section: "tasks", operation: "edit" });
    const task = await prisma.task.findFirst({ where: { id: taskId, tenantId: ctx.tenant.id } });
    if (!task) return { error: "Tarea no encontrada" };

    const data: { title?: string; dueDate?: Date | null; assigneeId?: string | null } = {};
    if (patch.title !== undefined) {
      if (!patch.title.trim()) return { error: "El título es obligatorio" };
      data.title = patch.title.trim().slice(0, 500);
    }
    if (patch.dueDate !== undefined) {
      const d = patch.dueDate ? new Date(patch.dueDate) : null;
      if (d && Number.isNaN(d.getTime())) return { error: "Fecha no válida" };
      data.dueDate = d;
    }
    if (patch.assigneeId !== undefined) {
      if (patch.assigneeId) await assertAssignee(ctx, patch.assigneeId);
      data.assigneeId = patch.assigneeId;
    }
    await prisma.task.update({ where: { id: taskId }, data });
    revalidateTenant(tenantSlug);
    return { success: true };
  } catch (err) {
    return actionError(err, "No se pudo actualizar la tarea");
  }
}

export async function deleteTask(tenantSlug: string, taskId: string) {
  try {
    const ctx = await requireActionContext(tenantSlug, { section: "tasks", write: true });
    const task = await prisma.task.findFirst({ where: { id: taskId, tenantId: ctx.tenant.id } });
    if (!task) return { error: "Tarea no encontrada" };
    if (task.assigneeId !== ctx.userId) await requireActionContext(tenantSlug, { section: "tasks", operation: "delete" });
    await prisma.task.delete({ where: { id: taskId } });
    revalidateTenant(tenantSlug);
    return { success: true };
  } catch (err) {
    return actionError(err, "No se pudo eliminar la tarea");
  }
}
