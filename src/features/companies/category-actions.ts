"use server";

import { prisma } from "@/lib/prisma";
import { actionError, ownerScope, requireActionContext } from "@/lib/tenant";
import { logActivity, revalidateTenant } from "@/lib/crm";
import {
  MAX_CATEGORIES,
  MAX_CATEGORY_NAME,
  SUGGESTED_CATEGORIES,
  categoryTree,
  foldCategoryName,
  isCategoryColor,
  normalizeSelection,
  selectionLabel,
} from "./categories";
import { getCompanyCategories } from "./categories-server";

type Result<T = object> = ({ success: true } & T) | { error: string };

const cleanName = (raw: unknown) =>
  String(raw ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_CATEGORY_NAME);

/** Same-level names must be unique (case/accents-insensitive). */
async function nameTaken(tenantId: string, parentId: string | null, name: string, exceptId?: string) {
  const siblings = await prisma.companyCategory.findMany({ where: { tenantId, parentId }, select: { id: true, name: true } });
  return siblings.some((s) => s.id !== exceptId && foldCategoryName(s.name) === foldCategoryName(name));
}

export async function createCompanyCategory(
  tenantSlug: string,
  input: { name: string; parentId?: string | null; color?: string }
): Promise<Result<{ id: string }>> {
  try {
    const ctx = await requireActionContext(tenantSlug, { adminOnly: true });
    const tenantId = ctx.tenant.id;
    const name = cleanName(input.name);
    if (!name) return { error: "Escribe un nombre" };
    const parentId = input.parentId || null;
    if (parentId) {
      const parent = await prisma.companyCategory.findFirst({ where: { id: parentId, tenantId }, select: { parentId: true } });
      if (!parent) return { error: "Tipo no encontrado" };
      if (parent.parentId) return { error: "Solo se admiten dos niveles: tipo y subtipo" };
    }
    if ((await prisma.companyCategory.count({ where: { tenantId } })) >= MAX_CATEGORIES)
      return { error: `Máximo ${MAX_CATEGORIES} tipos y subtipos` };
    if (await nameTaken(tenantId, parentId, name)) return { error: `Ya existe «${name}»` };
    const last = await prisma.companyCategory.findFirst({ where: { tenantId, parentId }, orderBy: { position: "desc" }, select: { position: true } });
    const created = await prisma.companyCategory.create({
      data: { tenantId, parentId, name, color: isCategoryColor(input.color) ? input.color : "gray", position: (last?.position ?? -1) + 1 },
      select: { id: true },
    });
    revalidateTenant(tenantSlug);
    return { success: true, id: created.id };
  } catch (err) {
    return actionError(err, "No se pudo crear el tipo");
  }
}

export async function updateCompanyCategory(tenantSlug: string, id: string, input: { name?: string; color?: string }): Promise<Result> {
  try {
    const ctx = await requireActionContext(tenantSlug, { adminOnly: true });
    const cat = await prisma.companyCategory.findFirst({ where: { id, tenantId: ctx.tenant.id } });
    if (!cat) return { error: "Tipo no encontrado" };
    const data: { name?: string; color?: string } = {};
    if (input.name !== undefined) {
      const name = cleanName(input.name);
      if (!name) return { error: "Escribe un nombre" };
      if (await nameTaken(ctx.tenant.id, cat.parentId, name, cat.id)) return { error: `Ya existe «${name}»` };
      data.name = name;
    }
    if (input.color !== undefined) {
      if (!isCategoryColor(input.color)) return { error: "Color no válido" };
      data.color = input.color;
    }
    await prisma.companyCategory.update({ where: { id: cat.id }, data });
    revalidateTenant(tenantSlug);
    return { success: true };
  } catch (err) {
    return actionError(err, "No se pudo guardar el tipo");
  }
}

/** Deletes a type (and its subtypes) or a subtype. Companies keep existing; they just lose the tag. */
export async function deleteCompanyCategory(tenantSlug: string, id: string): Promise<Result> {
  try {
    const ctx = await requireActionContext(tenantSlug, { adminOnly: true });
    const { count } = await prisma.companyCategory.deleteMany({ where: { id, tenantId: ctx.tenant.id } });
    if (!count) return { error: "Tipo no encontrado" };
    revalidateTenant(tenantSlug);
    return { success: true };
  } catch (err) {
    return actionError(err, "No se pudo eliminar el tipo");
  }
}

/** Moves a type/subtype one place up or down among its siblings. */
export async function moveCompanyCategory(tenantSlug: string, id: string, direction: "up" | "down"): Promise<Result> {
  try {
    const ctx = await requireActionContext(tenantSlug, { adminOnly: true });
    const cat = await prisma.companyCategory.findFirst({ where: { id, tenantId: ctx.tenant.id }, select: { parentId: true } });
    if (!cat) return { error: "Tipo no encontrado" };
    const siblings = await prisma.companyCategory.findMany({
      where: { tenantId: ctx.tenant.id, parentId: cat.parentId },
      orderBy: [{ position: "asc" }, { name: "asc" }],
      select: { id: true },
    });
    const i = siblings.findIndex((s) => s.id === id);
    const j = direction === "up" ? i - 1 : i + 1;
    if (i < 0 || j < 0 || j >= siblings.length) return { success: true };
    [siblings[i], siblings[j]] = [siblings[j], siblings[i]];
    await prisma.$transaction(siblings.map((s, position) => prisma.companyCategory.update({ where: { id: s.id }, data: { position } })));
    revalidateTenant(tenantSlug);
    return { success: true };
  } catch (err) {
    return actionError(err, "No se pudo reordenar");
  }
}

/** Starter types for an empty workspace. */
export async function addSuggestedCompanyCategories(tenantSlug: string): Promise<Result> {
  try {
    const ctx = await requireActionContext(tenantSlug, { adminOnly: true });
    const existing = await prisma.companyCategory.findMany({ where: { tenantId: ctx.tenant.id, parentId: null }, select: { name: true } });
    const taken = new Set(existing.map((e) => foldCategoryName(e.name)));
    const toAdd = SUGGESTED_CATEGORIES.filter((s) => !taken.has(foldCategoryName(s.name)));
    await prisma.companyCategory.createMany({
      data: toAdd.map((s, i) => ({ tenantId: ctx.tenant.id, name: s.name, color: s.color, position: existing.length + i })),
    });
    revalidateTenant(tenantSlug);
    return { success: true };
  } catch (err) {
    return actionError(err, "No se pudieron añadir los tipos");
  }
}

/** Replaces a company's types/subtypes (a subtype brings its type along). */
export async function setCompanyCategories(tenantSlug: string, companyId: string, ids: string[]): Promise<Result<{ ids: string[] }>> {
  try {
    const ctx = await requireActionContext(tenantSlug, { section: "companies", operation: "edit" });
    if (!Array.isArray(ids) || ids.length > MAX_CATEGORIES) return { error: "Selección no válida" };
    const company = await prisma.company.findFirst({
      where: { id: companyId, tenantId: ctx.tenant.id, ...ownerScope(ctx) },
      select: { id: true, categories: { select: { id: true } } },
    });
    if (!company) return { error: "Empresa no encontrada" };

    const cats = await getCompanyCategories(ctx.tenant.id);
    const next = normalizeSelection(cats, ids.map(String));
    const before = company.categories.map((c) => c.id);
    const same = before.length === next.length && next.every((id) => before.includes(id));
    if (same) return { success: true, ids: next };

    await prisma.company.update({ where: { id: company.id }, data: { categories: { set: next.map((id) => ({ id })) } } });
    const label = selectionLabel(categoryTree(cats), next);
    await logActivity({
      tenantId: ctx.tenant.id,
      entityType: "COMPANY",
      entityId: company.id,
      type: "UPDATED",
      actorId: ctx.userId,
      summary: label ? `cambió tipo a ${label}` : "quitó el tipo",
      data: { field: "categories", ids: next },
    });
    revalidateTenant(tenantSlug);
    return { success: true, ids: next };
  } catch (err) {
    return actionError(err, "No se pudo guardar el tipo");
  }
}
