"use server";

import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { actionError, ownerScope, permissionsFor, requireActionContext } from "@/lib/tenant";
import { assertEntityInTenant, logActivity, revalidateTenant } from "@/lib/crm";
import { deleteStoredFiles, storeFile } from "@/lib/storage";
import { formatBytes, MAX_DOCUMENT_BYTES, MAX_DOCUMENTS_PER_LEAD, MAX_DOCUMENTS_PER_UPLOAD } from "./documents";

/** Uploads one or more files (FormData "file" entries) to an opportunity's Documentos. */
export async function uploadLeadDocuments(tenantSlug: string, leadId: string, formData: FormData) {
  try {
    const ctx = await requireActionContext(tenantSlug, { section: "leads", operation: "edit" });
    await assertEntityInTenant(ctx.tenant.id, "LEAD", leadId, ownerScope(ctx));

    const files = formData.getAll("file").filter((f): f is File => typeof f === "object" && f !== null && "arrayBuffer" in f);
    if (!files.length) return { error: "No has elegido ningún archivo" };
    if (files.length > MAX_DOCUMENTS_PER_UPLOAD) return { error: `Sube como máximo ${MAX_DOCUMENTS_PER_UPLOAD} archivos a la vez` };
    const tooBig = files.find((f) => f.size > MAX_DOCUMENT_BYTES);
    if (tooBig) return { error: `«${tooBig.name}» pesa más de ${formatBytes(MAX_DOCUMENT_BYTES)}` };
    if (files.some((f) => f.size === 0)) return { error: "Hay un archivo vacío" };
    const existing = await prisma.leadDocument.count({ where: { tenantId: ctx.tenant.id, leadId } });
    if (existing + files.length > MAX_DOCUMENTS_PER_LEAD) return { error: `Una oportunidad admite como máximo ${MAX_DOCUMENTS_PER_LEAD} documentos` };

    for (const f of files) {
      const name = (f.name || "documento").trim().slice(0, 200);
      const stored = await storeFile({
        tenantId: ctx.tenant.id,
        key: `leads/${leadId}/${randomBytes(8).toString("hex")}-${name}`,
        filename: name,
        contentType: (f.type || "application/octet-stream").slice(0, 120),
        body: Buffer.from(await f.arrayBuffer()),
      });
      try {
        await prisma.leadDocument.create({ data: { tenantId: ctx.tenant.id, leadId, fileId: stored.id, name, uploadedById: ctx.userId } });
      } catch (err) {
        await deleteStoredFiles(ctx.tenant.id, [stored.id]);
        throw err;
      }
      await logActivity({ tenantId: ctx.tenant.id, entityType: "LEAD", entityId: leadId, type: "DOCUMENT_ADDED", actorId: ctx.userId, summary: `subió el documento «${name}»` });
    }
    revalidateTenant(tenantSlug);
    return { success: true, count: files.length };
  } catch (err) {
    return actionError(err, "No se pudo subir el documento");
  }
}

/** Deletes a document: whoever uploaded it, or a member who can delete records. */
export async function deleteLeadDocument(tenantSlug: string, documentId: string) {
  try {
    const ctx = await requireActionContext(tenantSlug, { section: "leads", operation: "edit" });
    const doc = await prisma.leadDocument.findFirst({
      where: { id: documentId, tenantId: ctx.tenant.id, lead: ownerScope(ctx) },
      select: { id: true, name: true, fileId: true, leadId: true, uploadedById: true },
    });
    if (!doc) return { error: "Documento no encontrado" };
    if (doc.uploadedById !== ctx.userId && !permissionsFor(ctx.membership).canDelete) return { error: "Solo quien lo subió o alguien con permiso para eliminar puede borrarlo" };

    await deleteStoredFiles(ctx.tenant.id, [doc.fileId]);
    await logActivity({ tenantId: ctx.tenant.id, entityType: "LEAD", entityId: doc.leadId, type: "DOCUMENT_DELETED", actorId: ctx.userId, summary: `eliminó el documento «${doc.name}»` });
    revalidateTenant(tenantSlug);
    return { success: true };
  } catch (err) {
    return actionError(err, "No se pudo eliminar el documento");
  }
}
