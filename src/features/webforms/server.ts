import "server-only";
import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/crm";
import { stageProbability } from "@/features/leads/constants";
import { contactName, leadNotes, type WebFormSubmission } from "./parse";
import type { PendingContact } from "@/features/leads/pending-contact";

export const CF7_MODULE = "cf7";

export const isCf7Installed = (tenant: { modules: string[] }) => tenant.modules.includes(CF7_MODULE);

export const newWebFormToken = () => randomBytes(32).toString("base64url");

/** Public URL the website posts to (`origin` = the app's own origin, e.g. https://www.noticrm.com). */
export function cf7EndpointUrl(token: string, origin: string) {
  return `${origin.replace(/\/+$/, "")}/api/inbound/cf7/${token}`;
}

/** The tenant's CF7 endpoint, created on first use (install). */
export async function ensureCf7Endpoint(tenantId: string) {
  return prisma.webFormEndpoint.upsert({
    where: { tenantId_provider: { tenantId, provider: CF7_MODULE } },
    update: {},
    create: { tenantId, provider: CF7_MODULE, token: newWebFormToken() },
  });
}

export const getCf7Endpoint = (tenantId: string) =>
  prisma.webFormEndpoint.findUnique({ where: { tenantId_provider: { tenantId, provider: CF7_MODULE } } });

/** Configured owner if they're still a member; otherwise the workspace owner (or any admin). */
async function resolveOwner(tenantId: string, preferred: string | null) {
  if (preferred) {
    const m = await prisma.membership.findFirst({ where: { tenantId, userId: preferred }, select: { userId: true } });
    if (m) return m.userId;
  }
  const fallback = await prisma.membership.findFirst({
    where: { tenantId, role: { in: ["OWNER", "ADMIN"] } },
    orderBy: [{ role: "asc" }, { createdAt: "asc" }], // enum order: OWNER before ADMIN
    select: { userId: true },
  });
  return fallback?.userId ?? null;
}

/**
 * Always creates a new lead with source "Web", stage "Lead". An existing contact (email,
 * case-insensitive, then phone) and an existing company (same name) are linked as they are. A new
 * submitter or company is not saved yet: the details stay on the lead (`pendingContact`) and become
 * a Person / Company only when the opportunity is won.
 */
export async function ingestWebForm(endpoint: { id: string; tenantId: string; ownerId: string | null }, s: WebFormSubmission, origin: string | null) {
  const tenantId = endpoint.tenantId;
  const ownerId = await resolveOwner(tenantId, endpoint.ownerId);
  const { name, lastName } = contactName(s);

  // Company: linked only if it already exists.
  const companyName = s.company?.slice(0, 200) ?? null;
  const existingCompany = companyName
    ? await prisma.company.findFirst({ where: { tenantId, name: { equals: companyName, mode: "insensitive" } }, select: { id: true } })
    : null;
  let companyId = existingCompany?.id ?? null;

  // Contact: linked only if it already exists (same email, then phone).
  const match = s.email
    ? await prisma.person.findFirst({ where: { tenantId, email: { equals: s.email, mode: "insensitive" } }, orderBy: { createdAt: "asc" } })
    : s.phone
      ? await prisma.person.findFirst({ where: { tenantId, phone: s.phone }, orderBy: { createdAt: "asc" } })
      : null;
  const personId = match?.id ?? null;
  if (!companyId && match?.companyId) companyId = match.companyId;

  // Whatever doesn't exist yet waits on the opportunity until it is won.
  const pendingPerson = !match;
  const pendingCompany = Boolean(companyName) && !companyId;
  const pendingContact: PendingContact | null =
    pendingPerson || pendingCompany
      ? {
          ...(pendingPerson
            ? { name, lastName, email: s.email, phone: s.phone, jobTitle: s.jobTitle }
            : { name: null, lastName: null, email: null, phone: null, jobTitle: null }),
          city: s.city,
          company: pendingCompany ? companyName : null,
          website: pendingCompany ? s.website : null,
        }
      : null;

  // Lead (always new: each submission is a new request)
  const who = s.company ?? [name, lastName].filter(Boolean).join(" ");
  const lead = await prisma.lead.create({
    data: {
      tenantId,
      ownerId,
      companyId,
      personId,
      pendingContact: pendingContact ?? undefined,
      name: (s.subject ? `${s.subject} · ${who}` : `Formulario web · ${who}`).slice(0, 200),
      status: "LEAD",
      source: "Web",
      probability: stageProbability("LEAD"),
      notes: leadNotes(s, origin),
    },
    select: { id: true },
  });

  await prisma.webFormEndpoint.update({
    where: { id: endpoint.id },
    data: { receivedCount: { increment: 1 }, lastReceivedAt: new Date() },
  });

  const via = "desde un formulario web";
  await logActivity({ tenantId, entityType: "LEAD", entityId: lead.id, type: "CREATED", summary: `creó la oportunidad ${via}` });
  if (personId) await logActivity({ tenantId, entityType: "PERSON", entityId: personId, type: "LINKED", summary: `vinculó una nueva oportunidad ${via}` });
  if (companyId) await logActivity({ tenantId, entityType: "COMPANY", entityId: companyId, type: "LINKED", summary: `vinculó una nueva oportunidad ${via}` });

  return { leadId: lead.id, personId, companyId };
}
