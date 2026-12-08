"use server";

import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { actionError, ownerScope, permissionsFor, requireActionContext } from "@/lib/tenant";
import { assertEntityInTenant, logActivity, revalidateTenant } from "@/lib/crm";
import { deleteStoredFiles, storeFile } from "@/lib/storage";
import { checkStorageWarning, storageLimitError } from "@/features/storage/server";
import { formatBytes, MAX_DOCUMENT_BYTES, MAX_DOCUMENTS_PER_RECORD, MAX_DOCUMENTS_PER_UPLOAD, type DocumentOwner } from "./documents";

const SECTION = { LEAD: "leads", COMPANY: "companies" } as const;
const isOwner = (o: DocumentOwner) => (o?.type === "LEAD" || o?.type === "COMPANY") && typeof o.id === "string" && o.id.length > 0;

/** Uploads one or more files (FormData "file" entries) to an opportunity's or a company's Documentos. */
export async function uploadDocuments(tenantSlug: string, owner: DocumentOwner, formData: FormData) {
  try {
    if (!isOwner(owner)) return { error: "Registro no válido" };
    const ctx = await requireActionContext(tenantSlug, { section: SECTION[owner.type], operation: "edit" });
    await assertEntityInTenant(ctx.tenant.id, owner.type, owner.id, ownerScope(ctx));
    const link = owner.type === "LEAD" ? { leadId: owner.id } : { companyId: owner.id };

    const files = formData.getAll("file").filter((f): f is File => typeof f === "object" && f !== null && "arrayBuffer" in f);
    if (!files.length) return { error: "No has elegido ningún archivo" };
    if (files.length > MAX_DOCUMENTS_PER_UPLOAD) return { error: `Sube como máximo ${MAX_DOCUMENTS_PER_UPLOAD} archivos a la vez` };
    const tooBig = files.find((f) => f.size > MAX_DOCUMENT_BYTES);
    if (tooBig) return { error: `«${tooBig.name}» pesa más de ${formatBytes(MAX_DOCUMENT_BYTES)}` };
    if (files.some((f) => f.size === 0)) return { error: "Hay un archivo vacío" };
    const existing = await prisma.leadDocument.count({ where: { tenantId: ctx.tenant.id, ...link } });
    if (existing + files.length > MAX_DOCUMENTS_PER_RECORD) return { error: `Se admiten como máximo ${MAX_DOCUMENTS_PER_RECORD} documentos por registro` };
    const noRoom = await storageLimitError(ctx.tenant, files.reduce((n, f) => n + f.size, 0));
    if (noRoom) return { error: noRoom };

    for (const f of files) {
      const name = (f.name || "documento").trim().slice(0, 200);
      const stored = await storeFile({
        tenantId: ctx.tenant.id,
        key: `${owner.type === "LEAD" ? "leads" : "companies"}/${owner.id}/${randomBytes(8).toString("hex")}-${name}`,
        filename: name,
        contentType: (f.type || "application/octet-stream").slice(0, 120),
        body: Buffer.from(await f.arrayBuffer()),
      });
      try {
        await prisma.leadDocument.create({ data: { tenantId: ctx.tenant.id, ...link, fileId: stored.id, name, uploadedById: ctx.userId } });
      } catch (err) {
        await deleteStoredFiles(ctx.tenant.id, [stored.id]);
        throw err;
      }
      await logActivity({ tenantId: ctx.tenant.id, entityType: owner.type, entityId: owner.id, type: "DOCUMENT_ADDED", actorId: ctx.userId, summary: `subió el documento «${name}»` });
    }
    await checkStorageWarning(ctx.tenant.id);
    revalidateTenant(tenantSlug);
    return { success: true, count: files.length };
  } catch (err) {
    return actionError(err, "No se pudo subir el documento");
  }
}

/** Kept for the opportunity tab. */
export async function uploadLeadDocuments(tenantSlug: string, leadId: string, formData: FormData) {
  return uploadDocuments(tenantSlug, { type: "LEAD", id: leadId }, formData);
}

/** Deletes a document: whoever uploaded it, or a member who can delete records. */
export async function deleteLeadDocument(tenantSlug: string, documentId: string) {
  try {
    const ctx = await requireActionContext(tenantSlug, { write: true });
    const scope = ownerScope(ctx);
    const doc = await prisma.leadDocument.findFirst({
      // Visible through its opportunity or its company (owner-restricted members: only their own).
      where: {
        id: documentId,
        tenantId: ctx.tenant.id,
        OR: [
          { leadId: { not: null }, ...(scope.ownerId ? { lead: { is: scope } } : {}) },
          { companyId: { not: null }, ...(scope.ownerId ? { company: { is: scope } } : {}) },
        ],
      },
      select: { id: true, name: true, fileId: true, leadId: true, companyId: true, uploadedById: true },
    });
    if (!doc) return { error: "Documento no encontrado" };
    const owner: DocumentOwner = doc.leadId ? { type: "LEAD", id: doc.leadId } : { type: "COMPANY", id: doc.companyId! };
    await requireActionContext(tenantSlug, { section: SECTION[owner.type], operation: "edit" });
    if (doc.uploadedById !== ctx.userId && !permissionsFor(ctx.membership).canDelete) return { error: "Solo quien lo subió o alguien con permiso para eliminar puede borrarlo" };

    await deleteStoredFiles(ctx.tenant.id, [doc.fileId]);
    await checkStorageWarning(ctx.tenant.id);
    await logActivity({ tenantId: ctx.tenant.id, entityType: owner.type, entityId: owner.id, type: "DOCUMENT_DELETED", actorId: ctx.userId, summary: `eliminó el documento «${doc.name}»` });
    revalidateTenant(tenantSlug);
    return { success: true };
  } catch (err) {
    return actionError(err, "No se pudo eliminar el documento");
  }
}
