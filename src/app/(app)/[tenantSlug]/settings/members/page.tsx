import React from 'react';
import { User } from 'lucide-react';
import { MembersManagerClient } from '@/features/settings/components/members-manager-client';
import { prisma } from "@/lib/prisma";
import { requirePageContext } from "@/lib/tenant";
import { isInviteExpired } from "@/features/auth/server/invites";

export default async function MembersSettingsPage({
  params,
}: {
  params: Promise<{ tenantSlug: string }>;
}) {
  const { tenantSlug } = await params;
  const ctx = await requirePageContext(tenantSlug);

  const [memberships, invites] = await Promise.all([
    prisma.membership.findMany({
      where: { tenantId: ctx.tenant.id },
      orderBy: { createdAt: "asc" },
      include: { user: { select: { id: true, name: true, email: true, image: true } } },
    }),
    prisma.invite.findMany({
      where: { tenantId: ctx.tenant.id, status: 'PENDING' },
      orderBy: { createdAt: "desc" },
      select: { id: true, email: true, role: true, createdAt: true, updatedAt: true },
    }),
  ]);

  return (
    <div className="flex flex-col h-full w-full">
      {/* Top Header */}
      <div className="flex h-14 items-center px-6 border-b border-border/40 gap-2 shrink-0 bg-background z-10 sticky top-0">
        <User size={16} className="text-muted-foreground" />
        <span className="text-sm font-semibold">Miembros</span>
      </div>

      <div className="flex-1 overflow-y-auto w-full">
        <div className="mx-auto max-w-5xl py-10 px-8">
          <div className="mb-6">
            <h1 className="text-2xl font-semibold mb-1">Miembros</h1>
            <p className="text-sm text-muted-foreground">Gestiona los miembros, niveles de acceso e invita nuevos usuarios.</p>
          </div>

          <div className="flex items-center gap-6 border-b border-border/40 mb-6 px-1">
            <div className="pb-3 border-b-2 border-primary text-sm font-semibold flex items-center gap-2">
              <User size={15} className="text-muted-foreground" />
              Miembros
            </div>
          </div>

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
        </div>
      </div>
    </div>
  );
}
