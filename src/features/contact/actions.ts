"use server";

import { prisma } from "@/lib/prisma";
import { EMAIL_RE } from "@/lib/crm";
import { RATE_LIMITS, clientIp, rateLimitAll, rateLimitMessage } from "@/lib/rate-limit";
import { SUPPORT_EMAIL, emailLayout, escapeHtml, sendEmail } from "@/features/auth/server/email";
import { CONTACT_LIMITS, isContactTopic, topicLabel } from "./topics";

export type ContactFormInput = {
  name: string;
  email: string;
  company?: string;
  topic: string;
  message: string;
  /** Honeypot: hidden from people, bots fill it in. */
  website?: string;
};

export type ContactFormResult =
  | { ok: true }
  | { ok: false; error: string; field?: "name" | "email" | "topic" | "message" };

/** Public contact form: stores the message and notifies the team inbox (replies go to the sender). */
export async function submitContactForm(input: ContactFormInput): Promise<ContactFormResult> {
  const name = String(input.name ?? "").trim();
  const email = String(input.email ?? "").trim().toLowerCase();
  const company = String(input.company ?? "").trim() || null;
  const topic = String(input.topic ?? "");
  const message = String(input.message ?? "").trim();

  // Bots get a normal-looking success and nothing is stored or sent.
  if (String(input.website ?? "").trim()) return { ok: true };

  if (name.length < 2 || name.length > CONTACT_LIMITS.name) return { ok: false, field: "name", error: "Escribe tu nombre" };
  if (!EMAIL_RE.test(email) || email.length > CONTACT_LIMITS.email) return { ok: false, field: "email", error: "Escribe un email válido" };
  if (!isContactTopic(topic)) return { ok: false, field: "topic", error: "Elige un motivo" };
  if (message.length < CONTACT_LIMITS.minMessage) return { ok: false, field: "message", error: "Cuéntanos un poco más (mínimo 10 caracteres)" };
  if (message.length > CONTACT_LIMITS.message) return { ok: false, field: "message", error: "El mensaje es demasiado largo" };
  if (company && company.length > CONTACT_LIMITS.company) return { ok: false, error: "El nombre de la empresa es demasiado largo" };

  const ip = await clientIp();
  const limit = await rateLimitAll([
    [RATE_LIMITS.contactFormIp, ip],
    [RATE_LIMITS.contactFormIpDaily, ip],
  ]);
  if (!limit.ok) return { ok: false, error: rateLimitMessage(limit.retryAfterMs) };

  let saved: { id: string };
  try {
    saved = await prisma.contactMessage.create({ data: { name, email, company, topic, message }, select: { id: true } });
  } catch (err) {
    console.error("[contact] could not store message", err);
    return { ok: false, error: "No se pudo enviar el mensaje. Inténtalo de nuevo en unos minutos." };
  }

  const paragraphs = message
    .split(/\n{2,}/)
    .map((p) => `<p>${escapeHtml(p).replace(/\n/g, "<br />")}</p>`)
    .join("");
  const notified = await sendEmail({
    to: SUPPORT_EMAIL,
    replyTo: email,
    subject: `Contacto web · ${topicLabel(topic)} · ${name}`,
    html: emailLayout({
      title: "Nuevo mensaje desde el formulario de contacto",
      preheader: `${name}: ${message.slice(0, 120)}`,
      details: [
        { label: "Nombre", value: name },
        { label: "Email", value: email },
        ...(company ? [{ label: "Empresa", value: company }] : []),
        { label: "Motivo", value: topicLabel(topic) },
      ],
      body: paragraphs,
      ctaLabel: `Responder a ${name.split(/\s+/)[0]}`,
      ctaUrl: `mailto:${email}`,
      reason: "Has recibido este email porque alguien ha escrito desde el formulario de contacto de noticrm.com.",
    }),
  });

  if (notified) {
    await prisma.contactMessage.update({ where: { id: saved.id }, data: { notified: true } }).catch(() => {});
  }
  // The message is stored either way, so the visitor sees success even if the email failed.
  return { ok: true };
}
