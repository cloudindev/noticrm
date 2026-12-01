"use client";

import React, { useState, useTransition } from "react";
import type { Role } from "@prisma/client";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Search, UserPlus, MoreVertical, Trash, Edit, Mail, Send } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { toast } from "sonner";

import { MemberInviteModal, ROLE_LABELS } from "./member-invite-modal";
import { ConfirmDialog } from "./confirm-dialog";
import { revokeMembershipAction, resendInviteAction, cancelInviteAction } from "../members.actions";
import type { MemberPermissionsPayload } from "@/features/auth/server/invites";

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

type Pending = { kind: "revoke"; id: string; label: string } | { kind: "cancel"; id: string; label: string };
type Result = { error: string } | { success: true; emailSent?: boolean };

const dateFmt = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short" });
const NETWORK_ERROR = "No se pudo conectar con el servidor. Inténtalo de nuevo.";
const ROW = "grid grid-cols-[minmax(0,1fr)_auto_28px] sm:grid-cols-[minmax(0,1fr)_130px_28px] gap-3 sm:gap-4 items-center px-3 sm:px-4 py-3";
const TRIGGER =
  "inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground outline-none focus-visible:ring-2 focus-visible:ring-[#2f6bff]/50 data-popup-open:bg-muted";

function roleBadgeClass(role: Role) {
  if (role === "OWNER" || role === "ADMIN") return "bg-[#2f6bff]/10 text-[#2f6bff] hover:bg-[#2f6bff]/10";
  return "bg-muted text-muted-foreground hover:bg-muted";
}

export function MembersManagerClient({ tenantSlug, memberships, invites = [], currentUserId, currentUserRole }: MembersManagerClientProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"INVITE" | "EDIT">("INVITE");
  const [editingMember, setEditingMember] = useState<MemberRow | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [isPending, startTransition] = useTransition();

  const q = searchTerm.trim().toLowerCase();
  const filteredMembers = memberships.filter(
    (m) => !q || m.user?.name?.toLowerCase().includes(q) || m.user?.email?.toLowerCase().includes(q)
  );
  const filteredInvites = invites.filter((i) => !q || i.email.toLowerCase().includes(q));

  const canManageMembers = currentUserRole === "ADMIN" || currentUserRole === "OWNER";
  const isOwner = currentUserRole === "OWNER";

  const openInvite = () => {
    setModalMode("INVITE");
    setEditingMember(null);
    setIsModalOpen(true);
  };

  const openEdit = (member: MemberRow) => {
    setModalMode("EDIT");
    setEditingMember(member);
    setIsModalOpen(true);
  };

  const run = (fn: () => Promise<Result>, ok: string, after?: () => void) => {
    startTransition(async () => {
      const res = await fn().catch((): Result => ({ error: NETWORK_ERROR }));
      after?.();
      if ("error" in res) toast.error(res.error);
      else if (res.emailSent === false) toast.warning(`${ok} No se pudo enviar el email; revisa la configuración de correo.`);
      else toast.success(ok);
    });
  };

  const confirmPending = () => {
    if (!pending) return;
    const done = () => setPending(null);
    if (pending.kind === "revoke") run(() => revokeMembershipAction(tenantSlug, pending.id), "Acceso revocado.", done);
    else run(() => cancelInviteAction(tenantSlug, pending.id), "Invitación cancelada.", done);
  };

  return (
    <>
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-4">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" aria-hidden />
          <Input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar por nombre o email"
            aria-label="Buscar miembros"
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

      <div className={`flex flex-col gap-6 ${isPending ? "opacity-70 pointer-events-none" : ""}`} aria-busy={isPending || undefined}>
        {/* Active members */}
        <section aria-label="Miembros" className="rounded-xl border border-border/60 overflow-hidden shadow-sm bg-background">
          <div className={`${ROW} !py-2.5 border-b border-border/60 bg-muted/10 text-xs font-medium text-muted-foreground`}>
            <div>Usuario</div>
            <div>Rol</div>
            <div />
          </div>

          <ul className="divide-y divide-border/40">
            {filteredMembers.map((membership) => {
              const isYou = membership.userId === currentUserId;
              const displayName = membership.user?.name || membership.user?.email || "Usuario";
              const initials = displayName.charAt(0).toUpperCase();
              const canEditRow = canManageMembers && !isYou && (membership.role !== "OWNER" || isOwner);
              const canRevokeRow = canEditRow && membership.role !== "OWNER";

              return (
                <li key={membership.id} className={`${ROW} hover:bg-muted/20 transition-colors`}>
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar className="h-8 w-8 rounded-full shadow-sm shrink-0 border border-border/40">
                      {membership.user?.image && <AvatarImage src={membership.user.image} alt="" />}
                      <AvatarFallback className="bg-[#2f6bff]/10 text-[#2f6bff] text-xs font-semibold">{initials}</AvatarFallback>
                    </Avatar>
                    <div className="flex flex-col md:flex-row md:items-baseline md:gap-2 min-w-0">
                      <span className="text-[13px] sm:text-sm font-semibold text-foreground truncate">
                        {displayName} {isYou && <span className="text-muted-foreground font-normal">(tú)</span>}
                      </span>
                      {membership.user?.name && membership.user.email && (
                        <span className="text-xs md:text-[13px] text-muted-foreground truncate">{membership.user.email}</span>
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
                        <DropdownMenuTrigger className={TRIGGER} aria-label={`Acciones para ${displayName}`}>
                          <MoreVertical size={16} />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-[190px]">
                          <DropdownMenuItem onClick={() => openEdit(membership)} className="gap-2 cursor-pointer">
                            <Edit size={14} className="text-muted-foreground" />
                            Editar rol y permisos
                          </DropdownMenuItem>
                          {canRevokeRow && (
                            <DropdownMenuItem
                              onClick={() => setPending({ kind: "revoke", id: membership.id, label: displayName })}
                              className="text-destructive gap-2 cursor-pointer focus:text-destructive"
                            >
                              <Trash size={14} />
                              Revocar acceso
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </div>
                </li>
              );
            })}

            {filteredMembers.length === 0 && (
              <li className="px-4 py-6 text-center text-sm text-muted-foreground">No hay miembros que coincidan con la búsqueda.</li>
            )}
          </ul>
        </section>

        {/* Pending invites (admins only: the page doesn't send them to anyone else) */}
        {filteredInvites.length > 0 && (
          <section aria-labelledby="pending-invites-title">
            <h2 id="pending-invites-title" className="text-sm font-semibold mb-3 text-foreground flex items-center gap-2">
              <Mail size={16} className="text-muted-foreground" />
              Invitaciones pendientes
            </h2>
            <ul className="rounded-xl border border-border/60 overflow-hidden shadow-sm bg-background divide-y divide-border/40">
              {filteredInvites.map((invite) => (
                <li key={invite.id} className={`${ROW} hover:bg-muted/20 transition-colors`}>
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      aria-hidden
                      className="h-8 w-8 rounded-full shrink-0 border border-dashed border-border bg-muted/40 flex items-center justify-center text-muted-foreground text-xs font-medium"
                    >
                      {invite.email.charAt(0).toUpperCase()}
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className="text-[13px] font-medium text-foreground truncate">{invite.email}</span>
                      <span className={`text-[11px] ${invite.expired ? "text-destructive" : "text-muted-foreground"}`}>
                        {invite.expired ? "Caducada · reenvíala para renovarla" : `Enviada el ${dateFmt.format(new Date(invite.sentAt))}`}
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
                        <DropdownMenuTrigger className={TRIGGER} aria-label={`Acciones para la invitación de ${invite.email}`}>
                          <MoreVertical size={16} />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-[190px]">
                          <DropdownMenuItem
                            onClick={() => run(() => resendInviteAction(tenantSlug, invite.id), "Invitación reenviada.")}
                            className="gap-2 cursor-pointer"
                          >
                            <Send size={14} className="text-muted-foreground" />
                            Reenviar invitación
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => setPending({ kind: "cancel", id: invite.id, label: invite.email })}
                            className="text-destructive gap-2 cursor-pointer focus:text-destructive"
                          >
                            <Trash size={14} />
                            Cancelar invitación
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(o) => !o && setPending(null)}
        busy={isPending}
        onConfirm={confirmPending}
        title={pending?.kind === "revoke" ? "Revocar acceso" : "Cancelar invitación"}
        confirmLabel={pending?.kind === "revoke" ? "Revocar acceso" : "Cancelar invitación"}
        description={
          pending?.kind === "revoke" ? (
            <>
              <b className="text-foreground">{pending.label}</b> dejará de tener acceso a este espacio de trabajo. Sus registros se conservan. La
              suscripción se ajustará al nuevo número de usuarios.
            </>
          ) : (
            <>
              El enlace enviado a <b className="text-foreground">{pending?.label}</b> dejará de funcionar.
            </>
          )
        }
      />

      {isModalOpen && (
        <MemberInviteModal
          open={isModalOpen}
          onOpenChange={setIsModalOpen}
          tenantSlug={tenantSlug}
          mode={modalMode}
          canGrantOwner={isOwner}
          membershipId={editingMember?.id}
          memberLabel={editingMember ? editingMember.user?.name || editingMember.user?.email || "Miembro" : undefined}
          initialRole={editingMember?.role ?? "MEMBER"}
          initialPermissions={
            editingMember
              ? {
                  canAccessCompanies: editingMember.canAccessCompanies,
                  canAccessPeople: editingMember.canAccessPeople,
                  canAccessLeads: editingMember.canAccessLeads,
                  canAccessTasks: editingMember.canAccessTasks,
                  visibilityScope: editingMember.visibilityScope === "OWNED" ? "OWNED" : "GLOBAL",
                  canCreate: editingMember.canCreate,
                  canEdit: editingMember.canEdit,
                  canDelete: editingMember.canDelete,
                  canExport: editingMember.canExport,
                }
              : undefined
          }
        />
      )}
    </>
  );
}
