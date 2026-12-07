import "server-only";
import { prisma } from "@/lib/prisma";
import type { TenantContext } from "@/lib/tenant";
import type { DocumentOwner } from "@/features/leads/documents";
import { isGDriveConfigured, isGDriveInstalled } from "./config";

/** True when Drive files should be shown here (module installed and configured). */
export const driveEnabled = (ctx: TenantContext) => isGDriveConfigured() && isGDriveInstalled(ctx.tenant);

/** What a record's Documentos tab needs for Google Drive, or undefined when the module is off. */
export async function driveStateFor(ctx: TenantContext, owner: DocumentOwner, returnPath: string) {
  if (!driveEnabled(ctx)) return undefined;
  const [conn, folder] = await Promise.all([
    prisma.googleDriveConnection.findUnique({ where: { tenantId_userId: { tenantId: ctx.tenant.id, userId: ctx.userId } }, select: { id: true } }),
    prisma.driveFolder.findFirst({ where: { tenantId: ctx.tenant.id, ...(owner.type === "LEAD" ? { leadId: owner.id } : { companyId: owner.id }) }, select: { url: true } }),
  ]);
  return {
    connected: !!conn,
    folderUrl: folder?.url ?? null,
    connectHref: `/api/google/drive/connect?tenant=${encodeURIComponent(ctx.tenant.slug)}&return=${encodeURIComponent(returnPath)}`,
  };
}
