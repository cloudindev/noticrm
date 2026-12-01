import { createHash } from "node:crypto";
import { cache } from "react";
import NextAuth, { CredentialsSignin } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { authConfig } from "./auth.config";
import { RATE_LIMITS, clientIpFrom, peekRateLimit, rateLimit, resetRateLimit } from "@/lib/rate-limit";

/** Surfaces as `code: "rate_limited"` in signIn()'s result; the UI shows a generic message. */
class RateLimitedSignin extends CredentialsSignin {
  code = "rate_limited";
}

/**
 * bcrypt hash (cost 10, same as real accounts) of a throwaway string. Compared against when the
 * email doesn't exist so "unknown email" and "wrong password" take the same time.
 */
const DUMMY_HASH = "$2b$10$SY.uJvTeUgzsC/8bpzsGSO4afXs/npxONzWCEMJ8CRhBxoJSfm2Py";

/**
 * Short fingerprint of the stored password hash, carried in the JWT. Changing or resetting the
 * password changes it, which invalidates every session issued before (see the jwt callback).
 */
export function passwordFingerprint(passwordHash: string | null | undefined) {
  return createHash("sha256").update(`pwv:${passwordHash ?? ""}`).digest("base64url").slice(0, 22);
}

/** Current fingerprint of an account (null = user gone). Deduplicated per request. */
const currentFingerprint = cache(async (userId: string) => {
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { passwordHash: true } });
  return u ? passwordFingerprint(u.passwordHash) : null;
});

const loginKeys = (ip: string, email: string) =>
  [
    [RATE_LIMITS.loginIpEmail, `${ip}|${email}`],
    [RATE_LIMITS.loginEmail, email],
    [RATE_LIMITS.loginIp, ip],
  ] as const;

/** Only failures count, so a busy office behind one IP can keep signing in. */
async function isLoginBlocked(ip: string, email: string) {
  const res = await Promise.all(loginKeys(ip, email).map(([rule, id]) => peekRateLimit(rule, id)));
  return res.some((r) => !r.ok);
}

async function recordLoginFailure(ip: string, email: string) {
  await Promise.all(loginKeys(ip, email).map(([rule, id]) => rateLimit(rule, id)));
}

export const { handlers, signIn, signOut, auth } = NextAuth({
  ...authConfig,
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials, request) {
        const email = typeof credentials?.email === "string" ? credentials.email.trim().toLowerCase() : "";
        const password = typeof credentials?.password === "string" ? credentials.password : "";
        if (!email || !password || email.length > 254 || password.length > 200) return null;

        const ip = clientIpFrom(request?.headers);
        if (await isLoginBlocked(ip, email)) throw new RateLimitedSignin();

        const user = await prisma.user.findFirst({
          where: { email: { equals: email, mode: "insensitive" } },
          select: {
            id: true,
            email: true,
            name: true,
            passwordHash: true,
            memberships: { orderBy: { createdAt: "asc" }, take: 1, select: { tenant: { select: { slug: true } } } },
          },
        });

        // Always run bcrypt, even for unknown emails (no timing-based account enumeration).
        const passwordsMatch = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
        if (!user || !user.passwordHash || !passwordsMatch) {
          await recordLoginFailure(ip, email);
          return null;
        }

        await resetRateLimit(RATE_LIMITS.loginIpEmail, `${ip}|${email}`);
        return {
          id: user.id,
          email: user.email,
          name: user.name,
          // Attach tenantSlug to the JWT so it's globally available
          tenantSlug: user.memberships[0]?.tenant?.slug || null,
          pwv: passwordFingerprint(user.passwordHash),
        };
      },
    }),
  ],
  callbacks: {
    ...authConfig.callbacks,
    // Node-only version of the jwt callback (the edge proxy keeps the DB-free one in auth.config).
    async jwt(params) {
      const previousSlug = params.token.tenantSlug;
      const token = await authConfig.callbacks.jwt(params);
      if (params.user) {
        token.pwv = params.user.pwv;
        return token;
      }

      // Revocation: a session dies when the account is deleted or its password changes.
      const userId = typeof token.id === "string" ? token.id : null;
      if (!userId || typeof token.pwv !== "string") return null;
      const current = await currentFingerprint(userId);
      if (!current || current !== token.pwv) return null;

      // `update({ tenantSlug })` comes from the client: only accept a workspace the user belongs to.
      if (params.trigger === "update" && token.tenantSlug !== previousSlug) {
        const slug = typeof token.tenantSlug === "string" ? token.tenantSlug : "";
        const member = slug
          ? await prisma.membership.findFirst({ where: { userId, tenant: { slug } }, select: { id: true } })
          : null;
        if (!member) token.tenantSlug = previousSlug;
      }
      return token;
    },
  },
});
