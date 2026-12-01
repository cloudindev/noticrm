"use client";

import React, { useState } from "react";
import { usePathname } from "next/navigation";
import {
  BarChart2,
  Blocks,
  Building2,
  Check,
  CheckSquare,
  ChevronsUpDown,
  Home,
  Mail,
  Menu,
  Plus,
  Receipt,
  Settings,
  Target,
  Users,
} from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { SidebarNavItem } from "./sidebar-nav-item";
import { CollapsibleSection } from "./collapsible-section";
import { UserProfileDropdown } from "./user-profile-dropdown";
import { SearchButton } from "./command-palette";

export type SidebarProps = {
  tenantSlug: string;
  tenantName: string;
  tenantLogoUrl: string | null;
  workspaces: { slug: string; name: string; logoUrl: string | null }[];
  user: { name: string; email: string; initials: string; image: string | null };
  access: { companies: boolean; people: boolean; leads: boolean; tasks: boolean; admin: boolean };
  openTasks: number;
  billingEnabled: boolean;
};

const ObjIcon = ({ color, children }: { color: string; children: React.ReactNode }) => (
  <span className="flex h-[18px] w-[18px] items-center justify-center rounded-[5px] text-white" style={{ background: color }}>
    {children}
  </span>
);

function WorkspaceLogo({ name, logoUrl, size = 22 }: { name: string; logoUrl: string | null; size?: number }) {
  return logoUrl ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={logoUrl} alt="" className="rounded-md object-cover shrink-0" style={{ width: size, height: size }} />
  ) : (
    <span
      className="flex items-center justify-center rounded-md bg-foreground text-background font-semibold shrink-0"
      style={{ width: size, height: size, fontSize: size * 0.5 }}
    >
      {name.charAt(0).toUpperCase()}
    </span>
  );
}

function SidebarBody(p: SidebarProps) {
  const t = p.tenantSlug;
  return (
    <div className="flex h-full flex-col bg-sidebar">
      <div className="px-2.5 pt-2.5 pb-2 space-y-2">
        <DropdownMenu>
          <DropdownMenuTrigger className="flex w-full items-center gap-2 rounded-md px-1.5 py-1.5 hover:bg-muted/70 transition-colors text-left">
            <WorkspaceLogo name={p.tenantName} logoUrl={p.tenantLogoUrl} />
            <span className="truncate text-[13px] font-semibold flex-1">{p.tenantName}</span>
            <ChevronsUpDown size={14} className="text-muted-foreground" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-60">
            <div className="px-2 py-1.5 text-[11px] font-medium text-muted-foreground">Espacios de trabajo</div>
            {p.workspaces.map((w) => (
              // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- full reload: drop the previous workspace's client state
              <DropdownMenuItem key={w.slug} className="gap-2 cursor-pointer text-[13px]" onClick={() => (window.location.href = `/${w.slug}/home`)}>
                <WorkspaceLogo name={w.name} logoUrl={w.logoUrl} size={18} />
                <span className="truncate flex-1">{w.name}</span>
                {w.slug === t && <Check size={14} />}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            {p.access.admin && (
              // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- full reload, same as the workspace switch
              <DropdownMenuItem className="gap-2 cursor-pointer text-[13px]" onClick={() => (window.location.href = `/${t}/settings/general`)}>
                <Settings size={14} /> Ajustes del espacio
              </DropdownMenuItem>
            )}
            {/* eslint-disable-next-line @next/next/no-location-assign-relative-destination -- leaves the app shell */}
            <DropdownMenuItem className="gap-2 cursor-pointer text-[13px]" onClick={() => (window.location.href = `/onboarding?new=1`)}>
              <Plus size={14} /> Crear espacio de trabajo
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <SearchButton />
      </div>

      <nav className="flex-1 overflow-y-auto px-2 pb-2 space-y-[1px]">
        <SidebarNavItem icon={<Home size={15} />} label="Inicio" href={`/${t}/home`} />
        {p.access.tasks && (
          <SidebarNavItem icon={<CheckSquare size={15} />} label="Tareas" href={`/${t}/tasks`} badge={p.openTasks > 0 ? p.openTasks : undefined} />
        )}
        <SidebarNavItem icon={<Mail size={15} />} label="Correos" href={`/${t}/emails`} />
        {p.access.admin && <SidebarNavItem icon={<BarChart2 size={15} />} label="Informes" href={`/${t}/reports`} />}

        <CollapsibleSection title="Registros">
          {p.access.companies && (
            <SidebarNavItem
              icon={
                <ObjIcon color="#2f6bff">
                  <Building2 size={11} strokeWidth={2.5} />
                </ObjIcon>
              }
              label="Empresas"
              href={`/${t}/companies`}
            />
          )}
          {p.access.people && (
            <SidebarNavItem
              icon={
                <ObjIcon color="#10b981">
                  <Users size={11} strokeWidth={2.5} />
                </ObjIcon>
              }
              label="Personas"
              href={`/${t}/people`}
            />
          )}
          {p.access.leads && (
            <SidebarNavItem
              icon={
                <ObjIcon color="#f26522">
                  <Target size={11} strokeWidth={2.5} />
                </ObjIcon>
              }
              label="Oportunidades"
              href={`/${t}/leads`}
            />
          )}
        </CollapsibleSection>

        {p.billingEnabled && (
          <CollapsibleSection title="Módulos">
            <SidebarNavItem
              icon={
                <ObjIcon color="#0f766e">
                  <Receipt size={11} strokeWidth={2.5} />
                </ObjIcon>
              }
              label="Facturación"
              href={`/${t}/billing`}
            />
          </CollapsibleSection>
        )}
      </nav>

      {/* Settings live in the user menu below; only the marketplace gets a shortcut here. */}
      {p.access.admin && (
        <div className="px-2 pb-1">
          <SidebarNavItem icon={<Blocks size={15} />} label="Marketplace" href={`/${t}/marketplace`} />
        </div>
      )}
      <div className="border-t border-border/60 p-2">
        <UserProfileDropdown userName={p.user.name} userEmail={p.user.email} initials={p.user.initials} image={p.user.image} tenantSlug={t} />
      </div>
    </div>
  );
}

export function AppSidebar(p: SidebarProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  // Close the mobile drawer on navigation (state adjusted during render, not in an effect).
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setMobileOpen(false);
  }

  return (
    <>
      <aside className="hidden md:flex w-[232px] shrink-0 flex-col border-r border-border/70">
        <SidebarBody {...p} />
      </aside>

      {/* Mobile top bar */}
      <div className="md:hidden fixed top-0 inset-x-0 z-40 flex h-12 items-center gap-3 border-b border-border/70 bg-background px-3">
        <button type="button" onClick={() => setMobileOpen(true)} className="p-1.5 rounded-md hover:bg-muted" aria-label="Abrir menú">
          <Menu size={18} />
        </button>
        <WorkspaceLogo name={p.tenantName} logoUrl={p.tenantLogoUrl} size={20} />
        <span className="text-sm font-semibold truncate">{p.tenantName}</span>
      </div>
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="p-0 w-[260px]">
          <SidebarBody {...p} />
        </SheetContent>
      </Sheet>
    </>
  );
}
