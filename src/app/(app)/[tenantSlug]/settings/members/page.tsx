import React from "react";
import { Users } from "lucide-react";
import { MembersManagerClient } from "@/features/settings/components/members-manager-client";
import { SettingsPage } from "@/features/settings/components/settings-page";
import { prisma } from "@/lib/prisma";
import { isAdmin, requirePageContext } from "@/lib/tenant";
import { isInviteExpired } from "@/features/auth/server/invites";

export const metadata = { title: "Miembros | Ajustes | NotiCRM" };

export default async function MembersSettingsPage({ params }: { params: Promise<{ tenantSlug: string }> }) {
  const { tenantSlug } = await params;
  const ctx = await requirePageContext(tenantSlug);
  const admin = isAdmin(ctx.membership);

  const [memberships, invites] = await Promise.all([
    prisma.membership.findMany({
      where: { tenantId: ctx.tenant.id },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        userId: true,
        role: true,
        canAccessCompanies: true,
        canAccessPeople: true,
        canAccessLeads: true,
        canAccessTasks: true,
        visibilityScope: true,
        canCreate: true,
        canEdit: true,
        canDelete: true,
        canExport: true,
        user: { select: { id: true, name: true, email: true, image: true } },
      },
    }),
    // Pending invites are only shown to the people who can manage them.
    admin
      ? prisma.invite.findMany({
          where: { tenantId: ctx.tenant.id, status: "PENDING" },
          orderBy: { createdAt: "desc" },
          select: { id: true, email: true, role: true, updatedAt: true },
        })
      : Promise.resolve([]),
  ]);

  return (
    <SettingsPage
      wide
      icon={<Users size={16} />}
      title="Miembros"
      description={admin ? "Invita a tu equipo y decide qué puede ver y hacer cada miembro." : "Las personas con acceso a este espacio de trabajo."}
    >
      <MembersManagerClient
        tenantSlug={tenantSlug}
        memberships={memberships}
        invites={invites.map((i) => ({
          id: i.id,
          email: i.email,
          role: i.role,
          sentAt: i.updatedAt.toISOString(),
          expired: isInviteExpired(i),
        }))}
        currentUserId={ctx.userId}
        currentUserRole={ctx.membership.role}
      />
    </SettingsPage>
  );
}
