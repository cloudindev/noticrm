import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { isEntityType, personName, type EntityType } from "@/lib/crm";

export type MemberItem = { id: string; name: string; email: string; initials: string; avatar: string };

import { initialsOf } from "@/lib/initials";
export { initialsOf };

export async function getMembers(tenantId: string): Promise<MemberItem[]> {
  const rows = await prisma.membership.findMany({
    where: { tenantId },
    include: { user: { select: { id: true, name: true, email: true, image: true } } },
    orderBy: { createdAt: "asc" },
  });
  return rows.map(({ user }) => {
    const name = user.name || user.email || "Usuario";
    return { id: user.id, name, email: user.email ?? "", initials: initialsOf(name), avatar: user.image ?? "" };
  });
}

/** Resolves display names for a batch of (type, id) record references. */
export async function resolveRecordNames(tenantId: string, refs: { type: string | null; id: string | null }[]) {
  const ids: Record<EntityType, Set<string>> = { COMPANY: new Set(), PERSON: new Set(), LEAD: new Set() };
  for (const r of refs) if (r.type && r.id && isEntityType(r.type)) ids[r.type].add(r.id);
  const [companies, people, leads] = await Promise.all([
    ids.COMPANY.size
      ? prisma.company.findMany({ where: { tenantId, id: { in: [...ids.COMPANY] } }, select: { id: true, name: true } })
      : [],
    ids.PERSON.size
      ? prisma.person.findMany({ where: { tenantId, id: { in: [...ids.PERSON] } }, select: { id: true, name: true, lastName: true } })
      : [],
    ids.LEAD.size
      ? prisma.lead.findMany({ where: { tenantId, id: { in: [...ids.LEAD] } }, select: { id: true, name: true } })
      : [],
  ]);
  const map = new Map<string, string>();
  companies.forEach((c) => map.set(`COMPANY:${c.id}`, c.name));
  people.forEach((p) => map.set(`PERSON:${p.id}`, personName(p)));
  leads.forEach((l) => map.set(`LEAD:${l.id}`, l.name));
  return (type: string | null, id: string | null) => (type && id ? map.get(`${type}:${id}`) ?? null : null);
}

export type TaskDTO = {
  id: string;
  title: string;
  completed: boolean;
  dueDate: string | null;
  createdAt: string;
  assignee: { id: string; name: string; initials: string; avatar: string } | null;
  record: { type: EntityType; id: string; name: string } | null;
};

export async function getTasks(tenantId: string, where: Prisma.TaskWhereInput = {}, take?: number): Promise<TaskDTO[]> {
  const tasks = await prisma.task.findMany({
    where: { tenantId, ...where },
    include: { assignee: { select: { id: true, name: true, email: true, image: true } } },
    orderBy: [{ dueDate: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }],
    take,
  });
  const nameOf = await resolveRecordNames(
    tenantId,
    tasks.map((t) => ({ type: t.relatedEntityType, id: t.relatedEntityId }))
  );
  return tasks.map((t) => {
    const recordName = nameOf(t.relatedEntityType, t.relatedEntityId);
    const assigneeName = t.assignee ? t.assignee.name || t.assignee.email || "Usuario" : null;
    return {
      id: t.id,
      title: t.title,
      completed: t.status === "COMPLETED",
      dueDate: t.dueDate?.toISOString() ?? null,
      createdAt: t.createdAt.toISOString(),
      assignee: t.assignee
        ? { id: t.assignee.id, name: assigneeName!, initials: initialsOf(assigneeName!), avatar: t.assignee.image ?? "" }
        : null,
      record:
        recordName && t.relatedEntityType && t.relatedEntityId && isEntityType(t.relatedEntityType)
          ? { type: t.relatedEntityType, id: t.relatedEntityId, name: recordName }
          : null,
    };
  });
}

export type ActivityDTO = {
  id: string;
  type: string;
  summary: string;
  createdAt: string;
  actorName: string | null;
  entityType: string;
  entityId: string;
  data: unknown;
};

export async function getActivities(tenantId: string, where: Prisma.ActivityWhereInput, take = 50): Promise<ActivityDTO[]> {
  const rows = await prisma.activity.findMany({
    where: { tenantId, ...where },
    include: { actor: { select: { name: true, email: true } } },
    orderBy: { createdAt: "desc" },
    take,
  });
  return rows.map((a) => ({
    id: a.id,
    type: a.type,
    summary: a.summary,
    createdAt: a.createdAt.toISOString(),
    actorName: a.actor?.name || a.actor?.email || null,
    entityType: a.entityType,
    entityId: a.entityId,
    data: a.data,
  }));
}

export type NoteDTO = { id: string; content: string; createdAt: string; authorName: string | null; authorId: string | null };

export async function getNotes(tenantId: string, entityType: EntityType, entityId: string): Promise<NoteDTO[]> {
  const rows = await prisma.note.findMany({
    where: { tenantId, entityType, entityId },
    include: { author: { select: { name: true, email: true } } },
    orderBy: { createdAt: "desc" },
  });
  return rows.map((n) => ({
    id: n.id,
    content: n.content,
    createdAt: n.createdAt.toISOString(),
    authorName: n.author?.name || n.author?.email || null,
    authorId: n.authorId,
  }));
}
