"use server";

import type { Role } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { actionError, requireActionContext } from "@/lib/tenant";
import { syncSubscriptionSeats } from "@/features/billing/server/seats";
import { RATE_LIMITS, rateLimit, rateLimitMessage } from "@/lib/rate-limit";
import {
  canAssignRole,
  createInvite,
  permissionsForRole,
  sendInviteEmail,
  type MemberPermissionsPayload,
} from "@/features/auth/server/invites";

type Fail = { error: string };
type Ok<T = object> = { success: true } & T;

function membersPath(tenantSlug: string) {
  return `/${tenantSlug}/settings/members`;
}

export async function inviteMemberAction(
  tenantSlug: string,
  email: string,
  role: Role,
  permissions: MemberPermissionsPayload
): Promise<Ok<{ emailSent: boolean }> | Fail> {
  try {
    const ctx = await requireActionContext(tenantSlug, { adminOnly: true });
    const res = await createInvite({
      tenant: ctx.tenant,
      inviter: { id: ctx.userId, name: ctx.userName, email: ctx.userEmail, role: ctx.membership.role },
      email,
      role,
      permissions,
    });
    if ("error" in res) return { error: res.error };
    revalidatePath(membersPath(tenantSlug));
    return { success: true as const, emailSent: res.emailSent };
  } catch (err) {
    return actionError(err, "Ocurrió un error inesperado al invitar al usuario.");
  }
}

export async function updateMemberPermissionsAction(
  tenantSlug: string,
  membershipId: string,
  role: Role,
  permissions: MemberPermissionsPayload
): Promise<Ok | Fail> {
  try {
    const ctx = await requireActionContext(tenantSlug, { adminOnly: true });
    const actorRole = ctx.membership.role;

    // Scope by tenant: never touch a membership from another workspace.
    const target = await prisma.membership.findFirst({
      where: { id: membershipId, tenantId: ctx.tenant.id },
      select: { id: true, role: true, userId: true },
    });
    if (!target) return { error: "Miembro no encontrado." };
    if (target.userId === ctx.userId) return { error: "No puedes cambiar tu propio rol." };
    if (target.role === "OWNER" && actorRole !== "OWNER") {
      return { error: "Solo un propietario puede modificar a otro propietario." };
    }
    if (!canAssignRole(actorRole, role)) {
      return { error: role === "OWNER" ? "Solo un propietario puede asignar el rol de propietario." : "Rol no válido." };
    }

    if (target.role === "OWNER" && role !== "OWNER") {
      const owners = await prisma.membership.count({ where: { tenantId: ctx.tenant.id, role: "OWNER" } });
      if (owners <= 1) return { error: "El espacio de trabajo debe tener al menos un propietario." };
    }

    await prisma.membership.update({
      where: { id: target.id },
      data: { role, ...permissionsForRole(role, permissions) },
    });

    revalidatePath(membersPath(tenantSlug));
    return { success: true as const };
  } catch (err) {
    return actionError(err, "Error al actualizar los permisos del miembro.");
  }
}

export async function revokeMembershipAction(tenantSlug: string, membershipId: string): Promise<Ok | Fail> {
  try {
    const ctx = await requireActionContext(tenantSlug, { adminOnly: true, allowExpired: true });

    const target = await prisma.membership.findFirst({
      where: { id: membershipId, tenantId: ctx.tenant.id },
      select: { id: true, role: true, userId: true },
    });
    if (!target) return { error: "Miembro no encontrado." };
    if (target.userId === ctx.userId) return { error: "No puedes eliminar tu propia membresía desde aquí." };
    if (target.role === "OWNER") return { error: "No se puede eliminar a un propietario del espacio de trabajo." };

    await prisma.membership.delete({ where: { id: target.id } });
    await syncSubscriptionSeats(ctx.tenant.id);

    revalidatePath(membersPath(tenantSlug));
    return { success: true as const };
  } catch (err) {
    return actionError(err, "Error al revocar el acceso del miembro.");
  }
}

export async function resendInviteAction(tenantSlug: string, inviteId: string): Promise<Ok<{ emailSent: boolean }> | Fail> {
  try {
    const ctx = await requireActionContext(tenantSlug, { adminOnly: true });

    const invite = await prisma.invite.findFirst({
      where: { id: inviteId, tenantId: ctx.tenant.id, status: "PENDING" },
    });
    if (!invite) return { error: "Invitación no encontrada." };

    // Same daily budget as new invites: resending is also an outgoing email.
    const limited = await rateLimit(RATE_LIMITS.inviteSendTenant, ctx.tenant.id);
    if (!limited.ok) return { error: rateLimitMessage(limited.retryAfterMs) };

    // Touching the invite restarts its 14-day validity window.
    await prisma.invite.update({ where: { id: invite.id }, data: { updatedAt: new Date() } });

    const emailSent = await sendInviteEmail({
      email: invite.email,
      token: invite.token,
      tenantName: ctx.tenant.name,
      inviterName: ctx.userName || ctx.userEmail || "Un compañero",
      reminder: true,
    });

    revalidatePath(membersPath(tenantSlug));
    return { success: true as const, emailSent };
  } catch (err) {
    return actionError(err, "Error inesperado al reenviar la invitación.");
  }
}

export async function cancelInviteAction(tenantSlug: string, inviteId: string): Promise<Ok | Fail> {
  try {
    const ctx = await requireActionContext(tenantSlug, { adminOnly: true, allowExpired: true });

    const res = await prisma.invite.deleteMany({ where: { id: inviteId, tenantId: ctx.tenant.id } });
    if (res.count === 0) return { error: "Invitación no encontrada." };

    revalidatePath(membersPath(tenantSlug));
    return { success: true as const };
  } catch (err) {
    return actionError(err, "Error al cancelar la invitación.");
  }
}
