import { NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { syncAccount } from "@/features/mailbox/server/sync";

// Daily safety net (vercel.json cron): syncs every connected mailbox, oldest first, within the time
// budget. Day to day, mailboxes sync when their member opens NotiCRM or pulses "Sincronizar ahora".
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const BUDGET_MS = 240_000;

function authorized(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const given = req.headers.get("authorization") ?? "";
  if (!secret) return false;
  const want = Buffer.from(`Bearer ${secret}`);
  const got = Buffer.from(given);
  return want.length === got.length && timingSafeEqual(want, got);
}

export async function GET(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const start = Date.now();
  const accounts = await prisma.emailAccount.findMany({ orderBy: { lastSyncAt: { sort: "asc", nulls: "first" } }, select: { id: true } });
  let synced = 0;
  let failed = 0;
  for (const a of accounts) {
    if (Date.now() - start > BUDGET_MS) break;
    const r = await syncAccount(a.id);
    if ("error" in r) failed++;
    else synced++;
  }
  return NextResponse.json({ accounts: accounts.length, synced, failed });
}
