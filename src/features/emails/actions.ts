"use server";

import { Resend } from "resend";
import { prisma } from "@/lib/prisma";
import { actionError, requireActionContext, ownerScope } from "@/lib/tenant";
import { EMAIL_RE, assertEntityInTenant, logActivity, revalidateTenant } from "@/lib/crm";
import { RATE_LIMITS, rateLimitAll, rateLimitMessage } from "@/lib/rate-limit";

const FROM = process.env.EMAIL_FROM || "NotiCRM <no-reply@noticrm.cloudin.pro>";

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export async function sendOrLogEmail(
  tenantSlug: string,
  input: {
    personId?: string | null;
    companyId?: string | null;
    leadId?: string | null;
    to: string;
    subject: string;
    body: string;
    mode: "send" | "log";
    direction?: "OUTBOUND" | "INBOUND";
  }
) {
  try {
    const ctx = await requireActionContext(tenantSlug, { write: true });
    const to = input.to.trim().toLowerCase();
    const subject = input.subject.trim();
    const body = input.body.trim();
    if (!EMAIL_RE.test(to)) return { error: "Email del destinatario no válido" };
    if (!subject) return { error: "El asunto es obligatorio" };
    if (!body) return { error: "El mensaje está vacío" };
    if (subject.length > 300 || body.length > 50_000) return { error: "El email es demasiado largo" };
    if (input.personId) await assertEntityInTenant(ctx.tenant.id, "PERSON", input.personId, ownerScope(ctx));
    if (input.companyId) await assertEntityInTenant(ctx.tenant.id, "COMPANY", input.companyId, ownerScope(ctx));
    if (input.leadId) await assertEntityInTenant(ctx.tenant.id, "LEAD", input.leadId, ownerScope(ctx));

    let status = "LOGGED";
    let sendError: string | null = null;
    if (input.mode === "send") {
      if (!process.env.RESEND_API_KEY) {
        return { error: "El envío de emails no está configurado (falta RESEND_API_KEY)." };
      }
      // Anti-spam: NotiCRM's sending domain must not become an open relay.
      const limited = await rateLimitAll([
        [RATE_LIMITS.emailSendUser, ctx.userId],
        [RATE_LIMITS.emailSendTenant, ctx.tenant.id],
      ]);
      if (!limited.ok) return { error: rateLimitMessage(limited.retryAfterMs) };
      const resend = new Resend(process.env.RESEND_API_KEY);
      const { error } = await resend.emails.send({
        from: FROM,
        to,
        subject,
        replyTo: ctx.userEmail ?? undefined,
        html: `<div style="font-family:system-ui,sans-serif;font-size:14px;line-height:1.6;white-space:pre-wrap">${escapeHtml(body)}</div>`,
        text: body,
      });
      status = error ? "FAILED" : "SENT";
      sendError = error?.message ?? null;
    }

    const email = await prisma.emailActivity.create({
      data: {
        tenantId: ctx.tenant.id,
        personId: input.personId || null,
        companyId: input.companyId || null,
        leadId: input.leadId || null,
        authorId: ctx.userId,
        direction: input.direction ?? "OUTBOUND",
        status,
        fromEmail: input.direction === "INBOUND" ? to : ctx.userEmail,
        toEmail: input.direction === "INBOUND" ? ctx.userEmail : to,
        subject,
        body,
        sentAt: new Date(),
      },
    });

    const summary =
      status === "SENT"
        ? `envió el email «${subject}»`
        : status === "FAILED"
          ? `intentó enviar el email «${subject}» (falló)`
          : input.direction === "INBOUND"
            ? `registró un email recibido «${subject}»`
            : `registró el email «${subject}»`;
    const targets: [("PERSON" | "COMPANY" | "LEAD"), string | null | undefined][] = [
      ["PERSON", input.personId],
      ["COMPANY", input.companyId],
      ["LEAD", input.leadId],
    ];
    for (const [type, id] of targets) {
      if (id)
        await logActivity({
          tenantId: ctx.tenant.id,
          entityType: type,
          entityId: id,
          type: "EMAIL_LOGGED",
          actorId: ctx.userId,
          summary,
          data: { emailId: email.id, preview: body.slice(0, 140) },
        });
    }

    revalidateTenant(tenantSlug);
    if (status === "FAILED") return { error: `No se pudo enviar: ${sendError}. Se ha guardado en el historial.` };
    return { success: true, status };
  } catch (err) {
    return actionError(err, "No se pudo guardar el email");
  }
}

export async function deleteEmail(tenantSlug: string, emailId: string) {
  try {
    const ctx = await requireActionContext(tenantSlug, { operation: "delete" });
    const email = await prisma.emailActivity.findFirst({ where: { id: emailId, tenantId: ctx.tenant.id } });
    if (!email) return { error: "Email no encontrado" };
    await prisma.emailActivity.delete({ where: { id: emailId } });
    revalidateTenant(tenantSlug);
    return { success: true };
  } catch (err) {
    return actionError(err, "No se pudo borrar el email");
  }
}
