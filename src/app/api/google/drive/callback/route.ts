import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { verifyValue } from "@/lib/secret-box";
import { originOf } from "@/features/chatgpt/oauth";
import { isGDriveInstalled } from "@/features/gdrive/config";
import { GoogleDriveError, connectWithCode } from "@/features/gdrive/google";

// Google redirects here after the consent screen. The state is signed and bound to a one-time cookie.
export const dynamic = "force-dynamic";

type State = { u: string; t: string; n: string; r: string; e: number };

export async function GET(req: NextRequest) {
  const origin = originOf(req);
  const p = req.nextUrl.searchParams;
  const state = verifyValue<State>(p.get("state") ?? "", "gdrive-state");
  const nonce = req.cookies.get("gdrive_oauth")?.value;
  const done = (path: string, result: string) => {
    const res = NextResponse.redirect(`${origin}${path}${path.includes("?") ? "&" : "?"}gdrive=${result}`);
    res.cookies.delete({ name: "gdrive_oauth", path: "/api/google/drive" });
    return res;
  };
  if (!state || state.e < Date.now() || !nonce || nonce !== state.n) return done("/app", "error");
  const session = await auth();
  if (session?.user?.id !== state.u) return done(state.r, "error");
  if (p.get("error")) return done(state.r, p.get("error") === "access_denied" ? "denied" : "error");

  const membership = await prisma.membership.findFirst({ where: { userId: state.u, tenant: { slug: state.t } }, include: { tenant: true } });
  if (!membership || !isGDriveInstalled(membership.tenant)) return done(state.r, "unavailable");
  try {
    await connectWithCode({ code: p.get("code") ?? "", origin, tenantId: membership.tenantId, userId: state.u });
  } catch (err) {
    console.warn(`[gdrive] connect failed: ${(err as Error)?.message ?? err}`);
    return done(state.r, err instanceof GoogleDriveError && /permiso de Drive/.test(err.message) ? "scope" : "error");
  }
  return done(state.r, "connected");
}
