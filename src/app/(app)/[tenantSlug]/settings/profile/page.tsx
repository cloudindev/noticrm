import React from "react";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requirePageContext } from "@/lib/tenant";
import { ProfileClient } from "@/features/settings/components/profile-client";

export const metadata = {
  title: "Perfil | NotiCRM",
  description: "Gestiona tu perfil y credenciales.",
};

export default async function ProfilePage({ params }: { params: Promise<{ tenantSlug: string }> }) {
  const { tenantSlug } = await params;
  const ctx = await requirePageContext(tenantSlug);

  const user = await prisma.user.findUnique({
    where: { id: ctx.userId },
    select: { name: true, email: true, image: true, passwordHash: true },
  });
  if (!user) notFound();

  return (
    <div className="px-4 py-8 sm:p-8 lg:p-12">
      <ProfileClient
        tenantSlug={tenantSlug}
        user={{ name: user.name, email: user.email, image: user.image, hasPassword: Boolean(user.passwordHash) }}
      />
    </div>
  );
}
