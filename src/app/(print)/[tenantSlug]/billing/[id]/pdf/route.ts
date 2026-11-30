import { NextResponse, type NextRequest } from "next/server";
import { AccessError, requireActionContext } from "@/lib/tenant";
import { isBillingInstalled } from "@/features/invoicing/server";
import { buildPrintData, loadPrintableDoc, pdfFilename } from "@/features/invoicing/print-data";
import { renderDocumentPdf } from "@/features/invoicing/pdf/render";

// GET /{tenant}/billing/{id}/pdf → server-generated PDF of an invoice or quote (?inline=1 to view).

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function GET(req: NextRequest, ctx: { params: Promise<{ tenantSlug: string; id: string }> }) {
  const { tenantSlug, id } = await ctx.params;
  let tenantId: string;
  try {
    const c = await requireActionContext(tenantSlug);
    if (!isBillingInstalled(c.tenant)) return NextResponse.json({ error: "El módulo de Facturación no está instalado" }, { status: 404 });
    tenantId = c.tenant.id;
  } catch (err) {
    if (err instanceof AccessError) return NextResponse.json({ error: err.message }, { status: 401 });
    throw err;
  }

  const inv = await loadPrintableDoc(tenantId, id);
  if (!inv) return NextResponse.json({ error: "Documento no encontrado" }, { status: 404 });

  const filename = pdfFilename(inv);
  const pdf = await renderDocumentPdf(await buildPrintData(inv), { title: filename.replace(/\.pdf$/, "") });
  const inline = req.nextUrl.searchParams.get("inline") === "1";
  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Length": String(pdf.length),
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
