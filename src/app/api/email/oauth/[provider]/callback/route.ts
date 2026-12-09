import { after, NextResponse, type NextRequest } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { verifyValue } from "@/lib/secret-box";
import { originOf } from "@/features/chatgpt/oauth";
import { MailboxError } from "@/features/mailbox/server/host-guard";
import { connectOAuthMailbox, type OAuthProvider } from "@/features/mailbox/server/oauth";
import { syncAccount } from "@/features/mailbox/server/sync";

// Google / Microsoft redirect here after consent. The state is signed and bound to a one-time cookie.
export const dynamic = "force-dynamic";
export const maxDuration = 60;

type State = { u: string; t: string; p: OAuthProvider; n: string; e: number };

export async function GET(req: NextRequest, ctx: { params: Promise<{ provider: string }> }) {
  const origin = originOf(req);
  const { provider } = await ctx.params;
  const p = req.nextUrl.searchParams;
  const state = verifyValue<State>(p.get("state") ?? "", "mailbox-state");
  const nonce = req.cookies.get("mailbox_oauth")?.value;
  const done = (slug: string | null, result: string) => {
    const res = NextResponse.redirect(`${origin}${slug ? `/${slug}/settings/emails` : "/app"}?mailbox=${result}`);
    res.cookies.delete({ name: "mailbox_oauth", path: "/api/email/oauth" });
    return res;
  };
  if (!state || state.e < Date.now() || !nonce || nonce !== state.n || state.p !== provider) return done(null, "error");
  const session = await auth();
  if (session?.user?.id !== state.u) return done(state.t, "error");
  if (p.get("error")) return done(state.t, p.get("error") === "access_denied" ? "denied" : "error");

  const membership = await prisma.membership.findFirst({ where: { userId: state.u, tenant: { slug: state.t } }, select: { tenantId: true } });
  if (!membership) return done(null, "error");
  try {
    const account = await connectOAuthMailbox({ provider: state.p, code: p.get("code") ?? "", origin, tenantId: membership.tenantId, userId: state.u });
    after(() => syncAccount(account.id));
  } catch (err) {
    console.warn(`[mailbox] ${provider} connect failed: ${(err as Error)?.message ?? err}`);
    return done(state.t, err instanceof MailboxError && /permisos/.test(err.message) ? "scope" : "error");
  }
  return done(state.t, "connected");
}
