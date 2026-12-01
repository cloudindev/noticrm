import type { NextAuthConfig } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";

// Type-only augmentation (edge-safe): the workspace slug travels User → JWT → session.user.
declare module "next-auth" {
  interface User {
    tenantSlug?: string | null;
    /** Password fingerprint (see passwordFingerprint in auth.ts): rotates when the password changes. */
    pwv?: string;
  }
}

const isProduction = process.env.NODE_ENV === "production";

export const authConfig = {
  // Never fall back to a hard-coded secret in production: a missing AUTH_SECRET must fail closed
  // (Auth.js raises MissingSecret) instead of signing sessions with a key published in the repo.
  secret: process.env.AUTH_SECRET || (isProduction ? undefined : "noticrm-dev-only-insecure-secret"),
  // Rolling 7-day sessions (the cookie is re-issued while the user is active).
  session: { strategy: "jwt", maxAge: 7 * 24 * 60 * 60 },
  trustHost: true,
  // Secure + __Secure- prefixed cookies in production (HTTPS on Vercel). AUTH_INSECURE_COOKIES=true is
  // an escape hatch for self-hosting behind a plain-HTTP proxy only.
  useSecureCookies: isProduction && process.env.AUTH_INSECURE_COOKIES !== "true",
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize() {
        // Validation logic is implemented in auth.ts (where Prisma is available).
        // For Edge middleware compatibility, we just need the credentials structure here.
        return null;
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, trigger, session }) {
      if (user) {
        token.id = user.id;
        token.tenantSlug = user.tenantSlug;
        token.email = user.email;
        token.name = user.name;
      }
      
      // Update tenantSlug if we implement workspace switching in the future
      if (trigger === "update" && session?.tenantSlug) {
        token.tenantSlug = session.tenantSlug;
      }
      
      return token;
    },
    async session({ session, token }) {
      if (token && session.user) {
        session.user.id = token.id as string;
        session.user.name = token.name as string;
        session.user.email = token.email as string;
        session.user.tenantSlug = token.tenantSlug as string;
      }
      return session;
    },
  },
  pages: {
    signIn: "/login",
    signOut: "/signout",
  },
} satisfies NextAuthConfig;
