import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { renderPlatformInvoicePdf } from "@/features/platform-billing/pdf";
import type { InvoiceLine } from "@/features/platform-billing/invoice";

// PDF of a NotiCRM subscription invoice (NOTI-…), for the admins of the invoiced workspace only.

export const dynamic = "force-dynamic";

const deny = (status: number, message: string) => NextResponse.json({ error: message }, { status });

export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return deny(401, "No autorizado");

  const { id } = await ctx.params;
  const inv = await prisma.platformInvoice.findUnique({ where: { id } });
  // Same 404 for "missing" and "not yours".
  if (!inv) return deny(404, "Factura no encontrada");
  const admin = await prisma.membership.findFirst({ where: { userId, tenantId: inv.tenantId, role: { in: ["OWNER", "ADMIN"] } }, select: { id: true } });
  if (!admin) return deny(404, "Factura no encontrada");

  const pdf = await renderPlatformInvoicePdf({ ...inv, lines: inv.lines as unknown as InvoiceLine[] });
  const inline = req.nextUrl.searchParams.get("inline") === "1";
  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Length": String(pdf.length),
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="Factura-${inv.fullNumber}.pdf"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
