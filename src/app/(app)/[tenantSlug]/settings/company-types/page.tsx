import React from "react";
import { Shapes } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { isAdmin, requirePageContext } from "@/lib/tenant";
import { SettingsPage } from "@/features/settings/components/settings-page";
import { CompanyTypesManager } from "@/features/companies/components/company-types-manager";

export const metadata = { title: "Tipos de empresa | Ajustes | NotiCRM" };

export default async function CompanyTypesSettingsPage({ params }: { params: Promise<{ tenantSlug: string }> }) {
  const { tenantSlug } = await params;
  const ctx = await requirePageContext(tenantSlug);
  const admin = isAdmin(ctx.membership);

  const rows = await prisma.companyCategory.findMany({
    where: { tenantId: ctx.tenant.id },
    orderBy: [{ position: "asc" }, { name: "asc" }],
    select: { id: true, name: true, color: true, parentId: true, position: true, _count: { select: { companies: true } } },
  });

  return (
    <SettingsPage
      icon={<Shapes size={16} />}
      title="Tipos de empresa"
      description={
        admin
          ? "Clasifica tus empresas por tipo (Cliente, Proveedor, Marca…) y subtipo (Tiendas, Arquitectos…). Una empresa puede tener varios."
          : "Los tipos y subtipos con los que se clasifican las empresas. Solo los administradores pueden cambiarlos."
      }
    >
      <CompanyTypesManager
        tenantSlug={tenantSlug}
        canManage={admin}
        categories={rows.map(({ _count, ...c }) => ({ ...c, count: _count.companies }))}
      />
    </SettingsPage>
  );
}
