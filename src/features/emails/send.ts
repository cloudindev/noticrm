import "server-only";
import { Resend } from "resend";
import { prisma } from "@/lib/prisma";
import { ownerScope, type TenantContext } from "@/lib/tenant";
import { EMAIL_RE, assertEntityInTenant, logActivity } from "@/lib/crm";
import { RATE_LIMITS, rateLimitAll, rateLimitMessage } from "@/lib/rate-limit";
import { sendFromMailbox } from "@/features/mailbox/server/providers";

const FROM = process.env.EMAIL_FROM || "NotiCRM <no-reply@noticrm.cloudin.pro>";

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export type EmailAttachment = { filename: string; content: Buffer; contentType?: string };

export type DeliverEmailInput = {
  personId?: string | null;
  companyId?: string | null;
  leadId?: string | null;
  to: string;
  subject: string;
  body: string;
  mode: "send" | "log";
  direction?: "OUTBOUND" | "INBOUND";
  /** Server-generated files only (e.g. an invoice PDF); never taken from the client. */
  attachments?: EmailAttachment[];
};

/**
 * Sends (Resend) or only records an email, links it to its records and logs the activity.
 * Callers check permissions first (requireActionContext with a write).
 */
export async function deliverEmail(ctx: TenantContext, input: DeliverEmailInput): Promise<{ error: string } | { success: true; status: string }> {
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
  const attachments = input.mode === "send" ? (input.attachments ?? []) : [];

  let status = "LOGGED";
  let sendError: string | null = null;
  // With a connected mailbox, emails leave from the member's own address (and land in their Sent folder).
  const mailbox = input.mode === "send" ? await prisma.emailAccount.findUnique({ where: { tenantId_userId: { tenantId: ctx.tenant.id, userId: ctx.userId } } }) : null;
  let fromAddress = ctx.userEmail;
  let messageId: string | null = null;
  if (input.mode === "send") {
    if (!mailbox && !process.env.RESEND_API_KEY) {
      return { error: "El envío de emails no está configurado (falta RESEND_API_KEY)." };
    }
    // Anti-spam: NotiCRM must not become an open relay.
    const limited = await rateLimitAll([
      [RATE_LIMITS.emailSendUser, ctx.userId],
      [RATE_LIMITS.emailSendTenant, ctx.tenant.id],
    ]);
    if (!limited.ok) return { error: rateLimitMessage(limited.retryAfterMs) };
    const html = `<div style="font-family:system-ui,sans-serif;font-size:14px;line-height:1.6;white-space:pre-wrap">${escapeHtml(body)}</div>`;
    if (mailbox) {
      try {
        ({ messageId } = await sendFromMailbox(mailbox, { to, subject, text: body, html, attachments }));
        fromAddress = mailbox.email;
        status = "SENT";
      } catch (err) {
        status = "FAILED";
        sendError = (err as Error)?.message ?? "error desconocido";
      }
    } else {
      const resend = new Resend(process.env.RESEND_API_KEY);
      const { error } = await resend.emails.send({
        from: FROM,
        to,
        subject,
        replyTo: ctx.userEmail ?? undefined,
        html,
        text: body,
        ...(attachments.length ? { attachments: attachments.map((a) => ({ filename: a.filename, content: a.content, contentType: a.contentType })) } : {}),
      });
      status = error ? "FAILED" : "SENT";
      sendError = error?.message ?? null;
    }
  }

  const attachedNote = attachments.length ? `\n\n[Adjuntos: ${attachments.map((a) => a.filename).join(", ")}]` : "";
  const email = await prisma.emailActivity.create({
    data: {
      tenantId: ctx.tenant.id,
      personId: input.personId || null,
      companyId: input.companyId || null,
      leadId: input.leadId || null,
      authorId: ctx.userId,
      direction: input.direction ?? "OUTBOUND",
      status,
      fromEmail: input.direction === "INBOUND" ? to : fromAddress,
      toEmail: input.direction === "INBOUND" ? ctx.userEmail : to,
      subject,
      body: `${body}${attachedNote}`,
      sentAt: new Date(),
      ...(status === "SENT" && mailbox ? { messageId, accountId: mailbox.id } : {}),
    },
  });

  const summary =
    status === "SENT"
      ? `envió el email «${subject}»${attachments.length ? " con adjunto" : ""}`
      : status === "FAILED"
        ? `intentó enviar el email «${subject}» (falló)`
        : input.direction === "INBOUND"
          ? `registró un email recibido «${subject}»`
          : `registró el email «${subject}»`;
  const targets: ["PERSON" | "COMPANY" | "LEAD", string | null | undefined][] = [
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

  if (status === "FAILED") return { error: `No se pudo enviar: ${sendError}. Se ha guardado en el historial.` };
  return { success: true, status };
}
