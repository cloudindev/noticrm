import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  prisma: {
    person: { findMany: vi.fn() },
    company: { findMany: vi.fn() },
    emailActivity: { findFirst: vi.fn(), create: vi.fn(async () => ({})), update: vi.fn(async () => ({})) },
  },
  logActivity: vi.fn(async () => {}),
}));
vi.mock("@/lib/prisma", () => ({ prisma: m.prisma }));
vi.mock("@/lib/crm", async () => ({ ...(await vi.importActual<typeof import("@/lib/crm")>("@/lib/crm")), logActivity: m.logActivity }));

import { cleanBody, counterparts, linkFor, websiteDomain, type SyncedMessage } from "@/features/mailbox/match";
import { importMessages } from "@/features/mailbox/server/sync";
import { assertPublicHost, isPrivateAddress } from "@/features/mailbox/server/host-guard";
import { parseRaw } from "@/features/mailbox/server/mime";

const msg = (over: Partial<SyncedMessage> = {}): SyncedMessage => ({
  messageId: "m1@mail.zanotta.it",
  from: "chiara@zanotta.it",
  to: ["luis@spacio.es"],
  cc: [],
  subject: "Re: Presupuesto",
  date: new Date("2026-12-01T10:00:00Z"),
  text: "Perfecto, lo vemos.\n\nEl lun, 1 dic 2026 a las 9:00, Luis <luis@spacio.es> escribió:\n> Hola Chiara",
  ...over,
});
const account = { id: "acc1", tenantId: "t1", userId: "u1", email: "Luis@Spacio.es" };

describe("matching", () => {
  it("direction and the other side's addresses", () => {
    const own = new Set(["luis@spacio.es"]);
    expect(counterparts(msg(), own)).toEqual({ direction: "INBOUND", addresses: ["chiara@zanotta.it"] });
    expect(counterparts(msg({ from: "LUIS@spacio.es", to: ["Chiara@Zanotta.it"], cc: ["luis@spacio.es", "otro@zanotta.it"] }), own)).toEqual({ direction: "OUTBOUND", addresses: ["chiara@zanotta.it", "otro@zanotta.it"] });
  });

  it("a known person first; else a company by its website's domain (never webmail domains)", () => {
    const idx = { people: new Map([["chiara@zanotta.it", { id: "p1", companyId: "c1" }]]), companiesByDomain: new Map([["zanotta.it", "c1"], ["gmail.com", "cX"]]) };
    expect(linkFor(["chiara@zanotta.it"], idx)).toEqual({ personId: "p1", companyId: "c1", address: "chiara@zanotta.it" });
    expect(linkFor(["ventas@zanotta.it"], idx)).toEqual({ personId: null, companyId: "c1", address: "ventas@zanotta.it" });
    expect(linkFor(["alguien@gmail.com"], idx)).toBeNull();
    expect(linkFor(["x@desconocido.es"], idx)).toBeNull();
    expect(websiteDomain("https://www.Zanotta.it/contatti")).toBe("zanotta.it");
    expect(websiteDomain("zanotta.it")).toBe("zanotta.it");
  });

  it("keeps only the new text of a reply", () => {
    expect(cleanBody(msg().text)).toBe("Perfecto, lo vemos.");
    expect(cleanBody("")).toBe("(sin texto)");
  });
});

describe("importing", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    m.prisma.person.findMany.mockResolvedValue([{ id: "p1", email: "Chiara@zanotta.it", companyId: "c1" }]);
    m.prisma.company.findMany.mockResolvedValue([{ id: "c1", website: "https://zanotta.it" }]);
    m.prisma.emailActivity.findFirst.mockResolvedValue(null);
  });

  it("imports emails with known contacts only, linked to the person and company", async () => {
    const n = await importMessages(account, [msg(), msg({ messageId: "spam@x", from: "news@tienda.com" })], { logActivities: true });
    expect(n).toBe(1);
    expect(m.prisma.emailActivity.create).toHaveBeenCalledTimes(1);
    expect(m.prisma.emailActivity.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ tenantId: "t1", personId: "p1", companyId: "c1", authorId: "u1", accountId: "acc1", messageId: "m1@mail.zanotta.it", direction: "INBOUND", status: "RECEIVED", body: "Perfecto, lo vemos." }),
    });
    expect(m.logActivity).toHaveBeenCalledTimes(2);
  });

  it("skips what's already in NotiCRM and adopts emails sent from here", async () => {
    m.prisma.emailActivity.findFirst.mockResolvedValueOnce({ id: "dup" });
    expect(await importMessages(account, [msg()], { logActivities: false })).toBe(0);

    // Sent from NotiCRM without a known Message-ID: the synced copy fills it in instead of duplicating.
    m.prisma.emailActivity.findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: "sent1" });
    expect(await importMessages(account, [msg({ messageId: "out@spacio.es", from: "luis@spacio.es", to: ["chiara@zanotta.it"] })], { logActivities: false })).toBe(0);
    expect(m.prisma.emailActivity.update).toHaveBeenCalledWith({ where: { id: "sent1" }, data: { messageId: "out@spacio.es", accountId: "acc1" } });
    expect(m.prisma.emailActivity.create).not.toHaveBeenCalled();
  });

  it("the first import doesn't flood the activity feed", async () => {
    await importMessages(account, [msg()], { logActivities: false });
    expect(m.logActivity).not.toHaveBeenCalled();
  });
});

describe("server addresses", () => {
  it("never connects to private networks", async () => {
    for (const ip of ["127.0.0.1", "10.1.2.3", "172.16.0.1", "192.168.1.10", "169.254.169.254", "100.64.0.1", "::1", "fd00::1", "::ffff:127.0.0.1"]) expect(isPrivateAddress(ip)).toBe(true);
    for (const ip of ["8.8.8.8", "142.250.1.1", "2a00:1450::1"]) expect(isPrivateAddress(ip)).toBe(false);
    await expect(assertPublicHost("localhost")).rejects.toThrow(/no es un servidor válido/);
    await expect(assertPublicHost("127.0.0.1")).rejects.toThrow(/no es un servidor válido/);
  });
});

describe("MIME", () => {
  it("parses a raw message", async () => {
    const raw = "Message-ID: <abc@zanotta.it>\r\nFrom: Chiara <chiara@zanotta.it>\r\nTo: luis@spacio.es\r\nCc: a@b.es, c@d.es\r\nSubject: Hola\r\nDate: Mon, 01 Dec 2026 10:00:00 +0000\r\nContent-Type: text/plain; charset=utf-8\r\n\r\nQué tal\r\n";
    expect(await parseRaw(raw, "fallback")).toMatchObject({ messageId: "abc@zanotta.it", from: "chiara@zanotta.it", to: ["luis@spacio.es"], cc: ["a@b.es", "c@d.es"], subject: "Hola", text: "Qué tal" });
  });
});
