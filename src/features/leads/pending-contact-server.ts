import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { logActivity, logoFromWebsite } from "@/lib/crm";
import { hasPendingPerson, parsePendingContact, pendingContactName } from "./pending-contact";

/**
 * Saves an opportunity's pending web form data: first the company (reusing one with the same
 * name), then the person (reusing one with the same email, then phone), and links both to the
 * opportunity. Parts the opportunity already has (linked by hand meanwhile) are skipped.
 * Called when the opportunity is won, or when a user saves them by hand. No-op when nothing is pending.
 */
export async function savePendingContact(tenantId: string, leadId: string, actorId: string | null) {
  const lead = await prisma.lead.findFirst({
    where: { id: leadId, tenantId },
    select: { id: true, name: true, personId: true, companyId: true, ownerId: true, pendingContact: true },
  });
  if (!lead || lead.pendingContact == null) return null;
  const pc = parsePendingContact(lead.pendingContact);
  const wantCompany = Boolean(pc?.company) && !lead.companyId;
  const wantPerson = Boolean(pc && hasPendingPerson(pc)) && !lead.personId;
  if (!pc || (!wantCompany && !wantPerson)) {
    await prisma.lead.update({ where: { id: lead.id }, data: { pendingContact: Prisma.DbNull } });
    return null;
  }

  // Company
  let companyId = lead.companyId;
  let companyCreated = false;
  if (wantCompany) {
    const name = pc.company!.slice(0, 200);
    const existing = await prisma.company.findFirst({ where: { tenantId, name: { equals: name, mode: "insensitive" } }, select: { id: true } });
    if (existing) companyId = existing.id;
    else {
      const c = await prisma.company.create({
        data: { tenantId, ownerId: lead.ownerId, name, website: pc.website, logoUrl: logoFromWebsite(pc.website), addressCity: pc.city },
        select: { id: true },
      });
      companyId = c.id;
      companyCreated = true;
    }
  }

  // Person
  let personId = lead.personId;
  let personCreated = false;
  let who = "";
  if (wantPerson) {
    const match = pc.email
      ? await prisma.person.findFirst({ where: { tenantId, email: { equals: pc.email, mode: "insensitive" } }, orderBy: { createdAt: "asc" } })
      : pc.phone
        ? await prisma.person.findFirst({ where: { tenantId, phone: pc.phone }, orderBy: { createdAt: "asc" } })
        : null;
    // Person.name is required: fall back to the surname, then the email/phone.
    const name = pc.name ?? pc.lastName ?? pendingContactName(pc);
    const person =
      match ??
      (await prisma.person.create({
        data: {
          tenantId,
          ownerId: lead.ownerId,
          companyId,
          name: name.slice(0, 200),
          lastName: pc.name ? pc.lastName : null,
          email: pc.email,
          phone: pc.phone,
          jobTitle: pc.jobTitle,
          city: pc.city,
        },
        select: { id: true, name: true, lastName: true },
      }));
    personId = person.id;
    personCreated = !match;
    who = [person.name, person.lastName].filter(Boolean).join(" ");
  }

  await prisma.lead.update({ where: { id: lead.id }, data: { companyId, personId, pendingContact: Prisma.DbNull } });

  const from = `desde la oportunidad ${lead.name}`;
  if (wantCompany && companyId) {
    if (companyCreated) await logActivity({ tenantId, entityType: "COMPANY", entityId: companyId, type: "CREATED", actorId, summary: `creó la empresa ${from}`, data: { leadId: lead.id } });
    await logActivity({ tenantId, entityType: "COMPANY", entityId: companyId, type: "LINKED", actorId, summary: `vinculó la oportunidad ${lead.name}`, data: { leadId: lead.id } });
  }
  if (wantPerson && personId) {
    if (personCreated) {
      await logActivity({ tenantId, entityType: "PERSON", entityId: personId, type: "CREATED", actorId, summary: `creó el contacto ${from}`, data: { leadId: lead.id } });
      if (companyId)
        await logActivity({ tenantId, entityType: "COMPANY", entityId: companyId, type: "LINKED", actorId, summary: `añadió a ${who} como contacto`, data: { personId } });
    } else {
      await logActivity({ tenantId, entityType: "PERSON", entityId: personId, type: "LINKED", actorId, summary: `vinculó la oportunidad ${lead.name}`, data: { leadId: lead.id } });
    }
  }
  const saved = [wantCompany && `la empresa ${pc.company}`, wantPerson && `a ${who} como contacto`].filter(Boolean).join(" y ");
  await logActivity({ tenantId, entityType: "LEAD", entityId: lead.id, type: "LINKED", actorId, summary: `guardó ${saved}`, data: { personId, companyId } });
  return { personId, companyId, personCreated, companyCreated };
}
