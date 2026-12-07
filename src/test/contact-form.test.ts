import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  prisma: {
    contactMessage: {
      create: vi.fn(async (args: unknown) => ({ id: "msg_1", args })),
      update: vi.fn(async (args: unknown) => ({ args })),
    },
  },
  rateLimitAll: vi.fn(async () => ({ ok: true, retryAfterMs: 0 })),
  sendEmail: vi.fn(async (opts: unknown) => Boolean(opts)),
}));
vi.mock("@/lib/prisma", () => ({ prisma: m.prisma }));
vi.mock("@/lib/rate-limit", () => ({
  RATE_LIMITS: { contactFormIp: { name: "a", limit: 5, windowMs: 1 }, contactFormIpDaily: { name: "b", limit: 20, windowMs: 1 } },
  clientIp: async () => "203.0.113.7",
  rateLimitAll: m.rateLimitAll,
  rateLimitMessage: () => "Demasiados intentos",
}));
vi.mock("@/features/auth/server/email", async (orig) => ({
  ...(await orig<typeof import("@/features/auth/server/email")>()),
  sendEmail: m.sendEmail,
}));

import { submitContactForm } from "@/features/contact/actions";

const valid = { name: "Laura García", email: "Laura@Estudio.es", company: "Estudio Norte", topic: "ventas", message: "Queremos ver una demo <b>con</b> el equipo." };

describe("submitContactForm", () => {
  beforeEach(() => {
    m.prisma.contactMessage.create.mockClear();
    m.prisma.contactMessage.update.mockClear();
    m.sendEmail.mockClear();
    m.rateLimitAll.mockClear();
  });

  it("validates each field and points at it", async () => {
    expect(await submitContactForm({ ...valid, name: "L" })).toMatchObject({ ok: false, field: "name" });
    expect(await submitContactForm({ ...valid, email: "no-es-un-email" })).toMatchObject({ ok: false, field: "email" });
    expect(await submitContactForm({ ...valid, topic: "spam" })).toMatchObject({ ok: false, field: "topic" });
    expect(await submitContactForm({ ...valid, message: "hola" })).toMatchObject({ ok: false, field: "message" });
    expect(m.prisma.contactMessage.create).not.toHaveBeenCalled();
  });

  it("silently drops honeypot submissions", async () => {
    expect(await submitContactForm({ ...valid, website: "http://spam.example" })).toEqual({ ok: true });
    expect(m.prisma.contactMessage.create).not.toHaveBeenCalled();
    expect(m.sendEmail).not.toHaveBeenCalled();
  });

  it("stores the message, emails the team with reply-to and escapes the content", async () => {
    expect(await submitContactForm(valid)).toEqual({ ok: true });
    const created = m.prisma.contactMessage.create.mock.calls[0][0] as unknown as { data: Record<string, unknown> };
    expect(created.data).toMatchObject({ name: "Laura García", email: "laura@estudio.es", company: "Estudio Norte", topic: "ventas" });
    const mail = m.sendEmail.mock.calls[0][0] as unknown as { to: string; replyTo: string; subject: string; html: string };
    expect(mail.to).toBe("hola@noticrm.com");
    expect(mail.replyTo).toBe("laura@estudio.es");
    expect(mail.subject).toContain("Laura García");
    expect(mail.html).toContain("&lt;b&gt;con&lt;/b&gt;");
    expect(mail.html).not.toContain("<b>con</b>");
    expect(m.prisma.contactMessage.update).toHaveBeenCalledWith({ where: { id: "msg_1" }, data: { notified: true } });
  });

  it("still succeeds (message kept) when the email cannot be sent", async () => {
    m.sendEmail.mockResolvedValueOnce(false);
    expect(await submitContactForm(valid)).toEqual({ ok: true });
    expect(m.prisma.contactMessage.create).toHaveBeenCalledTimes(1);
    expect(m.prisma.contactMessage.update).not.toHaveBeenCalled();
  });

  it("is rate limited by IP", async () => {
    m.rateLimitAll.mockResolvedValueOnce({ ok: false, retryAfterMs: 60_000 });
    expect(await submitContactForm(valid)).toEqual({ ok: false, error: "Demasiados intentos" });
    expect(m.prisma.contactMessage.create).not.toHaveBeenCalled();
  });
});
