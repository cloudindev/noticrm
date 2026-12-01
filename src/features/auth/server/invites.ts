import crypto from "crypto";
import type { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { syncSubscriptionSeats } from "@/features/billing/server/seats";
import { getAppUrl } from "./app-url";
import { emailLayout, escapeHtml, sendEmail } from "./email";
import { RATE_LIMITS, rateLimit, rateLimitMessage } from "@/lib/rate-limit";

export const INVITE_TTL_DAYS = 14;

export type MemberPermissionsPayload = {
  canAccessCompanies: boolean;
  canAccessPeople: boolean;
  canAccessLeads: boolean;
  canAccessTasks: boolean;
  visibilityScope: "GLOBAL" | "OWNED";
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canExport: boolean;
};

export const DEFAULT_PERMISSIONS: MemberPermissionsPayload = {
  canAccessCompanies: true,
  canAccessPeople: true,
  canAccessLeads: true,
  canAccessTasks: true,
  visibilityScope: "GLOBAL",
  canCreate: true,
  canEdit: true,
  canDelete: false,
  canExport: false,
};

const FULL_PERMISSIONS: MemberPermissionsPayload = {
  canAccessCompanies: true,
  canAccessPeople: true,
  canAccessLeads: true,
  canAccessTasks: true,
  visibilityScope: "GLOBAL",
  canCreate: true,
  canEdit: true,
  canDelete: true,
  canExport: true,
};

/** Roles an admin may assign. OWNER can only be granted by an OWNER. */
const ASSIGNABLE_ROLES: Role[] = ["ADMIN", "MANAGER", "MEMBER", "READ_ONLY"];

export function canAssignRole(actorRole: Role, role: Role) {
  if (role === "OWNER") return actorRole === "OWNER";
  return ASSIGNABLE_ROLES.includes(role);
}

/** Normalises a permissions payload coming from the client; admins always get everything. */
export function permissionsForRole(role: Role, p?: Partial<MemberPermissionsPayload> | null): MemberPermissionsPayload {
  if (role === "OWNER" || role === "ADMIN") return { ...FULL_PERMISSIONS };
  const src = { ...DEFAULT_PERMISSIONS, ...(p ?? {}) };
  return {
    canAccessCompanies: !!src.canAccessCompanies,
    canAccessPeople: !!src.canAccessPeople,
    canAccessLeads: !!src.canAccessLeads,
    canAccessTasks: !!src.canAccessTasks,
    visibilityScope: src.visibilityScope === "OWNED" ? "OWNED" : "GLOBAL",
    canCreate: !!src.canCreate,
    canEdit: !!src.canEdit,
    canDelete: !!src.canDelete,
    canExport: !!src.canExport,
  };
}

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export function isValidEmail(email: string) {
  return EMAIL_RE.test(email);
}

export function isInviteExpired(invite: { updatedAt: Date }) {
  return Date.now() - invite.updatedAt.getTime() > INVITE_TTL_DAYS * 24 * 60 * 60 * 1000;
}

export function newToken() {
  return crypto.randomBytes(32).toString("hex");
}

export async function sendInviteEmail(opts: {
  email: string;
  token: string;
  tenantName: string;
  inviterName: string;
  reminder?: boolean;
}) {
  const link = `${await getAppUrl()}/invite?token=${opts.token}`;
  const tenant = escapeHtml(opts.tenantName);
  const inviter = escapeHtml(opts.inviterName);
  return sendEmail({
    to: opts.email,
    subject: `${opts.reminder ? "Recordatorio: " : ""}${opts.inviterName} te ha invitado a ${opts.tenantName} en NotiCRM`,
    link,
    html: emailLayout({
      preheader: `${opts.inviterName} te espera en ${opts.tenantName}. Acepta la invitación para empezar a colaborar.`,
      title: opts.reminder ? `Tu invitación a ${tenant} sigue pendiente` : `Únete a ${tenant} en NotiCRM`,
      body:
        `<p><strong>${inviter}</strong> te ha invitado a unirte al espacio de trabajo <strong>${tenant}</strong> en NotiCRM.</p>` +
        `<p>Allí tu equipo comparte contactos, oportunidades, tareas y facturas. Acepta la invitación para crear tu acceso (o entrar con tu cuenta) y empezar a colaborar.</p>`,
      details: [
        { label: "Espacio de trabajo", value: opts.tenantName },
        { label: "Invitación de", value: opts.inviterName },
        { label: "Para", value: opts.email },
      ],
      ctaLabel: "Aceptar invitación",
      ctaUrl: link,
      footer: `La invitación caduca en ${INVITE_TTL_DAYS} días y solo funciona con ${escapeHtml(opts.email)}. Si no esperabas este correo, puedes ignorarlo sin problema.`,
      reason: `Recibes este email porque ${opts.inviterName} te ha invitado a NotiCRM.`,
    }),
  });
}

type CreateInviteInput = {
  tenant: { id: string; name: string };
  inviter: { id: string; name: string | null; email: string | null; role: Role };
  email: string;
  role: Role;
  permissions?: Partial<MemberPermissionsPayload> | null;
};

/**
 * Creates (or refreshes) a pending invite and emails it. Callers must already have checked that the
 * inviter is an admin of `tenant`. There is no member limit: every seat is billed per user.
 */
export async function createInvite(input: CreateInviteInput): Promise<{ success: true; emailSent: boolean } | { error: string }> {
  const email = normalizeEmail(input.email);
  if (!isValidEmail(email)) return { error: `Email no válido: ${input.email}` };
  if (!canAssignRole(input.inviter.role, input.role)) return { error: "No puedes asignar ese rol" };
  if (input.inviter.email && normalizeEmail(input.inviter.email) === email) {
    return { error: "No puedes invitarte a ti mismo" };
  }

  const existingMember = await prisma.membership.findFirst({
    where: { tenantId: input.tenant.id, user: { email: { equals: email, mode: "insensitive" } } },
    select: { id: true },
  });
  if (existingMember) return { error: `${email} ya es miembro de este espacio de trabajo` };

  const existingInvite = await prisma.invite.findFirst({
    where: { tenantId: input.tenant.id, email: { equals: email, mode: "insensitive" } },
  });

  const limited = await rateLimit(RATE_LIMITS.inviteSendTenant, input.tenant.id);
  if (!limited.ok) return { error: rateLimitMessage(limited.retryAfterMs) };

  const token = newToken();
  const data = {
    email,
    role: input.role,
    inviterId: input.inviter.id,
    status: "PENDING",
    token,
    ...permissionsForRole(input.role, input.permissions),
  };

  if (existingInvite) {
    await prisma.invite.update({ where: { id: existingInvite.id }, data });
  } else {
    await prisma.invite.create({ data: { ...data, tenantId: input.tenant.id } });
  }

  // The JWT name can be stale (e.g. set during onboarding), so read it from the DB.
  const inviterUser = await prisma.user.findUnique({ where: { id: input.inviter.id }, select: { name: true, email: true } });
  const emailSent = await sendInviteEmail({
    email,
    token,
    tenantName: input.tenant.name,
    inviterName: inviterUser?.name || input.inviter.name || inviterUser?.email || input.inviter.email || "Un compañero",
  });
  return { success: true, emailSent };
}

export type InviteLookup = NonNullable<Awaited<ReturnType<typeof findInviteByToken>>>;

export async function findInviteByToken(token: string) {
  if (!token || !/^[a-z0-9]{10,128}$/i.test(token)) return null;
  return prisma.invite.findUnique({
    where: { token },
    include: {
      tenant: { select: { id: true, name: true, slug: true, logoUrl: true } },
      inviter: { select: { name: true, email: true } },
    },
  });
}

/**
 * Accepts an invite for the given user: creates the membership with the invite's role and
 * permissions and marks the invite ACCEPTED. Returns the workspace slug.
 */
export async function acceptInviteForUser(
  token: string,
  user: { id: string; email: string }
): Promise<{ success: true; slug: string } | { error: string }> {
  const invite = await findInviteByToken(token);
  if (!invite) return { error: "La invitación no existe o ya no es válida." };
  if (normalizeEmail(invite.email) !== normalizeEmail(user.email)) {
    return { error: "Esta invitación es para otra dirección de email." };
  }

  const existing = await prisma.membership.findUnique({
    where: { userId_tenantId: { userId: user.id, tenantId: invite.tenantId } },
    select: { id: true },
  });
  if (existing) {
    if (invite.status === "PENDING") {
      await prisma.invite.update({ where: { id: invite.id }, data: { status: "ACCEPTED" } });
    }
    return { success: true, slug: invite.tenant.slug };
  }

  if (invite.status !== "PENDING") return { error: "Esta invitación ya se ha utilizado." };
  if (isInviteExpired(invite)) return { error: "Esta invitación ha caducado. Pide que te la reenvíen." };

  await prisma.$transaction([
    prisma.membership.create({
      data: {
        userId: user.id,
        tenantId: invite.tenantId,
        role: invite.role,
        canAccessCompanies: invite.canAccessCompanies,
        canAccessPeople: invite.canAccessPeople,
        canAccessLeads: invite.canAccessLeads,
        canAccessTasks: invite.canAccessTasks,
        visibilityScope: invite.visibilityScope,
        canCreate: invite.canCreate,
        canEdit: invite.canEdit,
        canDelete: invite.canDelete,
        canExport: invite.canExport,
      },
    }),
    prisma.invite.update({ where: { id: invite.id }, data: { status: "ACCEPTED" } }),
  ]);
  await syncSubscriptionSeats(invite.tenantId);

  return { success: true, slug: invite.tenant.slug };
}
