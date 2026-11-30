import { prisma } from "@/lib/prisma";

/** Returns the email a valid reset token belongs to, or null. */
export async function findValidResetToken(token: string) {
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const row = await prisma.verificationToken.findUnique({ where: { token } });
  if (!row || !row.identifier.startsWith("reset:")) return null;
  if (row.expires.getTime() < Date.now()) return null;
  return { email: row.identifier.slice("reset:".length), identifier: row.identifier };
}
