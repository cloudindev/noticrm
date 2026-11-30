import React from "react";
import { Building, Building2, Download, Target, Users } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { canAccess, isAdmin, ownerScope, permissionsFor, requirePageContext } from "@/lib/tenant";
import { WorkspaceDeleteZone } from "@/features/settings/components/workspace-delete-zone";
import { GeneralSettingsForm } from "@/features/settings/components/general-settings-form";
import { WorkspaceLogoUpload } from "@/features/settings/components/workspace-logo-upload";
import { SettingsPage } from "@/features/settings/components/settings-page";

export const metadata = { title: "General | Ajustes | NotiCRM" };

export default async function GeneralSettingsPage({ params }: { params: Promise<{ tenantSlug: string }> }) {
  const { tenantSlug } = await params;
  const ctx = await requirePageContext(tenantSlug);
  const m = ctx.membership;
  const admin = isAdmin(m);
  const canExport = permissionsFor(m).canExport;
  const tenantId = ctx.tenant.id;
  const scope = ownerScope(ctx);

  const exportsList = canExport
    ? (
        await Promise.all([
          canAccess(m, "companies")
            ? prisma.company.count({ where: { tenantId, ...scope } }).then((n) => ({ entity: "companies", label: "Empresas", icon: <Building2 size={15} />, count: n }))
            : null,
          canAccess(m, "people")
            ? prisma.person.count({ where: { tenantId, ...scope } }).then((n) => ({ entity: "people", label: "Personas", icon: <Users size={15} />, count: n }))
            : null,
          canAccess(m, "leads")
            ? prisma.lead.count({ where: { tenantId, ...scope } }).then((n) => ({ entity: "leads", label: "Oportunidades", icon: <Target size={15} />, count: n }))
            : null,
        ])
      ).filter((x) => x !== null)
    : [];

  return (
    <SettingsPage icon={<Building size={16} />} title="General" description="Ajustes del espacio de trabajo actual.">
      <WorkspaceLogoUpload currentLogoUrl={ctx.tenant.logoUrl} workspaceName={ctx.tenant.name} tenantSlug={tenantSlug} canEdit={admin} />
      <GeneralSettingsForm tenantSlug={tenantSlug} initialName={ctx.tenant.name} canEdit={admin} />

      <div className="my-10 h-px bg-border/40" />

      <section className="mb-10">
        <h2 className="text-sm font-semibold mb-1">Exportar datos</h2>
        <p className="text-sm text-muted-foreground mb-4">
          Descarga tus registros en CSV (UTF-8), compatible con Excel, Google Sheets y la importación de NotiCRM.
        </p>
        {canExport ? (
          <ul className="rounded-xl border border-border/60 divide-y divide-border/40">
            {exportsList.map((x) => (
              <li key={x.entity} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="flex items-center gap-2.5 text-[13px] min-w-0">
                  <span className="text-muted-foreground">{x.icon}</span>
                  <span className="font-medium">{x.label}</span>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {x.count} {x.count === 1 ? "registro" : "registros"}
                  </span>
                </div>
                <a
                  href={`/api/export/${x.entity}?slug=${encodeURIComponent(tenantSlug)}`}
                  download
                  className="inline-flex items-center gap-1.5 h-7 rounded-md border border-border/60 px-2.5 text-xs font-medium hover:bg-muted/50 transition-colors shrink-0"
                >
                  <Download size={13} /> Descargar CSV
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-xl border border-border/60 px-4 py-3 text-[13px] text-muted-foreground">
            No tienes permiso para exportar datos. Pide a un administrador que te lo conceda.
          </p>
        )}
      </section>

      {m.role === "OWNER" && (
        <>
          <div className="my-10 h-px bg-border/40" />
          <WorkspaceDeleteZone tenantSlug={tenantSlug} workspaceName={ctx.tenant.name} />
        </>
      )}
    </SettingsPage>
  );
}
