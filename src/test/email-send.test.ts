import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  send: vi.fn(async () => ({ error: null })),
  create: vi.fn(async () => ({ id: "e1" })),
  findAccount: vi.fn(async (): Promise<Record<string, unknown> | null> => null),
  sendFromMailbox: vi.fn(async () => ({ messageId: "abc@spacio.es" })),
}));
vi.mock("resend", () => ({ Resend: class { emails = { send: m.send }; } }));
vi.mock("@/lib/prisma", () => ({ prisma: { emailActivity: { create: m.create }, emailAccount: { findUnique: m.findAccount } } }));
vi.mock("@/features/mailbox/server/providers", () => ({ sendFromMailbox: m.sendFromMailbox }));
vi.mock("@/lib/crm", async () => ({
  ...(await vi.importActual<typeof import("@/lib/crm")>("@/lib/crm")),
  assertEntityInTenant: vi.fn(async () => {}),
  logActivity: vi.fn(async () => {}),
}));
vi.mock("@/lib/rate-limit", () => ({ RATE_LIMITS: { emailSendUser: {}, emailSendTenant: {} }, rateLimitAll: vi.fn(async () => ({ ok: true })), rateLimitMessage: () => "" }));
vi.mock("@/lib/auth", () => ({ auth: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { deliverEmail } from "@/features/emails/send";
import type { TenantContext } from "@/lib/tenant";

const ctx = { userId: "u1", userEmail: "luis@spacio.es", tenant: { id: "t1" }, membership: { role: "ADMIN", visibilityScope: "GLOBAL" } } as unknown as TenantContext;
const pdf = { filename: "P2026-0008.pdf", content: Buffer.from("%PDF-1.4"), contentType: "application/pdf" };

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("RESEND_API_KEY", "re_test");
});
afterEach(() => vi.unstubAllEnvs());

describe("deliverEmail", () => {
  it("with a connected mailbox, sends from the member's own address (not Resend)", async () => {
    m.findAccount.mockResolvedValueOnce({ id: "acc1", email: "luis@spacio.es", provider: "gmail" });
    expect(await deliverEmail(ctx, { to: "chiara@zanotta.it", subject: "Presupuesto", body: "Hola", mode: "send", attachments: [pdf] })).toEqual({ success: true, status: "SENT" });
    expect(m.send).not.toHaveBeenCalled();
    expect(m.sendFromMailbox).toHaveBeenCalledWith(expect.objectContaining({ id: "acc1" }), expect.objectContaining({ to: "chiara@zanotta.it", subject: "Presupuesto", attachments: [pdf] }));
    expect(m.create).toHaveBeenCalledWith({ data: expect.objectContaining({ fromEmail: "luis@spacio.es", messageId: "abc@spacio.es", accountId: "acc1", status: "SENT" }) });
  });

  it("a mailbox send failure is recorded as failed", async () => {
    m.findAccount.mockResolvedValueOnce({ id: "acc1", email: "luis@spacio.es", provider: "imap" });
    m.sendFromMailbox.mockRejectedValueOnce(new Error("El servidor SMTP rechazó el envío: usuario o contraseña incorrectos."));
    const res = await deliverEmail(ctx, { to: "a@b.es", subject: "S", body: "B", mode: "send" });
    expect(res).toEqual({ error: expect.stringContaining("usuario o contraseña incorrectos") });
    expect(m.create).toHaveBeenCalledWith({ data: expect.objectContaining({ status: "FAILED" }) });
  });

  it("sends server-generated attachments and notes them in the history", async () => {
    expect(await deliverEmail(ctx, { to: "chiara@zanotta.it", subject: "Presupuesto", body: "Hola", mode: "send", attachments: [pdf] })).toEqual({ success: true, status: "SENT" });
    expect(m.send).toHaveBeenCalledWith(expect.objectContaining({ to: "chiara@zanotta.it", attachments: [pdf] }));
    expect(m.create).toHaveBeenCalledWith({ data: expect.objectContaining({ body: "Hola\n\n[Adjuntos: P2026-0008.pdf]", status: "SENT" }) });
  });

  it("without attachments sends none; only logging never sends nor attaches", async () => {
    await deliverEmail(ctx, { to: "a@b.es", subject: "S", body: "B", mode: "send" });
    expect((m.send.mock.calls[0] as unknown as [Record<string, unknown>])[0]).not.toHaveProperty("attachments");
    m.send.mockClear();
    await deliverEmail(ctx, { to: "a@b.es", subject: "S", body: "B", mode: "log", attachments: [pdf] });
    expect(m.send).not.toHaveBeenCalled();
    expect(m.create).toHaveBeenLastCalledWith({ data: expect.objectContaining({ body: "B", status: "LOGGED" }) });
  });
});
