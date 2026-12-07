"use server";

import { prisma } from "@/lib/prisma";
import { actionError, ownerScope, permissionsFor, requireActionContext, type TenantContext } from "@/lib/tenant";
import { assertEntityInTenant, logActivity, revalidateTenant } from "@/lib/crm";
import { formatBytes, MAX_DOCUMENT_BYTES, MAX_DOCUMENTS_PER_UPLOAD, type DocumentOwner } from "@/features/leads/documents";
import { GDRIVE_MODULE, isGDriveConfigured, isGDriveInstalled } from "./config";
import { GoogleDriveError, accessTokenFor, createFolder, getFile, revokeConnection, uploadFile, type DriveFileMeta } from "./google";

const SECTION = { LEAD: "leads", COMPANY: "companies" } as const;
const isOwner = (o: DocumentOwner) => (o?.type === "LEAD" || o?.type === "COMPANY") && typeof o.id === "string" && o.id.length > 0;
const link = (o: DocumentOwner) => (o.type === "LEAD" ? { leadId: o.id } : { companyId: o.id });
const FOLDER_MIME = "application/vnd.google-apps.folder";

const fail = (err: unknown, fallback: string) => (err instanceof GoogleDriveError ? { error: err.message } : actionError(err, fallback));

async function driveContext(tenantSlug: string, opts: Parameters<typeof requireActionContext>[1] = {}) {
  const ctx = await requireActionContext(tenantSlug, opts);
  if (!isGDriveConfigured()) throw new GoogleDriveError("Google Drive no está configurado en este servidor.");
  if (!isGDriveInstalled(ctx.tenant)) throw new GoogleDriveError("El módulo Google Drive no está instalado.");
  return ctx;
}

async function tokenOf(ctx: TenantContext) {
  const token = await accessTokenFor(ctx.tenant.id, ctx.userId);
  if (!token) throw new GoogleDriveError("Conecta tu cuenta de Google Drive primero.");
  return token;
}

/** Record context for Drive writes: edit permission on its section and visibility of the record. */
async function recordContext(tenantSlug: string, owner: DocumentOwner) {
  if (!isOwner(owner)) throw new GoogleDriveError("Registro no válido");
  const ctx = await driveContext(tenantSlug, { section: SECTION[owner.type], operation: "edit" });
  await assertEntityInTenant(ctx.tenant.id, owner.type, owner.id, ownerScope(ctx));
  const name =
    owner.type === "LEAD"
      ? (await prisma.lead.findUnique({ where: { id: owner.id }, select: { name: true } }))?.name
      : (await prisma.company.findUnique({ where: { id: owner.id }, select: { name: true } }))?.name;
  return { ctx, name: name ?? "Registro" };
}

const toRow = (m: DriveFileMeta) => ({
  driveFileId: m.id,
  name: m.name.slice(0, 300),
  mimeType: m.mimeType.slice(0, 200),
  url: m.webViewLink,
  iconUrl: m.iconLink ?? null,
  size: m.size ? Math.min(Number(m.size), 2_147_483_647) : null,
});

export async function setGDriveModule(tenantSlug: string, installed: boolean) {
  try {
    const ctx = await requireActionContext(tenantSlug, { adminOnly: true });
    if (installed && !isGDriveConfigured()) return { error: "Google Drive no está configurado en este servidor." };
    const current = ctx.tenant.modules ?? [];
    const modules = installed ? [...new Set([...current, GDRIVE_MODULE])] : current.filter((m) => m !== GDRIVE_MODULE);
    await prisma.tenant.update({ where: { id: ctx.tenant.id }, data: { modules } });
    // Uninstalling disconnects every member's Google account here (links and folders are kept).
    if (!installed) {
      const conns = await prisma.googleDriveConnection.findMany({ where: { tenantId: ctx.tenant.id }, select: { userId: true } });
      for (const c of conns) await revokeConnection(ctx.tenant.id, c.userId);
    }
    revalidateTenant(tenantSlug);
    return { success: true as const, installed };
  } catch (err) {
    return fail(err, installed ? "No se pudo instalar el módulo" : "No se pudo desinstalar el módulo");
  }
}

export async function disconnectGDrive(tenantSlug: string) {
  try {
    const ctx = await requireActionContext(tenantSlug, { write: true, personal: true });
    await revokeConnection(ctx.tenant.id, ctx.userId);
    revalidateTenant(tenantSlug);
    return { success: true as const };
  } catch (err) {
    return fail(err, "No se pudo desconectar Google Drive");
  }
}

/** What the browser needs to open the Google Picker for the current member. */
export async function getDrivePickerConfig(tenantSlug: string) {
  try {
    const ctx = await driveContext(tenantSlug);
    return { success: true as const, token: await tokenOf(ctx), apiKey: process.env.GOOGLE_API_KEY!, appId: process.env.GOOGLE_APP_ID! };
  } catch (err) {
    return fail(err, "No se pudo abrir Google Drive");
  }
}

/** Links files picked in the Google Picker to a company or opportunity (metadata read with the member's token). */
export async function attachDriveFiles(tenantSlug: string, owner: DocumentOwner, fileIds: string[]) {
  try {
    const { ctx } = await recordContext(tenantSlug, owner);
    const ids = [...new Set((Array.isArray(fileIds) ? fileIds : []).filter((x) => typeof x === "string" && /^[\w-]{10,200}$/.test(x)))].slice(0, 50);
    if (!ids.length) return { error: "No has elegido ningún archivo" };
    const token = await tokenOf(ctx);
    const existing = new Set((await prisma.driveFile.findMany({ where: { tenantId: ctx.tenant.id, ...link(owner), driveFileId: { in: ids } }, select: { driveFileId: true } })).map((r) => r.driveFileId));
    let added = 0;
    for (const id of ids) {
      if (existing.has(id)) continue;
      const meta = await getFile(token, id);
      if (meta.trashed) continue;
      await prisma.driveFile.create({ data: { tenantId: ctx.tenant.id, ...link(owner), ...toRow(meta), addedById: ctx.userId } });
      await logActivity({ tenantId: ctx.tenant.id, entityType: owner.type, entityId: owner.id, type: "DOCUMENT_ADDED", actorId: ctx.userId, summary: `vinculó de Google Drive «${meta.name}»` });
      added++;
    }
    revalidateTenant(tenantSlug);
    return { success: true as const, count: added };
  } catch (err) {
    return fail(err, "No se pudieron vincular los archivos");
  }
}

/** Removes a Drive file from NotiCRM (the file stays in Drive): whoever added it, or a member who can delete. */
export async function unlinkDriveFile(tenantSlug: string, id: string) {
  try {
    const ctx = await requireActionContext(tenantSlug, { write: true });
    const scope = ownerScope(ctx);
    const row = await prisma.driveFile.findFirst({
      where: {
        id,
        tenantId: ctx.tenant.id,
        OR: [
          { leadId: { not: null }, ...(scope.ownerId ? { lead: { is: scope } } : {}) },
          { companyId: { not: null }, ...(scope.ownerId ? { company: { is: scope } } : {}) },
        ],
      },
    });
    if (!row) return { error: "Archivo no encontrado" };
    const owner: DocumentOwner = row.leadId ? { type: "LEAD", id: row.leadId } : { type: "COMPANY", id: row.companyId! };
    await requireActionContext(tenantSlug, { section: SECTION[owner.type], operation: "edit" });
    if (row.addedById !== ctx.userId && !permissionsFor(ctx.membership).canDelete) return { error: "Solo quien lo añadió o alguien con permiso para eliminar puede quitarlo" };
    await prisma.driveFile.delete({ where: { id: row.id } });
    await logActivity({ tenantId: ctx.tenant.id, entityType: owner.type, entityId: owner.id, type: "DOCUMENT_DELETED", actorId: ctx.userId, summary: `quitó el archivo de Google Drive «${row.name}»` });
    revalidateTenant(tenantSlug);
    return { success: true as const };
  } catch (err) {
    return fail(err, "No se pudo quitar el archivo");
  }
}

async function ensureFolder(ctx: TenantContext, owner: DocumentOwner, name: string, token: string) {
  const existing = await prisma.driveFolder.findFirst({ where: { tenantId: ctx.tenant.id, ...link(owner) } });
  if (existing) return existing;
  const folder = await createFolder(token, `${name} · NotiCRM`.slice(0, 250));
  if (folder.mimeType !== FOLDER_MIME) throw new GoogleDriveError("Google Drive no creó la carpeta.");
  const row = await prisma.driveFolder.create({
    data: { tenantId: ctx.tenant.id, ...link(owner), driveId: folder.id, url: folder.webViewLink, name: folder.name, createdById: ctx.userId },
  });
  await logActivity({ tenantId: ctx.tenant.id, entityType: owner.type, entityId: owner.id, type: "DOCUMENT_ADDED", actorId: ctx.userId, summary: `creó la carpeta de Google Drive «${folder.name}»` });
  return row;
}

/** Creates (once) the record's folder in the member's Drive and returns its link. */
export async function createDriveFolder(tenantSlug: string, owner: DocumentOwner) {
  try {
    const { ctx, name } = await recordContext(tenantSlug, owner);
    const folder = await ensureFolder(ctx, owner, name, await tokenOf(ctx));
    revalidateTenant(tenantSlug);
    return { success: true as const, url: folder.url };
  } catch (err) {
    return fail(err, "No se pudo crear la carpeta");
  }
}

/** Uploads files to the record's Drive folder (created if needed) and links them. */
export async function uploadToDrive(tenantSlug: string, owner: DocumentOwner, formData: FormData) {
  try {
    const { ctx, name } = await recordContext(tenantSlug, owner);
    const files = formData.getAll("file").filter((f): f is File => typeof f === "object" && f !== null && "arrayBuffer" in f);
    if (!files.length) return { error: "No has elegido ningún archivo" };
    if (files.length > MAX_DOCUMENTS_PER_UPLOAD) return { error: `Sube como máximo ${MAX_DOCUMENTS_PER_UPLOAD} archivos a la vez` };
    const tooBig = files.find((f) => f.size > MAX_DOCUMENT_BYTES);
    if (tooBig) return { error: `«${tooBig.name}» pesa más de ${formatBytes(MAX_DOCUMENT_BYTES)}` };
    if (files.some((f) => f.size === 0)) return { error: "Hay un archivo vacío" };
    const token = await tokenOf(ctx);
    const folder = await ensureFolder(ctx, owner, name, token);
    for (const f of files) {
      const meta = await uploadFile(token, {
        name: (f.name || "documento").slice(0, 250),
        mimeType: f.type || "application/octet-stream",
        body: Buffer.from(await f.arrayBuffer()),
        folderId: folder.driveId,
      });
      await prisma.driveFile.create({ data: { tenantId: ctx.tenant.id, ...link(owner), ...toRow(meta), addedById: ctx.userId } });
      await logActivity({ tenantId: ctx.tenant.id, entityType: owner.type, entityId: owner.id, type: "DOCUMENT_ADDED", actorId: ctx.userId, summary: `subió a Google Drive «${meta.name}»` });
    }
    revalidateTenant(tenantSlug);
    return { success: true as const, count: files.length };
  } catch (err) {
    return fail(err, "No se pudo subir a Google Drive");
  }
}
