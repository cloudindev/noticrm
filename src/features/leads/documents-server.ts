import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { LeadDocumentDTO } from "./documents";

/**
 * Documents matching `where` (an opportunity's, or a company's own plus its opportunities'), newest
 * first. With `drive`, linked Google Drive files are included (same `where`: leadId/companyId/lead).
 */
export async function getLeadDocuments(tenantId: string, where: Prisma.LeadDocumentWhereInput, opts: { drive?: boolean } = {}): Promise<LeadDocumentDTO[]> {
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
      companyId: true,
      lead: { select: { name: true } },
      file: { select: { id: true, size: true, contentType: true } },
    },
  });
  const uploaderIds = [...new Set(rows.map((r) => r.uploadedById).filter((x): x is string => Boolean(x)))];
  const users = uploaderIds.length ? await prisma.user.findMany({ where: { id: { in: uploaderIds } }, select: { id: true, name: true, email: true } }) : [];
  const nameOf = new Map(users.map((u) => [u.id, u.name || u.email]));
  const files: LeadDocumentDTO[] = rows.map((r) => ({
    id: r.id,
    fileId: r.file.id,
    name: r.name,
    size: r.file.size,
    contentType: r.file.contentType,
    createdAt: r.createdAt.toISOString(),
    uploadedBy: r.uploadedById ? (nameOf.get(r.uploadedById) ?? null) : null,
    uploadedById: r.uploadedById,
    leadId: r.leadId,
    leadName: r.lead?.name ?? null,
    companyId: r.companyId,
  }));
  if (!opts.drive) return files;
  const drive = await prisma.driveFile.findMany({
    where: { tenantId, ...(where as Prisma.DriveFileWhereInput) },
    orderBy: { createdAt: "desc" },
    take: 500,
    include: { lead: { select: { name: true } } },
  });
  const adderIds = [...new Set(drive.map((d) => d.addedById).filter((x): x is string => Boolean(x)).filter((x) => !nameOf.has(x)))];
  if (adderIds.length) (await prisma.user.findMany({ where: { id: { in: adderIds } }, select: { id: true, name: true, email: true } })).forEach((u) => nameOf.set(u.id, u.name || u.email));
  const links: LeadDocumentDTO[] = drive.map((d) => ({
    id: d.id,
    fileId: "",
    name: d.name,
    size: d.size ?? 0,
    contentType: d.mimeType,
    createdAt: d.createdAt.toISOString(),
    uploadedBy: d.addedById ? (nameOf.get(d.addedById) ?? null) : null,
    uploadedById: d.addedById,
    leadId: d.leadId,
    leadName: d.lead?.name ?? null,
    companyId: d.companyId,
    source: "drive",
    url: d.url,
    iconUrl: d.iconUrl,
  }));
  return [...files, ...links].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
