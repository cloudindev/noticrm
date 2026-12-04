"use client";

import React, { useCallback, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, Calendar, Globe, Hash, MapPin, Text, User, Users, Target, Euro, Tag, Factory } from "lucide-react";
import { RecordTable, type Column } from "@/features/records/components/record-table";
import { COMPANY_STATUS } from "@/features/records/fields";
import { formatMoney } from "@/lib/crm-client";
import type { Permissions } from "@/lib/tenant";
import { CompanyCreatorModal } from "./company-creator-modal";
import { CategoryChips } from "./company-categories";
import { categoryTree, selectionFilterValues, selectionLabel, type CategoryDTO } from "../categories";
import { Shapes } from "lucide-react";

export type CompanyRow = {
  id: string;
  name: string;
  logoUrl: string | null;
  entityType: string;
  description: string | null;
  status: string;
  categoryIds: string[];
  sector: string | null;
  website: string | null;
  country: string | null;
  city: string | null;
  foundationYear: number | null;
  employeeCount: string | null;
  owner: string | null;
  peopleCount: number;
  openLeads: number;
  pipeline: number;
  createdAt: string;
};

export function CompanyLogo({ name, logoUrl, size = 20 }: { name: string; logoUrl: string | null; size?: number }) {
  const [broken, setBroken] = useState(false);
  // The image may fail before hydration (onError never fires then): check when the node attaches.
  // Keyed by logoUrl below so a new URL re-attaches the node and is checked again.
  const checkLoaded = useCallback((img: HTMLImageElement | null) => {
    if (img && img.complete && img.naturalWidth === 0) setBroken(true);
  }, []);
  if (logoUrl && !broken)
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        key={logoUrl}
        ref={checkLoaded}
        src={logoUrl}
        alt=""
        width={size}
        height={size}
        onError={() => setBroken(true)}
        className="rounded-[5px] object-cover shrink-0 border border-border/40 bg-white"
        style={{ width: size, height: size }}
      />
    );
  return (
    <span
      className="flex items-center justify-center rounded-[5px] bg-[#2f6bff]/10 text-[#2f6bff] font-semibold shrink-0"
      style={{ width: size, height: size, fontSize: size * 0.5 }}
    >
      {name.charAt(0).toUpperCase()}
    </span>
  );
}

const statusLabel = (s: string) => COMPANY_STATUS.find((x) => x.value === s)?.label ?? s;

export function CompaniesClient({
  rows,
  tenantSlug,
  permissions,
  categories,
}: {
  rows: CompanyRow[];
  tenantSlug: string;
  permissions: Permissions;
  categories: CategoryDTO[];
}) {
  const router = useRouter();
  const [creatorOpen, setCreatorOpen] = useState(false);
  const tree = useMemo(() => categoryTree(categories), [categories]);

  const columns: Column<CompanyRow>[] = [
    {
      key: "name",
      label: "Empresa",
      icon: <Building2 size={13} />,
      width: 240,
      value: (r) => r.name,
      render: (r) => (
        <span className="flex items-center gap-2.5 min-w-0">
          <CompanyLogo name={r.name} logoUrl={r.logoUrl} />
          <span className="truncate">{r.name}</span>
        </span>
      ),
    },
    {
      key: "categories",
      label: "Tipo",
      icon: <Shapes size={13} />,
      width: 220,
      filter: "select",
      value: (r) => selectionLabel(tree, r.categoryIds) || null,
      filterValues: (r) => selectionFilterValues(tree, r.categoryIds),
      render: (r) =>
        r.categoryIds.length ? <CategoryChips tree={tree} ids={r.categoryIds} className="flex-nowrap overflow-hidden" /> : <span className="text-muted-foreground/40">—</span>,
    },
    { key: "description", label: "Descripción", icon: <Text size={13} />, width: 300, value: (r) => r.description },
    {
      key: "status",
      label: "Estado",
      icon: <Tag size={13} />,
      width: 130,
      filter: "select",
      value: (r) => statusLabel(r.status),
      render: (r) => (
        <span className="inline-flex rounded-md bg-muted px-1.5 py-0.5 text-xs font-medium border border-border/50">{statusLabel(r.status)}</span>
      ),
    },
    { key: "sector", label: "Sector", icon: <Factory size={13} />, width: 150, filter: "select", value: (r) => r.sector },
    {
      key: "website",
      label: "Web",
      icon: <Globe size={13} />,
      width: 180,
      value: (r) => r.website?.replace(/^https?:\/\//, "").replace(/\/$/, "") ?? null,
      render: (r) =>
        r.website ? (
          <a
            href={r.website}
            target="_blank"
            rel="noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="text-[#2f6bff] hover:underline"
          >
            {r.website.replace(/^https?:\/\//, "").replace(/\/$/, "")}
          </a>
        ) : (
          <span className="text-muted-foreground/40">—</span>
        ),
    },
    { key: "country", label: "País", icon: <MapPin size={13} />, width: 140, filter: "select", value: (r) => r.country },
    { key: "city", label: "Ciudad", icon: <MapPin size={13} />, width: 130, filter: "select", value: (r) => r.city },
    { key: "foundationYear", label: "Fundación", icon: <Calendar size={13} />, width: 110, align: "right", value: (r) => r.foundationYear },
    { key: "employeeCount", label: "Empleados", icon: <Users size={13} />, width: 110, filter: "select", value: (r) => r.employeeCount },
    { key: "owner", label: "Responsable", icon: <User size={13} />, width: 150, filter: "select", value: (r) => r.owner },
    { key: "peopleCount", label: "Contactos", icon: <Hash size={13} />, width: 100, align: "right", filter: "none", value: (r) => r.peopleCount },
    { key: "openLeads", label: "Oport. abiertas", icon: <Target size={13} />, width: 130, align: "right", filter: "none", value: (r) => r.openLeads },
    {
      key: "pipeline",
      label: "Pipeline",
      icon: <Euro size={13} />,
      width: 130,
      align: "right",
      filter: "none",
      value: (r) => r.pipeline,
      render: (r) => (r.pipeline ? formatMoney(r.pipeline) : <span className="text-muted-foreground/40">—</span>),
    },
    {
      key: "createdAt",
      label: "Creada",
      icon: <Calendar size={13} />,
      width: 120,
      filter: "none",
      hidden: true,
      value: (r) => r.createdAt.slice(0, 10),
    },
  ];

  return (
    <>
      <RecordTable
        tenantSlug={tenantSlug}
        entityType="COMPANY"
        title="Empresas"
        icon={
          <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#2f6bff] text-white">
            <Building2 size={14} strokeWidth={2.5} />
          </span>
        }
        rows={rows}
        columns={columns}
        rowHref={(r) => `/${tenantSlug}/companies/${r.id}`}
        onCreate={() => setCreatorOpen(true)}
        createLabel="Nueva empresa"
        canCreate={permissions.canCreate}
        canDelete={permissions.canDelete}
        canExport={permissions.canExport}
        exportName="empresas"
        emptyState={<EmptyState onCreate={permissions.canCreate ? () => setCreatorOpen(true) : undefined} />}
      />
      <CompanyCreatorModal
        open={creatorOpen}
        onOpenChange={setCreatorOpen}
        tenantSlug={tenantSlug}
        categories={categories}
        onSuccess={() => router.refresh()}
      />
    </>
  );
}

function EmptyState({ onCreate }: { onCreate?: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center h-full py-24 text-center">
      <div className="h-12 w-12 rounded-xl bg-[#2f6bff]/10 text-[#2f6bff] flex items-center justify-center mb-4">
        <Building2 size={22} />
      </div>
      <h3 className="font-semibold">Aún no hay empresas</h3>
      <p className="text-sm text-muted-foreground mt-1 max-w-sm">Crea tu primera empresa o importa un CSV con tus clientes actuales.</p>
      {onCreate && (
        <button type="button" onClick={onCreate} className="mt-4 text-sm font-medium text-[#2f6bff] hover:underline">
          Crear empresa
        </button>
      )}
    </div>
  );
}
