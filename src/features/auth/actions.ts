"use server";

import crypto from "crypto";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { after } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { getAppUrl, safeCallbackPath } from "./server/app-url";
import { emailLayout, escapeHtml, sendEmail } from "./server/email";
import { getHomePathForUser } from "./server/home-path";
import { findValidResetToken } from "./server/password-reset";
import {
  acceptInviteForUser,
  findInviteByToken,
  isInviteExpired,
  normalizeEmail,
} from "./server/invites";
import { RATE_LIMITS, clientIp, rateLimit, rateLimitAll, rateLimitMessage } from "@/lib/rate-limit";

const MIN_PASSWORD = 8;

type Fail = { error: string };

/* ----------------------------------------------------------------------------
 * Register
 * ------------------------------------------------------------------------- */

const registerSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().email(),
  password: z.string().min(MIN_PASSWORD).max(200),
  inviteToken: z.string().optional(),
});

/**
 * Creates a user. When `inviteToken` is given (and matches the email) the invite is accepted
 * right away, so the client can sign in and go straight to the workspace.
 */
export async function registerAction(
  formData: FormData
): Promise<{ success: true; email: string; redirectTo: string } | (Fail & { code?: "EMAIL_TAKEN" })> {
  try {
    const limited = await rateLimit(RATE_LIMITS.register, await clientIp());
    if (!limited.ok) return { error: rateLimitMessage(limited.retryAfterMs) };

    const parsed = registerSchema.safeParse(Object.fromEntries(formData.entries()));
    if (!parsed.success) {
      return { error: "Revisa los datos: nombre, email válido y contraseña de al menos 8 caracteres." };
    }

    const email = normalizeEmail(parsed.data.email);
    const name = parsed.data.name;

    const existingUser = await prisma.user.findFirst({
      where: { email: { equals: email, mode: "insensitive" } },
      select: { id: true },
    });
    if (existingUser) {
      return { error: "Ya existe una cuenta con este email.", code: "EMAIL_TAKEN" as const };
    }

    const invite = parsed.data.inviteToken ? await findInviteByToken(parsed.data.inviteToken) : null;
    if (parsed.data.inviteToken) {
      if (!invite || invite.status !== "PENDING" || isInviteExpired(invite)) {
        return { error: "La invitación no es válida o ha caducado." };
      }
      if (normalizeEmail(invite.email) !== email) {
        return { error: "Debes registrarte con el email al que se envió la invitación." };
      }
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 10);
    const user = await prisma.user.create({
      data: { email, name, passwordHash, ...(invite ? { emailVerified: new Date() } : {}) },
    });

    let redirectTo = "/onboarding";
    if (invite && parsed.data.inviteToken) {
      const accepted = await acceptInviteForUser(parsed.data.inviteToken, { id: user.id, email });
      if ("slug" in accepted) redirectTo = `/${accepted.slug}/home`;
    }

    return { success: true as const, email, redirectTo };
  } catch (err) {
    console.error("Registration error:", err);
    return { error: "Ha ocurrido un error inesperado al crear la cuenta." };
  }
}

/* ----------------------------------------------------------------------------
 * Post-login redirect
 * ------------------------------------------------------------------------- */

/** Where to send the user after signing in: a safe `callbackUrl`, their first workspace, or onboarding. */
export async function getPostLoginRedirectAction(
  callbackUrl?: string | null
): Promise<{ success: true; redirectTo: string } | Fail> {
  const session = await auth();
  if (!session?.user?.id) return { error: "No has iniciado sesión." };
  const safe = safeCallbackPath(callbackUrl);
  if (safe) return { success: true as const, redirectTo: safe };
  const home = await getHomePathForUser(session.user.id);
  return { success: true as const, redirectTo: home ?? "/onboarding" };
}

/* ----------------------------------------------------------------------------
 * Invitations
 * ------------------------------------------------------------------------- */

export async function acceptInviteAction(token: string): Promise<{ success: true; redirectTo: string } | Fail> {
  try {
    const session = await auth();
    if (!session?.user?.id) return { error: "Inicia sesión para aceptar la invitación." };
    const limited = await rateLimit(RATE_LIMITS.inviteAccept, session.user.id);
    if (!limited.ok) return { error: rateLimitMessage(limited.retryAfterMs) };

    // Use the DB email, not the (possibly stale) JWT one.
    const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { id: true, email: true } });
    if (!user?.email) return { error: "Tu sesión no es válida. Vuelve a iniciar sesión." };

    const res = await acceptInviteForUser(token, { id: user.id, email: user.email });
    if ("error" in res) return { error: res.error };
    return { success: true as const, redirectTo: `/${res.slug}/home` };
  } catch (err) {
    console.error("Accept invite error:", err);
    return { error: "No se pudo aceptar la invitación." };
  }
}

/* ----------------------------------------------------------------------------
 * Password reset
 * ------------------------------------------------------------------------- */

const RESET_TTL_MS = 60 * 60 * 1000; // 1h
const RESET_COOLDOWN_MS = 60 * 1000; // 1 request per minute per email
const resetIdentifier = (email: string) => `reset:${email}`;

const GENERIC_RESET_MESSAGE =
  "Si existe una cuenta con ese email, te hemos enviado un enlace para restablecer la contraseña.";

export async function requestPasswordResetAction(
  rawEmail: string
): Promise<{ success: true; message: string } | Fail> {
  const parsed = z.string().trim().email().safeParse(rawEmail);
  if (!parsed.success) return { error: "Introduce un email válido." };
  const email = normalizeEmail(parsed.data);

  // Over the limit → same generic answer, nothing sent (never reveals whether the account exists).
  const limited = await rateLimitAll([
    [RATE_LIMITS.resetRequestIp, await clientIp()],
    [RATE_LIMITS.resetRequestEmail, email],
  ]);
  if (!limited.ok) return { success: true as const, message: GENERIC_RESET_MESSAGE };

  try {
    const user = await prisma.user.findFirst({
      where: { email: { equals: email, mode: "insensitive" } },
      select: { id: true, email: true },
    });
    // Never reveal whether the account exists.
    if (!user?.email) return { success: true as const, message: GENERIC_RESET_MESSAGE };

    const identifier = resetIdentifier(normalizeEmail(user.email));

    // Light rate limit: tokens are created with expires = now + TTL, so creation time = expires - TTL.
    const recent = await prisma.verificationToken.findFirst({
      where: { identifier, expires: { gt: new Date(Date.now() + RESET_TTL_MS - RESET_COOLDOWN_MS) } },
      select: { token: true },
    });
    if (recent) return { success: true as const, message: GENERIC_RESET_MESSAGE };

    const token = crypto.randomBytes(32).toString("hex");
    await prisma.$transaction([
      prisma.verificationToken.deleteMany({ where: { identifier } }),
      prisma.verificationToken.create({
        data: { identifier, token, expires: new Date(Date.now() + RESET_TTL_MS) },
      }),
    ]);

    const link = `${await getAppUrl()}/reset-password?token=${token}`;
    const resetEmail = {
      to: user.email,
      subject: "Restablece tu contraseña de NotiCRM",
      link,
      html: emailLayout({
        preheader: "Usa este enlace para elegir una nueva contraseña. Caduca en 1 hora.",
        title: "Restablece tu contraseña",
        body:
          `<p>Hemos recibido una solicitud para restablecer la contraseña de la cuenta de NotiCRM asociada a <strong>${escapeHtml(user.email)}</strong>.</p>` +
          `<p>Pulsa el botón para elegir una nueva. Por seguridad, el enlace caduca en 1 hora y solo se puede usar una vez.</p>`,
        ctaLabel: "Elegir nueva contraseña",
        ctaUrl: link,
        footer:
          "Si no has solicitado este cambio, ignora este email: tu contraseña seguirá siendo la misma. Nunca te pediremos tu contraseña por email.",
        reason: "Recibes este email porque se ha solicitado restablecer la contraseña de tu cuenta de NotiCRM.",
      }),
    };
    // Send after responding so the response time doesn't reveal whether the account exists.
    after(() => sendEmail(resetEmail).catch((e) => console.error("reset email", e)));

    return { success: true as const, message: GENERIC_RESET_MESSAGE };
  } catch (err) {
    console.error("Password reset request error:", err);
    return { success: true as const, message: GENERIC_RESET_MESSAGE };
  }
}

const resetSchema = z
  .object({
    token: z.string().min(1),
    password: z.string().min(MIN_PASSWORD, "La contraseña debe tener al menos 8 caracteres.").max(200),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, { message: "Las contraseñas no coinciden.", path: ["confirmPassword"] });

export async function resetPasswordAction(input: {
  token: string;
  password: string;
  confirmPassword: string;
}): Promise<{ success: true } | Fail> {
  const parsed = resetSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Datos no válidos." };
  const limited = await rateLimit(RATE_LIMITS.resetSubmitIp, await clientIp());
  if (!limited.ok) return { error: rateLimitMessage(limited.retryAfterMs) };

  try {
    const valid = await findValidResetToken(parsed.data.token);
    if (!valid) return { error: "El enlace no es válido o ha caducado. Solicita uno nuevo." };

    const user = await prisma.user.findFirst({
      where: { email: { equals: valid.email, mode: "insensitive" } },
      select: { id: true },
    });
    if (!user) {
      await prisma.verificationToken.deleteMany({ where: { identifier: valid.identifier } });
      return { error: "El enlace no es válido o ha caducado. Solicita uno nuevo." };
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 10);
    await prisma.$transaction([
      prisma.user.update({ where: { id: user.id }, data: { passwordHash } }),
      prisma.verificationToken.deleteMany({ where: { identifier: valid.identifier } }),
    ]);

    return { success: true as const };
  } catch (err) {
    console.error("Password reset error:", err);
    return { error: "No se pudo restablecer la contraseña. Inténtalo de nuevo." };
  }
}
