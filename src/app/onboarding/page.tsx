import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { OnboardingWizard } from "@/features/onboarding/components/onboarding-wizard";
import { isInviteExpired } from "@/features/auth/server/invites";

export const metadata = {
  title: "Configura tu espacio - NotiCRM",
};

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login?callbackUrl=%2Fonboarding");

  // Read memberships from the DB: the JWT tenantSlug is set at sign-in and can be stale.
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      name: true,
      email: true,
      image: true,
      memberships: {
        select: { tenant: { select: { slug: true, name: true } } },
        orderBy: { createdAt: "asc" },
      },
    },
  });
  // Session for a user that no longer exists: force a clean sign-out.
  if (!user) redirect("/signout");

  const sp = await searchParams;
  const wantsNewWorkspace = sp.new === "1";
  const firstWorkspace = user.memberships[0]?.tenant;

  if (firstWorkspace && !wantsNewWorkspace) {
    redirect(`/${firstWorkspace.slug}/home`);
  }

  const pendingInvites = user.email
    ? (
        await prisma.invite.findMany({
          where: { email: { equals: user.email, mode: "insensitive" }, status: "PENDING" },
          select: { token: true, updatedAt: true, tenant: { select: { name: true } } },
        })
      )
        .filter((i) => !isInviteExpired(i))
        .map((i) => ({ token: i.token, tenantName: i.tenant.name }))
    : [];

  return (
    <OnboardingWizard
      initialStep={firstWorkspace ? 2 : 1}
      initialName={user.name ?? ""}
      initialAvatarUrl={user.image}
      email={user.email}
      year={new Date().getFullYear()}
      cancelHref={firstWorkspace ? `/${firstWorkspace.slug}/home` : null}
      pendingInvites={pendingInvites}
    />
  );
}
