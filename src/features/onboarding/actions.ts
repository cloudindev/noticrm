"use server";

import { z } from "zod";
import type { Role } from "@prisma/client";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { actionError, requireActionContext } from "@/lib/tenant";
import { getS3Client, getPublicS3Url } from "@/lib/s3";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { after } from "next/server";
import { createInvite } from "@/features/auth/server/invites";
import { getAppUrl } from "@/features/auth/server/app-url";
import { newTrialEnd } from "@/features/billing/server/workspace-status";
import { normalizeSlug, slugProblem, SLUG_MAX, SLUG_MESSAGES } from "./slug";
import { sendWelcomeEmail } from "./welcome-email";

const MAX_UPLOAD = 5 * 1024 * 1024;
const UPLOAD_TIMEOUT_MS = 5000;
const IMAGE_TYPES: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/gif": "gif", "image/webp": "webp" };

type Fail = { error: string };

/**
 * Best-effort image upload: onboarding must not fail (or hang) because storage is unavailable.
 * Returns the public URL, `undefined` when there was nothing to upload, or `null` when it failed.
 */
async function uploadImage(file: File | null, keyPrefix: string): Promise<string | null | undefined> {
  if (!file || typeof file === "string" || file.size === 0) return undefined;
  // Raster formats only (no SVG: it can carry scripts); the extension comes from the MIME type, never the filename.
  const extension = IMAGE_TYPES[file.type];
  if (file.size > MAX_UPLOAD || !extension) return null;
  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const key = `${keyPrefix}-${Date.now()}.${extension}`;
    await getS3Client().send(
      new PutObjectCommand({
        Bucket: process.env["S3_BUCKET_NAME"] || "principal-bucket-4xd5",
        Key: key,
        Body: buffer,
        ContentType: file.type,
      }),
      { abortSignal: AbortSignal.timeout(UPLOAD_TIMEOUT_MS) }
    );
    return getPublicS3Url(key);
  } catch (err) {
    console.error("Image upload failed:", err);
    return null;
  }
}

const profileSchema = z.object({
  firstName: z.string().trim().min(1, "Introduce tu nombre").max(60),
  lastName: z.string().trim().max(60).optional().default(""),
});

export async function updateProfileAction(
  formData: FormData
): Promise<{ success: true; avatarUploaded: boolean | null } | Fail> {
  try {
    const session = await auth();
    if (!session?.user?.id) return { error: "No has iniciado sesión." };

    const parsed = profileSchema.safeParse({
      firstName: formData.get("firstName") ?? "",
      lastName: formData.get("lastName") ?? "",
    });
    if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Nombre no válido." };

    const { firstName, lastName } = parsed.data;
    const imageUrl = await uploadImage(formData.get("avatar") as File | null, `users/${session.user.id}/avatar`);

    await prisma.user.update({
      where: { id: session.user.id },
      data: {
        name: [firstName, lastName].filter(Boolean).join(" "),
        ...(imageUrl && { image: imageUrl }),
      },
    });

    // null = no file sent, false = upload failed (non-blocking: the client shows a warning).
    return { success: true as const, avatarUploaded: imageUrl === undefined ? null : Boolean(imageUrl) };
  } catch (err) {
    console.error("Update profile error:", err);
    return { error: "Ha ocurrido un error inesperado." };
  }
}

const workspaceSchema = z.object({
  companyName: z.string().trim().min(2, "El nombre de la empresa es demasiado corto").max(80),
  workspaceHandle: z.string().trim().min(1, SLUG_MESSAGES.empty).max(60, SLUG_MESSAGES.long),
  billingCountry: z.string().min(2, "Selecciona un país"),
});

/** Suggests a free variant of a taken slug: acme → acme-2, acme-3… */
async function suggestFreeSlug(slug: string): Promise<string | null> {
  const base = slug.slice(0, SLUG_MAX - 3).replace(/-+$/, "");
  const taken = new Set(
    (await prisma.tenant.findMany({ where: { slug: { startsWith: base } }, select: { slug: true }, take: 200 })).map((t) => t.slug)
  );
  for (let n = 2; n < 100; n++) {
    const candidate = `${base}-${n}`;
    if (!taken.has(candidate)) return candidate;
  }
  return null;
}

export type SlugCheck =
  | { slug: string; available: true }
  | { slug: string; available: false; reason: string; suggestion?: string | null };

/** Live availability check for the workspace handle (signed-in users only). */
export async function checkWorkspaceSlugAction(handle: string): Promise<SlugCheck | Fail> {
  try {
    const session = await auth();
    if (!session?.user?.id) return { error: "No has iniciado sesión." };
    if (typeof handle !== "string") return { error: "Identificador no válido." };

    const slug = normalizeSlug(handle.slice(0, 60));
    const problem = slugProblem(slug);
    if (problem) return { slug, available: false, reason: SLUG_MESSAGES[problem] };

    const existing = await prisma.tenant.findUnique({ where: { slug }, select: { id: true } });
    if (existing) return { slug, available: false, reason: SLUG_MESSAGES.taken, suggestion: await suggestFreeSlug(slug) };
    return { slug, available: true };
  } catch (err) {
    console.error("Slug check error:", err);
    return { error: "No se pudo comprobar el identificador." };
  }
}

export async function createWorkspaceAction(
  formData: FormData
): Promise<{ success: true; slug: string; logoUploaded: boolean | null } | (Fail & { field?: "workspaceHandle" })> {
  try {
    const session = await auth();
    const userId = session?.user?.id;
    if (!userId) return { error: "No has iniciado sesión." };

    const parsed = workspaceSchema.safeParse({
      companyName: formData.get("companyName") ?? "",
      workspaceHandle: formData.get("workspaceHandle") ?? "",
      billingCountry: formData.get("billingCountry") ?? "",
    });
    if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Datos no válidos." };

    const { companyName, workspaceHandle, billingCountry } = parsed.data;
    const slug = normalizeSlug(workspaceHandle);

    const problem = slugProblem(slug);
    if (problem) return { error: SLUG_MESSAGES[problem], field: "workspaceHandle" as const };

    const existingTenant = await prisma.tenant.findUnique({ where: { slug }, select: { id: true } });
    if (existingTenant) return { error: SLUG_MESSAGES.taken, field: "workspaceHandle" as const };

    const tenant = await prisma.$transaction(async (tx) => {
      const t = await tx.tenant.create({ data: { name: companyName, slug, trialEndsAt: newTrialEnd() } });
      await tx.organization.create({ data: { tenantId: t.id, name: companyName, billingCountry } });
      await tx.membership.create({ data: { userId, tenantId: t.id, role: "OWNER" } });
      return t;
    });

    // Upload outside the transaction so a slow/failed upload can't roll back the workspace.
    const logoUrl = await uploadImage(formData.get("logo") as File | null, `companies/${tenant.id}/logo`);
    if (logoUrl) {
      try {
        await prisma.$transaction([
          prisma.tenant.update({ where: { id: tenant.id }, data: { logoUrl } }),
          prisma.organization.update({ where: { tenantId: tenant.id }, data: { logoUrl } }),
        ]);
      } catch (err) {
        console.error("Saving workspace logo failed:", err);
      }
    }

    // Welcome email: best-effort, sent after the response so it never slows down or blocks onboarding.
    try {
      const appUrl = await getAppUrl();
      const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true, name: true } });
      if (user?.email) {
        const to = user.email;
        const welcome = {
          appUrl,
          firstName: (user.name ?? "").trim().split(/\s+/)[0] ?? "",
          tenantName: tenant.name,
          slug: tenant.slug,
          trialEndsAt: tenant.trialEndsAt,
        };
        after(() => sendWelcomeEmail(to, welcome));
      }
    } catch (err) {
      console.error("Scheduling welcome email failed:", err);
    }

    return {
      success: true as const,
      slug: tenant.slug,
      logoUploaded: logoUrl === undefined ? null : Boolean(logoUrl),
    };
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return { error: SLUG_MESSAGES.taken, field: "workspaceHandle" as const };
    }
    console.error("Create workspace error:", err);
    return { error: "Ha ocurrido un error inesperado al crear el espacio de trabajo." };
  }
}

const INVITE_ROLES: Role[] = ["ADMIN", "MEMBER"];

export async function inviteUsersAction(
  tenantSlug: string,
  invites: { email: string; role: string }[]
): Promise<{ success: true; sent: string[]; failed: { email: string; error: string }[] } | Fail> {
  try {
    const ctx = await requireActionContext(tenantSlug, { adminOnly: true });

    const seen = new Set<string>();
    const unique = invites
      .map((i) => ({ email: i.email.trim().toLowerCase(), role: (INVITE_ROLES.includes(i.role as Role) ? i.role : "MEMBER") as Role }))
      .filter((i) => i.email && !seen.has(i.email) && seen.add(i.email))
      .slice(0, 20);

    const sent: string[] = [];
    const failed: { email: string; error: string }[] = [];
    for (const invite of unique) {
      const res = await createInvite({
        tenant: ctx.tenant,
        inviter: { id: ctx.userId, name: ctx.userName, email: ctx.userEmail, role: ctx.membership.role },
        email: invite.email,
        role: invite.role,
      });
      if ("error" in res) failed.push({ email: invite.email, error: res.error });
      else sent.push(invite.email);
    }

    return { success: true as const, sent, failed };
  } catch (err) {
    return actionError(err, "No se pudieron enviar las invitaciones.");
  }
}
