import { NextResponse, type NextRequest } from "next/server";
import { randomBytes } from "node:crypto";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { signValue } from "@/lib/secret-box";
import { originOf } from "@/features/chatgpt/oauth";
import { isGDriveConfigured, isGDriveInstalled } from "@/features/gdrive/config";
import { authorizationUrl } from "@/features/gdrive/google";

// Starts "Conectar Google Drive": /api/google/drive/connect?tenant=slug&return=/slug/...
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const origin = originOf(req);
  const session = await auth();
  if (!session?.user?.id) return NextResponse.redirect(`${origin}/login`);
  const slug = req.nextUrl.searchParams.get("tenant") ?? "";
  const membership = await prisma.membership.findFirst({ where: { userId: session.user.id, tenant: { slug } }, include: { tenant: true } });
  if (!membership) return NextResponse.redirect(`${origin}/app`);
  const back = `/${slug}/settings/modules/gdrive`;
  if (!isGDriveConfigured() || !isGDriveInstalled(membership.tenant)) return NextResponse.redirect(`${origin}${back}?gdrive=unavailable`);

  const ret = req.nextUrl.searchParams.get("return") ?? "";
  const nonce = randomBytes(16).toString("base64url");
  const state = signValue(
    { u: session.user.id, t: slug, n: nonce, r: ret.startsWith(`/${slug}/`) && !ret.startsWith("//") ? ret : back, e: Date.now() + 10 * 60_000 },
    "gdrive-state"
  );
  const res = NextResponse.redirect(authorizationUrl(origin, state));
  res.cookies.set("gdrive_oauth", nonce, { httpOnly: true, secure: origin.startsWith("https"), sameSite: "lax", path: "/api/google/drive", maxAge: 600 });
  return res;
}
