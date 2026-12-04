"use server";

import { prisma } from "@/lib/prisma";
import { actionError, requireActionContext } from "@/lib/tenant";
import { EMAIL_RE, clean, logActivity, logoFromWebsite, revalidateTenant } from "@/lib/crm";
import { deleteRecord, updateRecordField } from "@/features/records/actions";
import { normalizeSelection } from "./categories";
import { getCompanyCategories } from "./categories-server";

/** `categoryIds` form field (JSON array) → ids of this workspace's types, with each subtype's parent. */
async function categoryIdsFrom(tenantId: string, raw: FormDataEntryValue | null) {
  if (typeof raw !== "string" || !raw) return [];
  let ids: unknown;
  try {
    ids = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(ids) || !ids.length) return [];
  return normalizeSelection(await getCompanyCategories(tenantId), ids.slice(0, 200).map(String));
}

export async function createCompany(tenantSlug: string, formData: FormData) {
  try {
    const ctx = await requireActionContext(tenantSlug, { section: "companies", operation: "create" });

    const f = (k: string) => clean(formData.get(k));
    const entityType = f("entityType") === "INDIVIDUAL" ? "INDIVIDUAL" : "COMPANY";
    const useSameAddress = formData.get("useSameAddress") !== "false";
    const individualName = [f("firstName"), f("lastName"), f("secondLastName")].filter(Boolean).join(" ");
    const name = f("name") || f("legalName") || individualName;
    if (!name) return { error: "El nombre es obligatorio" };

    const email = f("email");
    if (email && !EMAIL_RE.test(email)) return { error: "Email no válido" };
    const website = f("website");
    const categoryIds = await categoryIdsFrom(ctx.tenant.id, formData.get("categoryIds"));

    const company = await prisma.company.create({
      data: {
        tenantId: ctx.tenant.id,
        ownerId: ctx.userId,
        name,
        entityType,
        legalName: f("legalName"),
        taxId: f("taxId"),
        firstName: f("firstName"),
        lastName: f("lastName"),
        secondLastName: f("secondLastName"),
        email: email?.toLowerCase() ?? null,
        phone: f("phone"),
        website: website ? (/^https?:\/\//i.test(website) ? website : `https://${website}`) : null,
        logoUrl: f("logoUrl") || logoFromWebsite(website),
        sector: f("sector"),
        status: f("status") || "ACTIVE",
        address: f("address"),
        addressCity: f("addressCity"),
        addressProvince: f("addressProvince"),
        addressZip: f("addressZip"),
        addressCountry: f("addressCountry") || "España",
        useSameAddress,
        opAddress: useSameAddress ? null : f("opAddress"),
        opAddressCity: useSameAddress ? null : f("opAddressCity"),
        opAddressProvince: useSameAddress ? null : f("opAddressProvince"),
        opAddressZip: useSameAddress ? null : f("opAddressZip"),
        opAddressCountry: useSameAddress ? null : f("opAddressCountry"),
        ...(categoryIds.length ? { categories: { connect: categoryIds.map((id) => ({ id })) } } : {}),
      },
    });

    await logActivity({
      tenantId: ctx.tenant.id,
      entityType: "COMPANY",
      entityId: company.id,
      type: "CREATED",
      actorId: ctx.userId,
      summary: "creó la empresa",
    });
    revalidateTenant(tenantSlug);
    return { success: true, companyId: company.id };
  } catch (err) {
    return actionError(err, "No se pudo crear la empresa");
  }
}

export async function deleteCompany(tenantSlug: string, companyId: string) {
  return deleteRecord(tenantSlug, "COMPANY", companyId);
}

/** Updates several whitelisted fields at once (used by older forms). */
export async function updateCompany(tenantSlug: string, companyId: string, data: Record<string, unknown>) {
  for (const [field, value] of Object.entries(data)) {
    const res = await updateRecordField(tenantSlug, "COMPANY", companyId, field, value);
    if ("error" in res) return res;
  }
  return { success: true };
}
