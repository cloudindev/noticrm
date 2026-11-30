"use server";

import bcrypt from "bcryptjs";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { prisma } from "@/lib/prisma";
import { getPublicS3Url, getS3Client } from "@/lib/s3";
import { revalidateTenant, EMAIL_RE } from "@/lib/crm";
import { AccessError, actionError, requireActionContext } from "@/lib/tenant";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const IMAGE_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/gif": "gif",
  "image/webp": "webp",
};

class UserError extends Error {}

/** Validates an uploaded image and stores it in S3, returning its public URL. */
async function uploadImage(formData: FormData, keyPrefix: string) {
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) throw new UserError("No se ha recibido ninguna imagen.");
  const ext = IMAGE_TYPES[file.type];
  if (!ext) throw new UserError("Formato no admitido. Usa PNG, JPG, GIF o WebP.");
  if (file.size > MAX_IMAGE_BYTES) throw new UserError("La imagen no puede superar los 5 MB.");
  if (!process.env.S3_ACCESS_KEY || !process.env.S3_SECRET_KEY) {
    throw new UserError("El almacenamiento de archivos no está configurado. No se pueden subir imágenes.");
  }

  const key = `${keyPrefix}-${Date.now()}.${ext}`;
  try {
    await getS3Client().send(
      new PutObjectCommand({
        Bucket: process.env.S3_BUCKET_NAME || "principal-bucket-e10q",
        Key: key,
        Body: Buffer.from(await file.arrayBuffer()),
        ContentType: file.type,
      })
    );
  } catch (err) {
    console.error("S3 upload failed", err);
    throw new UserError("No se pudo subir la imagen al almacenamiento. Inténtalo de nuevo más tarde.");
  }
  return getPublicS3Url(key);
}

function fail(err: unknown, fallback: string) {
  if (err instanceof UserError) return { error: err.message };
  return actionError(err, fallback);
}

// ------------------------------------------------------------------ Profile (per user)

export async function updateProfileAvatar(tenantSlug: string, formData: FormData) {
  try {
    const ctx = await requireActionContext(tenantSlug);
    const url = await uploadImage(formData, `users/${ctx.userId}/avatar`);
    await prisma.user.update({ where: { id: ctx.userId }, data: { image: url } });
    revalidateTenant(tenantSlug);
    return { success: true as const, url };
  } catch (err) {
    return fail(err, "No se pudo actualizar la foto de perfil.");
  }
}

export async function removeProfileAvatar(tenantSlug: string) {
  try {
    const ctx = await requireActionContext(tenantSlug);
    await prisma.user.update({ where: { id: ctx.userId }, data: { image: null } });
    revalidateTenant(tenantSlug);
    return { success: true as const };
  } catch (err) {
    return fail(err, "No se pudo eliminar la foto de perfil.");
  }
}

export async function updateProfileDetails(tenantSlug: string, input: { name: string; email: string }) {
  try {
    const ctx = await requireActionContext(tenantSlug);
    const name = String(input.name ?? "").trim();
    const email = String(input.email ?? "").trim().toLowerCase();
    if (name.length < 2) return { error: "El nombre debe tener al menos 2 caracteres." };
    if (!EMAIL_RE.test(email)) return { error: "Introduce un email válido." };

    const current = await prisma.user.findUnique({ where: { id: ctx.userId }, select: { email: true } });
    if (email !== current?.email) {
      const taken = await prisma.user.findUnique({ where: { email }, select: { id: true } });
      if (taken && taken.id !== ctx.userId) return { error: "Ese email ya lo usa otra cuenta." };
    }

    await prisma.user.update({ where: { id: ctx.userId }, data: { name, email } });
    revalidateTenant(tenantSlug);
    return { success: true as const, emailChanged: email !== current?.email };
  } catch (err) {
    return fail(err, "No se pudo actualizar el perfil.");
  }
}

export async function changePassword(tenantSlug: string, input: { currentPassword: string; newPassword: string }) {
  try {
    const ctx = await requireActionContext(tenantSlug);
    const next = String(input.newPassword ?? "");
    if (next.length < 8) return { error: "La nueva contraseña debe tener al menos 8 caracteres." };
    if (next.length > 72) return { error: "La contraseña no puede superar los 72 caracteres." };

    const user = await prisma.user.findUnique({ where: { id: ctx.userId }, select: { passwordHash: true } });
    if (!user) return { error: "Usuario no encontrado." };
    if (user.passwordHash) {
      const ok = await bcrypt.compare(String(input.currentPassword ?? ""), user.passwordHash);
      if (!ok) return { error: "La contraseña actual no es correcta." };
      if (await bcrypt.compare(next, user.passwordHash)) return { error: "La nueva contraseña debe ser distinta de la actual." };
    }

    await prisma.user.update({ where: { id: ctx.userId }, data: { passwordHash: await bcrypt.hash(next, 12) } });
    return { success: true as const };
  } catch (err) {
    return fail(err, "No se pudo cambiar la contraseña.");
  }
}

// ------------------------------------------------------------------ Workspace (admins)

export async function updateWorkspaceLogo(tenantSlug: string, formData: FormData) {
  try {
    const ctx = await requireActionContext(tenantSlug, { adminOnly: true });
    const url = await uploadImage(formData, `tenants/${ctx.tenant.id}/workspace-logo`);
    await prisma.tenant.update({ where: { id: ctx.tenant.id }, data: { logoUrl: url } });
    revalidateTenant(tenantSlug);
    return { success: true as const, url };
  } catch (err) {
    return fail(err, "No se pudo actualizar el logo.");
  }
}

export async function removeWorkspaceLogo(tenantSlug: string) {
  try {
    const ctx = await requireActionContext(tenantSlug, { adminOnly: true });
    await prisma.tenant.update({ where: { id: ctx.tenant.id }, data: { logoUrl: null } });
    revalidateTenant(tenantSlug);
    return { success: true as const };
  } catch (err) {
    return fail(err, "No se pudo eliminar el logo.");
  }
}

export async function updateGeneralSettings(tenantSlug: string, data: { name: string }) {
  try {
    const ctx = await requireActionContext(tenantSlug, { adminOnly: true });
    const name = String(data.name ?? "").trim();
    if (name.length < 2) return { error: "El nombre debe tener al menos 2 caracteres." };
    if (name.length > 80) return { error: "El nombre no puede superar los 80 caracteres." };
    await prisma.tenant.update({ where: { id: ctx.tenant.id }, data: { name } });
    revalidateTenant(tenantSlug);
    return { success: true as const };
  } catch (err) {
    return fail(err, "No se pudieron guardar los ajustes.");
  }
}

export async function deleteWorkspaceAction(tenantSlug: string, confirmName: string) {
  try {
    const ctx = await requireActionContext(tenantSlug);
    if (ctx.membership.role !== "OWNER") throw new AccessError("Solo el propietario puede eliminar el espacio de trabajo.");
    if (String(confirmName ?? "").trim() !== ctx.tenant.name.trim()) {
      return { error: "El nombre escrito no coincide con el del espacio de trabajo." };
    }

    // Relations cascade from Tenant (members, records, invoices…).
    await prisma.tenant.delete({ where: { id: ctx.tenant.id } });
    const other = await prisma.membership.findFirst({
      where: { userId: ctx.userId },
      orderBy: { createdAt: "asc" },
      select: { tenant: { select: { slug: true } } },
    });
    return { success: true as const, redirectTo: other ? `/${other.tenant.slug}/home` : "/onboarding" };
  } catch (err) {
    return fail(err, "No se pudo eliminar el espacio de trabajo.");
  }
}
