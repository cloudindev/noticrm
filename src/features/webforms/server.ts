import "server-only";
import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { logActivity, logoFromWebsite } from "@/lib/crm";
import { stageProbability } from "@/features/leads/constants";
import { contactName, leadNotes, type WebFormSubmission } from "./parse";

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

const fill = <T,>(current: T | null | undefined, incoming: T | null) => (current ? undefined : incoming ?? undefined);

/**
 * Creates (or reuses) the contact and company and always creates a new lead with source "Web".
 * Contacts are matched by email (case-insensitive), then by phone; companies by name.
 */
export async function ingestWebForm(endpoint: { id: string; tenantId: string; ownerId: string | null }, s: WebFormSubmission, origin: string | null) {
  const tenantId = endpoint.tenantId;
  const ownerId = await resolveOwner(tenantId, endpoint.ownerId);
  const { name, lastName } = contactName(s);

  // Company
  let companyId: string | null = null;
  let companyCreated = false;
  if (s.company) {
    const companyName = s.company.slice(0, 200);
    const existing = await prisma.company.findFirst({
      where: { tenantId, name: { equals: companyName, mode: "insensitive" } },
      select: { id: true },
    });
    if (existing) companyId = existing.id;
    else {
      const c = await prisma.company.create({
        data: {
          tenantId,
          ownerId,
          name: companyName,
          website: s.website,
          logoUrl: logoFromWebsite(s.website),
          addressCity: s.city,
        },
        select: { id: true },
      });
      companyId = c.id;
      companyCreated = true;
    }
  }

  // Contact
  const match = s.email
    ? await prisma.person.findFirst({ where: { tenantId, email: { equals: s.email, mode: "insensitive" } }, orderBy: { createdAt: "asc" } })
    : s.phone
      ? await prisma.person.findFirst({ where: { tenantId, phone: s.phone }, orderBy: { createdAt: "asc" } })
      : null;
  let personId: string;
  let personCreated = false;
  if (match) {
    personId = match.id;
    const data = {
      phone: fill(match.phone, s.phone),
      email: fill(match.email, s.email),
      jobTitle: fill(match.jobTitle, s.jobTitle),
      city: fill(match.city, s.city),
      companyId: fill(match.companyId, companyId),
    };
    if (Object.values(data).some((v) => v !== undefined)) await prisma.person.update({ where: { id: match.id }, data });
    if (!companyId && match.companyId) companyId = match.companyId;
  } else {
    const p = await prisma.person.create({
      data: { tenantId, ownerId, companyId, name, lastName, email: s.email, phone: s.phone, jobTitle: s.jobTitle, city: s.city },
      select: { id: true },
    });
    personId = p.id;
    personCreated = true;
  }

  // Lead (always new: each submission is a new request)
  const who = s.company ?? [name, lastName].filter(Boolean).join(" ");
  const lead = await prisma.lead.create({
    data: {
      tenantId,
      ownerId,
      companyId,
      personId,
      name: (s.subject ? `${s.subject} · ${who}` : `Formulario web · ${who}`).slice(0, 200),
      status: "PROSPECTING",
      source: "Web",
      probability: stageProbability("PROSPECTING"),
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
  if (personCreated) await logActivity({ tenantId, entityType: "PERSON", entityId: personId, type: "CREATED", summary: `creó el contacto ${via}` });
  else await logActivity({ tenantId, entityType: "PERSON", entityId: personId, type: "LINKED", summary: `vinculó una nueva oportunidad ${via}` });
  if (companyId) {
    await logActivity({
      tenantId,
      entityType: "COMPANY",
      entityId: companyId,
      type: companyCreated ? "CREATED" : "LINKED",
      summary: companyCreated ? `creó la empresa ${via}` : `vinculó una nueva oportunidad ${via}`,
    });
  }

  return { leadId: lead.id, personId, companyId, personCreated, companyCreated };
}
