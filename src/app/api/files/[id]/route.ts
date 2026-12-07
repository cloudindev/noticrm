import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { readFile } from "@/lib/storage";

// Serves files stored by NotiCRM (signed PDFs, evidence reports, opportunity documents) after checking that the
// signed-in user belongs to the file's workspace. Files are never publicly addressable.

export const dynamic = "force-dynamic";

/** Types that may render inline. Anything else (HTML, SVG, XML…) is always downloaded, so a stored file can never run script on this origin. */
const INLINE_TYPES = new Set(["application/pdf", "image/png", "image/jpeg"]);

const deny = (status: number, message: string) => NextResponse.json({ error: message }, { status });

/** RFC 6266 filename with a plain-ASCII fallback. */
const disposition = (kind: "inline" | "attachment", name: string) =>
  `${kind}; filename="${name.replace(/[^\x20-\x7e]|"/g, "_")}"; filename*=UTF-8''${encodeURIComponent(name)}`;

export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return deny(401, "No autorizado");

  const { id } = await ctx.params;
  const file = await prisma.storedFile.findUnique({
    where: { id },
    select: { id: true, tenantId: true, backend: true, key: true, filename: true, contentType: true, size: true, leadDocument: { select: { name: true } } },
  });
  // Same 404 for "missing" and "not yours": never reveal other workspaces' file ids.
  if (!file) return deny(404, "Archivo no encontrado");
  const member = await prisma.membership.findFirst({ where: { userId, tenantId: file.tenantId }, select: { id: true } });
  if (!member) return deny(404, "Archivo no encontrado");

  let body: Buffer;
  try {
    body = await readFile(file);
  } catch (err) {
    console.warn(`[files] could not read ${file.id} (${file.backend}): ${(err as Error)?.message ?? "error"}`);
    return deny(502, "No se pudo leer el archivo");
  }
  const type = INLINE_TYPES.has(file.contentType.toLowerCase()) ? file.contentType : "application/octet-stream";
  const inline = req.nextUrl.searchParams.get("inline") === "1" && type !== "application/octet-stream";
  return new NextResponse(new Uint8Array(body), {
    headers: {
      "Content-Type": type,
      "Content-Length": String(body.length),
      // Opportunity documents download with the name they were uploaded with.
      "Content-Disposition": disposition(inline ? "inline" : "attachment", file.leadDocument?.name ?? file.filename),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
