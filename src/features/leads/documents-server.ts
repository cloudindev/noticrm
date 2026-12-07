import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { LeadDocumentDTO } from "./documents";

/** Documents of one opportunity, or of several (a company's), newest first. */
export async function getLeadDocuments(tenantId: string, where: Prisma.LeadDocumentWhereInput): Promise<LeadDocumentDTO[]> {
  const rows = await prisma.leadDocument.findMany({
    where: { tenantId, ...where },
    orderBy: { createdAt: "desc" },
    take: 500,
    select: {
      id: true,
      name: true,
      createdAt: true,
      uploadedById: true,
      leadId: true,
      lead: { select: { name: true } },
      file: { select: { id: true, size: true, contentType: true } },
    },
  });
  const uploaderIds = [...new Set(rows.map((r) => r.uploadedById).filter((x): x is string => Boolean(x)))];
  const users = uploaderIds.length ? await prisma.user.findMany({ where: { id: { in: uploaderIds } }, select: { id: true, name: true, email: true } }) : [];
  const nameOf = new Map(users.map((u) => [u.id, u.name || u.email]));
  return rows.map((r) => ({
    id: r.id,
    fileId: r.file.id,
    name: r.name,
    size: r.file.size,
    contentType: r.file.contentType,
    createdAt: r.createdAt.toISOString(),
    uploadedBy: r.uploadedById ? (nameOf.get(r.uploadedById) ?? null) : null,
    uploadedById: r.uploadedById,
    leadId: r.leadId,
    leadName: r.lead.name,
  }));
}
