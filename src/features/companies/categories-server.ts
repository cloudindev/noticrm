import "server-only";
import { prisma } from "@/lib/prisma";
import type { CategoryDTO } from "./categories";

const select = { id: true, name: true, color: true, parentId: true, position: true } as const;

/** All the workspace's company types and subtypes (flat; build the tree with `categoryTree`). */
export function getCompanyCategories(tenantId: string): Promise<CategoryDTO[]> {
  return prisma.companyCategory.findMany({ where: { tenantId }, select, orderBy: [{ position: "asc" }, { name: "asc" }] });
}
