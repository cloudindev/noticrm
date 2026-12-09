import { NextResponse, type NextRequest } from "next/server";
import { randomBytes } from "node:crypto";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { signValue } from "@/lib/secret-box";
import { originOf } from "@/features/chatgpt/oauth";
import { isOAuthConfigured, oauthAuthorizationUrl, type OAuthProvider } from "@/features/mailbox/server/oauth";

// Starts "Conectar Gmail / Microsoft 365": /api/email/oauth/{gmail|microsoft}/connect?tenant=slug
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, ctx: { params: Promise<{ provider: string }> }) {
  const origin = originOf(req);
  const { provider } = await ctx.params;
  if (provider !== "gmail" && provider !== "microsoft") return NextResponse.redirect(`${origin}/app`);
  const session = await auth();
  if (!session?.user?.id) return NextResponse.redirect(`${origin}/login`);
  const slug = req.nextUrl.searchParams.get("tenant") ?? "";
  const membership = await prisma.membership.findFirst({ where: { userId: session.user.id, tenant: { slug } }, select: { id: true } });
  if (!membership) return NextResponse.redirect(`${origin}/app`);
  const back = `/${slug}/settings/emails`;
  if (!isOAuthConfigured(provider as OAuthProvider)) return NextResponse.redirect(`${origin}${back}?mailbox=unavailable`);

  const nonce = randomBytes(16).toString("base64url");
  const state = signValue({ u: session.user.id, t: slug, p: provider, n: nonce, e: Date.now() + 10 * 60_000 }, "mailbox-state");
  const res = NextResponse.redirect(oauthAuthorizationUrl(provider as OAuthProvider, origin, state));
  res.cookies.set("mailbox_oauth", nonce, { httpOnly: true, secure: origin.startsWith("https"), sameSite: "lax", path: "/api/email/oauth", maxAge: 600 });
  return res;
}
