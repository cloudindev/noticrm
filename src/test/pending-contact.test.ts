import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "@prisma/client";

const m = vi.hoisted(() => ({
  prisma: {
    lead: { findFirst: vi.fn(), update: vi.fn(async () => ({})) },
    person: { findFirst: vi.fn(), create: vi.fn() },
    company: { findFirst: vi.fn(), create: vi.fn() },
    activity: { create: vi.fn(async () => ({})) },
  },
}));
vi.mock("@/lib/prisma", () => ({ prisma: m.prisma }));

import { savePendingContact } from "@/features/leads/pending-contact-server";
import { parsePendingContact, pendingContactName } from "@/features/leads/pending-contact";

const LEAD = { id: "l1", name: "Formulario web · Ana", personId: null, companyId: "c1", ownerId: "u9" };
const PC = { name: "Ana", lastName: "García", email: "ana@cliente.es", phone: "600111222", jobTitle: null, city: "Oviedo", company: null, website: null };

beforeEach(() => {
  vi.clearAllMocks();
  m.prisma.person.findFirst.mockResolvedValue(null);
  m.prisma.person.create.mockResolvedValue({ id: "p1", name: "Ana", lastName: "García", companyId: "c1" });
  m.prisma.company.findFirst.mockResolvedValue(null);
  m.prisma.company.create.mockResolvedValue({ id: "c9" });
});

describe("pending web contact", () => {
  it("parses the stored JSON and names it", () => {
    expect(parsePendingContact(null)).toBeNull();
    expect(parsePendingContact({ name: "  " })).toBeNull();
    expect(parsePendingContact(PC)).toEqual(PC);
    expect(pendingContactName(PC)).toBe("Ana García");
    expect(pendingContactName({ ...PC, name: null, lastName: null })).toBe("ana@cliente.es");
  });

  it("does nothing when there is no pending contact", async () => {
    m.prisma.lead.findFirst.mockResolvedValue({ ...LEAD, pendingContact: null });
    expect(await savePendingContact("t1", "l1", "u1")).toBeNull();
    expect(m.prisma.person.create).not.toHaveBeenCalled();
    expect(m.prisma.lead.update).not.toHaveBeenCalled();
  });

  it("creates the person with the lead's owner and company, links it and clears the pending data", async () => {
    m.prisma.lead.findFirst.mockResolvedValue({ ...LEAD, pendingContact: PC });
    expect(await savePendingContact("t1", "l1", "u1")).toEqual({ personId: "p1", companyId: "c1", personCreated: true, companyCreated: false });
    expect(m.prisma.lead.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "l1", tenantId: "t1" } }));
    expect(m.prisma.person.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ tenantId: "t1", ownerId: "u9", companyId: "c1", name: "Ana", lastName: "García", email: "ana@cliente.es", city: "Oviedo" }),
      })
    );
    expect(m.prisma.lead.update).toHaveBeenCalledWith({ where: { id: "l1" }, data: { companyId: "c1", personId: "p1", pendingContact: Prisma.DbNull } });
    const summaries = m.prisma.activity.create.mock.calls.map((c) => (c as unknown as [{ data: { summary: string } }])[0].data.summary);
    expect(summaries).toContain("guardó a Ana García como contacto");
    expect(m.prisma.company.create).not.toHaveBeenCalled();
  });

  it("reuses a person that already has that email", async () => {
    m.prisma.lead.findFirst.mockResolvedValue({ ...LEAD, pendingContact: PC });
    m.prisma.person.findFirst.mockResolvedValue({ id: "p0", name: "Ana", lastName: "García", companyId: null });
    expect(await savePendingContact("t1", "l1", "u1")).toEqual({ personId: "p0", companyId: "c1", personCreated: false, companyCreated: false });
    expect(m.prisma.person.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { tenantId: "t1", email: { equals: "ana@cliente.es", mode: "insensitive" } } })
    );
    expect(m.prisma.person.create).not.toHaveBeenCalled();
    expect(m.prisma.lead.update).toHaveBeenCalledWith({ where: { id: "l1" }, data: { companyId: "c1", personId: "p0", pendingContact: Prisma.DbNull } });
  });

  it("only clears the pending data when a contact was already linked by hand", async () => {
    m.prisma.lead.findFirst.mockResolvedValue({ ...LEAD, personId: "p7", pendingContact: PC });
    expect(await savePendingContact("t1", "l1", "u1")).toBeNull();
    expect(m.prisma.person.create).not.toHaveBeenCalled();
    expect(m.prisma.lead.update).toHaveBeenCalledWith({ where: { id: "l1" }, data: { pendingContact: Prisma.DbNull } });
  });

  it("creates the pending company first and puts the new person in it", async () => {
    m.prisma.lead.findFirst.mockResolvedValue({ ...LEAD, companyId: null, pendingContact: { ...PC, company: "Muebles Ana SL", website: "https://muebles.es" } });
    expect(await savePendingContact("t1", "l1", "u1")).toEqual({ personId: "p1", companyId: "c9", personCreated: true, companyCreated: true });
    expect(m.prisma.company.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ tenantId: "t1", ownerId: "u9", name: "Muebles Ana SL", website: "https://muebles.es", addressCity: "Oviedo" }) })
    );
    expect(m.prisma.person.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ companyId: "c9" }) }));
    expect(m.prisma.lead.update).toHaveBeenCalledWith({ where: { id: "l1" }, data: { companyId: "c9", personId: "p1", pendingContact: Prisma.DbNull } });
  });

  it("reuses a company with the same name and saves only the company when the person exists", async () => {
    m.prisma.lead.findFirst.mockResolvedValue({ ...LEAD, companyId: null, personId: "p5", pendingContact: { ...PC, name: null, lastName: null, email: null, phone: null, company: "Acme" } });
    m.prisma.company.findFirst.mockResolvedValue({ id: "c2" });
    expect(await savePendingContact("t1", "l1", "u1")).toEqual({ personId: "p5", companyId: "c2", personCreated: false, companyCreated: false });
    expect(m.prisma.company.create).not.toHaveBeenCalled();
    expect(m.prisma.person.create).not.toHaveBeenCalled();
  });
});
