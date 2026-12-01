import React from "react";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requirePageContext } from "@/lib/tenant";
import { User } from "lucide-react";
import { ProfileClient } from "@/features/settings/components/profile-client";
import { SettingsPage } from "@/features/settings/components/settings-page";

export const metadata = {
  title: "Perfil | Ajustes | NotiCRM",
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
    <SettingsPage icon={<User size={16} />} title="Perfil" description="Tus datos personales. Son los mismos en todos tus espacios de trabajo.">
      <ProfileClient
        tenantSlug={tenantSlug}
        user={{ name: user.name, email: user.email, image: user.image, hasPassword: Boolean(user.passwordHash) }}
      />
    </SettingsPage>
  );
}
