"use server";

import { z } from "zod";
import type { Role } from "@prisma/client";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { actionError, requireActionContext } from "@/lib/tenant";
import { getS3Client, getPublicS3Url } from "@/lib/s3";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { createInvite } from "@/features/auth/server/invites";
import { newTrialEnd } from "@/features/billing/server/workspace-status";

const MAX_UPLOAD = 5 * 1024 * 1024;

type Fail = { error: string };

/** Best-effort image upload: onboarding must not fail because storage is unavailable. */
async function uploadImage(file: File | null, keyPrefix: string): Promise<string | undefined> {
  if (!file || typeof file === "string" || file.size === 0 || file.size > MAX_UPLOAD) return undefined;
  if (!file.type.startsWith("image/")) return undefined;
  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const extension = (file.name.split(".").pop() || "png").replace(/[^a-z0-9]/gi, "").slice(0, 5) || "png";
    const key = `${keyPrefix}-${Date.now()}.${extension}`;
    await getS3Client().send(
      new PutObjectCommand({
        Bucket: process.env["S3_BUCKET_NAME"] || "principal-bucket-4xd5",
        Key: key,
        Body: buffer,
        ContentType: file.type,
      })
    );
    return getPublicS3Url(key);
  } catch (err) {
    console.error("Image upload failed:", err);
    return undefined;
  }
}

const profileSchema = z.object({
  firstName: z.string().trim().min(1, "Introduce tu nombre").max(60),
  lastName: z.string().trim().max(60).optional().default(""),
});

export async function updateProfileAction(formData: FormData): Promise<{ success: true } | Fail> {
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

    return { success: true as const };
  } catch (err) {
    console.error("Update profile error:", err);
    return { error: "Ha ocurrido un error inesperado." };
  }
}

/** Paths that would clash with app routes if used as a workspace slug. */
const RESERVED_SLUGS = new Set([
  "api", "app", "login", "register", "signout", "logout", "forgot-password", "reset-password", "invite",
  "onboarding", "settings", "admin", "terms", "privacy", "pricing", "help", "support", "www", "static",
  "assets", "public", "_next", "favicon-ico", "icon-svg", "new",
]);

const workspaceSchema = z.object({
  companyName: z.string().trim().min(2, "El nombre de la empresa es demasiado corto").max(80),
  workspaceHandle: z.string().trim().min(3, "El identificador debe tener al menos 3 caracteres").max(30, "El identificador es demasiado largo"),
  billingCountry: z.string().min(2, "Selecciona un país"),
});

export async function createWorkspaceAction(formData: FormData): Promise<{ success: true; slug: string } | Fail> {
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
    const slug = workspaceHandle.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

    if (slug.length < 3) return { error: "El identificador debe tener al menos 3 caracteres." };
    if (RESERVED_SLUGS.has(slug)) return { error: "Ese identificador está reservado. Elige otro." };

    const existingTenant = await prisma.tenant.findUnique({ where: { slug }, select: { id: true } });
    if (existingTenant) return { error: "Ese identificador ya está en uso." };

    const tenant = await prisma.$transaction(async (tx) => {
      const t = await tx.tenant.create({ data: { name: companyName, slug, trialEndsAt: newTrialEnd() } });
      await tx.organization.create({ data: { tenantId: t.id, name: companyName, billingCountry } });
      await tx.membership.create({ data: { userId, tenantId: t.id, role: "OWNER" } });
      return t;
    });

    // Upload outside the transaction so a slow/failed upload can't roll back the workspace.
    const logoUrl = await uploadImage(formData.get("logo") as File | null, `companies/${tenant.id}/logo`);
    if (logoUrl) {
      await prisma.$transaction([
        prisma.tenant.update({ where: { id: tenant.id }, data: { logoUrl } }),
        prisma.organization.update({ where: { tenantId: tenant.id }, data: { logoUrl } }),
      ]);
    }

    return { success: true as const, slug: tenant.slug };
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return { error: "Ese identificador ya está en uso." };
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
