import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/crm";
import { parsePendingContact, pendingContactName } from "./pending-contact";

/**
 * Turns an opportunity's pending web contact into a Person (reusing one with the same email, then
 * phone) and links it as the opportunity's contact. No-op when there is nothing pending.
 * Called when the opportunity is won, or when a user saves the contact by hand.
 */
export async function savePendingContact(tenantId: string, leadId: string, actorId: string | null) {
  const lead = await prisma.lead.findFirst({
    where: { id: leadId, tenantId },
    select: { id: true, name: true, personId: true, companyId: true, ownerId: true, pendingContact: true },
  });
  const pc = parsePendingContact(lead?.pendingContact);
  if (!lead || lead.pendingContact == null) return null;
  // Someone already linked a contact by hand, or the data is unusable: just drop the pending data.
  if (!pc || lead.personId) {
    await prisma.lead.update({ where: { id: lead.id }, data: { pendingContact: Prisma.DbNull } });
    return null;
  }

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
        companyId: lead.companyId,
        name: name.slice(0, 200),
        lastName: pc.name ? pc.lastName : null,
        email: pc.email,
        phone: pc.phone,
        jobTitle: pc.jobTitle,
        city: pc.city,
      },
      select: { id: true, name: true, lastName: true, companyId: true },
    }));
  const created = !match;
  await prisma.lead.update({ where: { id: lead.id }, data: { personId: person.id, pendingContact: Prisma.DbNull } });

  const who = [person.name, person.lastName].filter(Boolean).join(" ");
  if (created) {
    await logActivity({ tenantId, entityType: "PERSON", entityId: person.id, type: "CREATED", actorId, summary: `creó el contacto desde la oportunidad ${lead.name}`, data: { leadId: lead.id } });
    if (lead.companyId)
      await logActivity({ tenantId, entityType: "COMPANY", entityId: lead.companyId, type: "LINKED", actorId, summary: `añadió a ${who} como contacto`, data: { personId: person.id } });
  } else {
    await logActivity({ tenantId, entityType: "PERSON", entityId: person.id, type: "LINKED", actorId, summary: `vinculó la oportunidad ${lead.name}`, data: { leadId: lead.id } });
  }
  await logActivity({ tenantId, entityType: "LEAD", entityId: lead.id, type: "LINKED", actorId, summary: `guardó a ${who} como contacto`, data: { personId: person.id } });
  return { personId: person.id, created };
}
