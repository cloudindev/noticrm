"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Briefcase, Building2, Calendar, Mail, MapPin, Phone, User, Users, Target } from "lucide-react";
import { RecordTable, type Column } from "@/features/records/components/record-table";
import { CompanyLogo } from "@/features/companies/components/companies-client";
import { initialsOf } from "@/lib/initials";
import type { Permissions } from "@/lib/tenant";
import { PersonCreatorModal } from "./person-creator-modal";

export type PersonRow = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  jobTitle: string | null;
  city: string | null;
  companyId: string | null;
  companyName: string | null;
  companyLogoUrl: string | null;
  owner: string | null;
  leads: number;
  createdAt: string;
};

interface Props {
  rows: PersonRow[];
  companies: { id: string; name: string; logoUrl?: string | null }[];
  tenantSlug: string;
  permissions: Permissions;
}

export function PeopleClient({ rows, companies, tenantSlug, permissions }: Props) {
  const router = useRouter();
  const [creatorOpen, setCreatorOpen] = useState(false);

  const columns: Column<PersonRow>[] = [
    {
      key: "name",
      label: "Persona",
      icon: <User size={13} />,
      width: 220,
      value: (r) => r.name,
      render: (r) => (
        <span className="flex items-center gap-2.5 min-w-0">
          <span className="h-5 w-5 rounded-full bg-emerald-500/15 text-emerald-700 text-[9px] font-semibold flex items-center justify-center shrink-0">
            {initialsOf(r.name)}
          </span>
          <span className="truncate">{r.name}</span>
        </span>
      ),
    },
    {
      key: "company",
      label: "Empresa",
      icon: <Building2 size={13} />,
      width: 190,
      filter: "select",
      value: (r) => r.companyName,
      render: (r) =>
        r.companyId && r.companyName ? (
          <Link
            href={`/${tenantSlug}/companies/${r.companyId}`}
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1.5 rounded-md border border-border/50 px-1.5 py-0.5 hover:bg-muted max-w-full"
          >
            <CompanyLogo name={r.companyName} logoUrl={r.companyLogoUrl} size={14} />
            <span className="truncate">{r.companyName}</span>
          </Link>
        ) : (
          <span className="text-muted-foreground/40">—</span>
        ),
    },
    { key: "jobTitle", label: "Cargo", icon: <Briefcase size={13} />, width: 170, filter: "select", value: (r) => r.jobTitle },
    {
      key: "email",
      label: "Email",
      icon: <Mail size={13} />,
      width: 220,
      value: (r) => r.email,
      render: (r) =>
        r.email ? (
          <a href={`mailto:${r.email}`} onClick={(e) => e.stopPropagation()} className="text-[#2f6bff] hover:underline">
            {r.email}
          </a>
        ) : (
          <span className="text-muted-foreground/40">—</span>
        ),
    },
    { key: "phone", label: "Teléfono", icon: <Phone size={13} />, width: 140, value: (r) => r.phone },
    { key: "city", label: "Ciudad", icon: <MapPin size={13} />, width: 130, filter: "select", value: (r) => r.city },
    { key: "owner", label: "Responsable", icon: <User size={13} />, width: 150, filter: "select", value: (r) => r.owner },
    { key: "leads", label: "Oportunidades", icon: <Target size={13} />, width: 120, align: "right", filter: "none", value: (r) => r.leads },
    { key: "createdAt", label: "Creada", icon: <Calendar size={13} />, width: 120, filter: "none", hidden: true, value: (r) => r.createdAt.slice(0, 10) },
  ];

  return (
    <>
      <RecordTable
        tenantSlug={tenantSlug}
        entityType="PERSON"
        title="Personas"
        icon={
          <span className="flex h-6 w-6 items-center justify-center rounded-md bg-emerald-500 text-white">
            <Users size={14} strokeWidth={2.5} />
          </span>
        }
        rows={rows}
        columns={columns}
        rowHref={(r) => `/${tenantSlug}/people/${r.id}`}
        onCreate={() => setCreatorOpen(true)}
        createLabel="Nueva persona"
        canCreate={permissions.canCreate}
        canDelete={permissions.canDelete}
        canExport={permissions.canExport}
        exportName="personas"
        emptyState={
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <div className="h-12 w-12 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center mb-4">
              <Users size={22} />
            </div>
            <h3 className="font-semibold">Aún no hay personas</h3>
            <p className="text-sm text-muted-foreground mt-1">Añade tus contactos o importa un CSV.</p>
            {permissions.canCreate && (
              <button type="button" onClick={() => setCreatorOpen(true)} className="mt-4 text-sm font-medium text-[#2f6bff] hover:underline">
                Crear persona
              </button>
            )}
          </div>
        }
      />
      <PersonCreatorModal
        open={creatorOpen}
        onOpenChange={setCreatorOpen}
        tenantSlug={tenantSlug}
        companies={companies}
        onSuccess={() => router.refresh()}
      />
    </>
  );
}
