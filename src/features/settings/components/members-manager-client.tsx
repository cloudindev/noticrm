"use client";

import React, { useState, useTransition } from 'react';
import type { Role } from '@prisma/client';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Search, UserPlus, User, Shield, MoreVertical, Trash, Edit, Mail, Send } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";

import { MemberInviteModal, ROLE_LABELS } from './member-invite-modal';
import { revokeMembershipAction, resendInviteAction, cancelInviteAction } from '../members.actions';
import type { MemberPermissionsPayload } from '@/features/auth/server/invites';
import { toast } from 'sonner';

type MemberRow = Omit<MemberPermissionsPayload, "visibilityScope"> & {
  id: string;
  userId: string;
  role: Role;
  visibilityScope: string;
  user: { id: string; name: string | null; email: string | null; image: string | null } | null;
};

type InviteRow = {
  id: string;
  email: string;
  role: Role;
  sentAt: string;
  expired: boolean;
};

interface MembersManagerClientProps {
  tenantSlug: string;
  memberships: MemberRow[];
  invites?: InviteRow[];
  currentUserId: string;
  currentUserRole: Role;
}

const dateFmt = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' });

function roleBadgeClass(role: Role) {
  if (role === 'OWNER' || role === 'ADMIN') {
    return 'bg-[#2f6bff]/10 text-[#2f6bff] hover:bg-[#2f6bff]/10';
  }
  return 'bg-muted text-muted-foreground hover:bg-muted';
}

export function MembersManagerClient({
  tenantSlug,
  memberships,
  invites = [],
  currentUserId,
  currentUserRole,
}: MembersManagerClientProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'INVITE' | 'EDIT'>('INVITE');
  const [editingMember, setEditingMember] = useState<MemberRow | null>(null);
  const [isPending, startTransition] = useTransition();

  const q = searchTerm.trim().toLowerCase();
  const filteredMembers = memberships.filter(m =>
    !q ||
    m.user?.name?.toLowerCase().includes(q) ||
    m.user?.email?.toLowerCase().includes(q)
  );
  const filteredInvites = invites.filter(i => !q || i.email.toLowerCase().includes(q));

  const canManageMembers = currentUserRole === 'ADMIN' || currentUserRole === 'OWNER';
  const isOwner = currentUserRole === 'OWNER';

  const openInvite = () => {
    setModalMode('INVITE');
    setEditingMember(null);
    setIsModalOpen(true);
  };

  const openEdit = (member: MemberRow) => {
    setModalMode('EDIT');
    setEditingMember(member);
    setIsModalOpen(true);
  };

  const run = (fn: () => Promise<{ error: string } | { success: true; emailSent?: boolean }>, ok: string) => {
    startTransition(async () => {
      const res = await fn();
      if ("error" in res) toast.error(res.error);
      else if (res.emailSent === false) toast.success(`${ok} (no se pudo enviar el email; revisa la configuración de correo)`);
      else toast.success(ok);
    });
  };

  const handleRevoke = (membershipId: string) => {
    if (!confirm("¿Seguro que deseas eliminar el acceso a este usuario?")) return;
    run(() => revokeMembershipAction(tenantSlug, membershipId), "Acceso revocado.");
  };

  const handleCancelInvite = (inviteId: string) => {
    if (!confirm("¿Cancelar esta invitación pendiente?")) return;
    run(() => cancelInviteAction(tenantSlug, inviteId), "Invitación cancelada.");
  };

  const handleResendInvite = (inviteId: string) => {
    run(() => resendInviteAction(tenantSlug, inviteId), "Invitación reenviada.");
  };

  return (
    <>
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row items-center gap-3 mb-4">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            placeholder="Buscar por nombre o email"
            className="pl-9 h-9 shadow-sm bg-background border-border/60"
          />
        </div>
        {canManageMembers && (
          <Button onClick={openInvite} className="h-9 bg-[#2f6bff] hover:bg-[#1a55e8] text-white shadow-sm font-medium gap-2 px-4">
            <UserPlus size={16} />
            Invitar miembro
          </Button>
        )}
      </div>

      <div className={`flex flex-col gap-6 ${isPending ? 'opacity-70 pointer-events-none' : ''}`}>
        {/* Active Members Table */}
        <div className="rounded-xl border border-border/60 overflow-hidden shadow-sm bg-background">
          <div className="grid grid-cols-[1fr_130px_40px] gap-4 items-center px-4 py-3 border-b border-border/60 bg-muted/10 text-[13px] font-medium text-muted-foreground">
            <div className="flex items-center gap-2"><User size={14} className="opacity-70" /> Usuario</div>
            <div className="flex items-center gap-2"><Shield size={14} className="opacity-70" /> Rol</div>
            <div></div>
          </div>

          <div className="divide-y divide-border/40">
            {filteredMembers.map((membership) => {
              const isYou = membership.userId === currentUserId;
              const initials = (membership.user?.name || membership.user?.email || "U").charAt(0).toUpperCase();
              const canEditRow = canManageMembers && !isYou && (membership.role !== 'OWNER' || isOwner);
              const canRevokeRow = canEditRow && membership.role !== 'OWNER';

              return (
                <div key={membership.id} className="grid grid-cols-[1fr_130px_40px] gap-4 items-center px-4 py-3 group hover:bg-muted/20 transition-colors">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar className="h-8 w-8 rounded-full shadow-sm shrink-0 border border-border/40">
                      <AvatarImage src={membership.user?.image || ""} />
                      <AvatarFallback className="bg-[#2f6bff]/10 text-[#2f6bff] text-xs font-semibold">
                        {initials}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex items-baseline gap-2 min-w-0">
                      <span className="text-[14px] font-semibold text-foreground truncate">
                        {membership.user?.name || membership.user?.email || "Usuario"} {isYou && <span className="text-muted-foreground font-normal">(Tú)</span>}
                      </span>
                      {membership.user?.name && (
                        <span className="text-[13px] text-muted-foreground hidden md:inline truncate">
                          {membership.user?.email}
                        </span>
                      )}
                    </div>
                  </div>

                  <div>
                    <Badge variant="secondary" className={`font-semibold text-[11px] px-2 py-0.5 shadow-none rounded-md ${roleBadgeClass(membership.role)}`}>
                      {ROLE_LABELS[membership.role]}
                    </Badge>
                  </div>

                  <div className="flex justify-end">
                    {canEditRow && (
                      <DropdownMenu>
                        <DropdownMenuTrigger className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground opacity-50 hover:bg-muted group-hover:opacity-100 transition-opacity focus:outline-none" aria-label="Acciones">
                          <MoreVertical size={16} />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-[180px]">
                          <DropdownMenuItem onClick={() => openEdit(membership)} className="gap-2 cursor-pointer">
                            <Edit size={14} className="text-muted-foreground" />
                            Editar rol y permisos
                          </DropdownMenuItem>
                          {canRevokeRow && (
                            <DropdownMenuItem onClick={() => handleRevoke(membership.id)} className="text-destructive gap-2 cursor-pointer focus:text-destructive">
                              <Trash size={14} />
                              Revocar acceso
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </div>
                </div>
              );
            })}

            {filteredMembers.length === 0 && (
              <div className="px-4 py-6 text-center text-sm text-muted-foreground">
                No hay miembros que coincidan con la búsqueda.
              </div>
            )}
          </div>
        </div>

        {/* Pending Invites */}
        {filteredInvites.length > 0 && (
          <div>
            <h3 className="text-sm font-semibold mb-3 text-foreground flex items-center gap-2">
              <Mail size={16} className="text-muted-foreground" />
              Invitaciones pendientes
            </h3>
            <div className="rounded-xl border border-border/60 overflow-hidden shadow-sm bg-background">
              <div className="divide-y divide-border/40">
                {filteredInvites.map((invite) => (
                  <div key={invite.id} className="grid grid-cols-[1fr_130px_40px] gap-4 items-center px-4 py-3 group hover:bg-muted/20 transition-colors">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-8 w-8 rounded-full shrink-0 border border-dashed border-border bg-muted/40 flex items-center justify-center text-muted-foreground text-xs font-medium">
                        {invite.email.charAt(0).toUpperCase()}
                      </div>
                      <div className="flex flex-col min-w-0">
                        <span className="text-[13px] font-medium text-foreground truncate">{invite.email}</span>
                        <span className={`text-[11px] ${invite.expired ? 'text-destructive' : 'text-muted-foreground'}`}>
                          {invite.expired ? 'Caducada · reenvíala para renovarla' : `Enviada el ${dateFmt.format(new Date(invite.sentAt))}`}
                        </span>
                      </div>
                    </div>

                    <div>
                      <Badge variant="outline" className="font-medium text-[11px] px-2 py-0.5 shadow-none rounded-md text-muted-foreground">
                        {ROLE_LABELS[invite.role]}
                      </Badge>
                    </div>

                    <div className="flex justify-end">
                      {canManageMembers && (
                        <DropdownMenu>
                          <DropdownMenuTrigger className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground opacity-50 hover:bg-muted group-hover:opacity-100 transition-opacity focus:outline-none" aria-label="Acciones">
                            <MoreVertical size={16} />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-[180px]">
                            <DropdownMenuItem onClick={() => handleResendInvite(invite.id)} className="gap-2 cursor-pointer">
                              <Send size={14} className="text-muted-foreground" />
                              Reenviar invitación
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleCancelInvite(invite.id)} className="text-destructive gap-2 cursor-pointer focus:text-destructive">
                              <Trash size={14} />
                              Cancelar invitación
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {isModalOpen && (
        <MemberInviteModal
          open={isModalOpen}
          onOpenChange={setIsModalOpen}
          tenantSlug={tenantSlug}
          mode={modalMode}
          canGrantOwner={isOwner}
          membershipId={editingMember?.id}
          initialEmail={editingMember?.user?.email || ""}
          initialRole={editingMember?.role ?? "MEMBER"}
          initialPermissions={
            editingMember ? {
              canAccessCompanies: editingMember.canAccessCompanies,
              canAccessPeople: editingMember.canAccessPeople,
              canAccessLeads: editingMember.canAccessLeads,
              canAccessTasks: editingMember.canAccessTasks,
              visibilityScope: editingMember.visibilityScope === "OWNED" ? "OWNED" : "GLOBAL",
              canCreate: editingMember.canCreate,
              canEdit: editingMember.canEdit,
              canDelete: editingMember.canDelete,
              canExport: editingMember.canExport,
            } : undefined
          }
        />
      )}
    </>
  );
}
