import { prisma } from "@/lib/prisma";

/**
 * Where a signed-in user should land: their first workspace, or onboarding when they have none.
 * Reads memberships from the DB (the JWT `tenantSlug` can be stale). Returns null if the user no longer exists.
 */
export async function getHomePathForUser(userId: string): Promise<string | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      memberships: {
        select: { tenant: { select: { slug: true } } },
        orderBy: { createdAt: "asc" },
        take: 1,
      },
    },
  });
  if (!user) return null;
  const slug = user.memberships[0]?.tenant.slug;
  return slug ? `/${slug}/home` : "/onboarding";
}
