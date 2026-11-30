"use client";

import React, { useState } from 'react';
import type { Role } from '@prisma/client';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Building2, Users, Target, CheckSquare, Shield, ShieldAlert, ArrowRight, Save, Loader2, ArrowLeft, Crown, Eye } from 'lucide-react';
import { toast } from 'sonner';

import { inviteMemberAction, updateMemberPermissionsAction } from '../members.actions';
// Type-only import: erased at build time, so no server code reaches the client bundle.
import type { MemberPermissionsPayload } from '@/features/auth/server/invites';

export const ROLE_LABELS: Record<Role, string> = {
  OWNER: 'Propietario',
  ADMIN: 'Administrador',
  MANAGER: 'Manager',
  MEMBER: 'Miembro',
  READ_ONLY: 'Solo lectura',
};

const ROLE_OPTIONS: { role: Role; title: string; description: string; icon: React.ElementType }[] = [
  { role: 'OWNER', title: 'Propietario', description: 'Control total, incluida la facturación y la gestión de otros propietarios.', icon: Crown },
  { role: 'ADMIN', title: 'Administrador', description: 'Acceso total a los ajustes de la organización y a todos los registros del CRM sin restricciones.', icon: ShieldAlert },
  { role: 'MANAGER', title: 'Manager', description: 'Miembro con permisos configurables.', icon: Shield },
  { role: 'MEMBER', title: 'Miembro estándar', description: 'Configura qué secciones del CRM puede ver y qué puede hacer con los registros.', icon: Shield },
  { role: 'READ_ONLY', title: 'Solo lectura', description: 'Puede consultar las secciones permitidas, pero no crear, editar ni borrar.', icon: Eye },
];

const isAdminRole = (r: Role) => r === 'OWNER' || r === 'ADMIN';

interface MemberModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tenantSlug: string;
  mode: 'INVITE' | 'EDIT';
  /** Only owners may grant the OWNER role. */
  canGrantOwner?: boolean;
  membershipId?: string;
  initialEmail?: string;
  initialRole?: Role;
  initialPermissions?: MemberPermissionsPayload;
}

const defaultPermissions: MemberPermissionsPayload = {
  canAccessCompanies: true,
  canAccessPeople: true,
  canAccessLeads: true,
  canAccessTasks: true,
  visibilityScope: "GLOBAL",
  canCreate: true,
  canEdit: true,
  canDelete: false,
  canExport: false,
};

export function MemberInviteModal({
  open,
  onOpenChange,
  tenantSlug,
  mode,
  canGrantOwner = false,
  membershipId,
  initialEmail = "",
  initialRole = "MEMBER",
  initialPermissions = defaultPermissions
}: MemberModalProps) {
  // The parent mounts this component only while open, so initial state is enough.
  const [step, setStep] = useState<1 | 2>(1);
  const [email, setEmail] = useState(initialEmail);
  const [role, setRole] = useState<Role>(initialRole);
  const [perms, setPerms] = useState<MemberPermissionsPayload>(initialPermissions);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const roleOptions = ROLE_OPTIONS.filter((o) => {
    if (o.role === 'OWNER') return mode === 'EDIT' && (canGrantOwner || initialRole === 'OWNER');
    if (o.role === 'MANAGER') return initialRole === 'MANAGER';
    return true;
  });

  const handleNext = () => {
    if (mode === 'INVITE' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      toast.error('Introduce un email válido');
      return;
    }
    // Owners/admins have full access: no permissions step.
    if (isAdminRole(role)) {
      submitData();
    } else {
      setStep(2);
    }
  };

  const submitData = async () => {
    if (mode === 'INVITE' && !email.trim()) return;
    if (mode === 'EDIT' && !membershipId) return;
    setIsSubmitting(true);

    const result = mode === 'INVITE'
      ? await inviteMemberAction(tenantSlug, email.trim(), role, perms)
      : await updateMemberPermissionsAction(tenantSlug, membershipId!, role, perms);

    setIsSubmitting(false);

    if ("error" in result) {
      toast.error(result.error);
      return;
    }
    if (mode === 'INVITE') {
      if ("emailSent" in result && result.emailSent === false) {
        toast.success("Invitación creada. No se pudo enviar el email; puedes reenviarla más tarde.");
      } else {
        toast.success("Invitación enviada por email.");
      }
    } else {
      toast.success("Permisos actualizados.");
    }
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl p-0 gap-0 overflow-hidden bg-background">
        
        {step === 1 && (
          <div className="flex flex-col">
            <div className="px-6 py-5 border-b border-border/40">
              <DialogTitle className="text-lg font-semibold">
                {mode === 'INVITE' ? 'Invitar al equipo' : 'Editar miembro'}
              </DialogTitle>
            </div>
            
            <div className="p-6 flex flex-col gap-6">
              {mode === 'INVITE' && (
                <div className="flex flex-col gap-2">
                  <label className="text-xs font-semibold text-muted-foreground">Dirección de correo electrónico</label>
                  <Input 
                    placeholder="email@empresa.com" 
                    value={email} 
                    onChange={e => setEmail(e.target.value)}
                    className="h-10 border-border/60 shadow-sm" 
                  />
                </div>
              )}
              
              <div className="flex flex-col gap-3">
                <label className="text-xs font-semibold text-muted-foreground">Rol en la organización</label>
                
                {roleOptions.map(({ role: r, title, description, icon: Icon }) => (
                  <div
                    key={r}
                    role="radio"
                    aria-checked={role === r}
                    tabIndex={0}
                    onClick={() => setRole(r)}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setRole(r); } }}
                    className={`flex items-start gap-3 p-4 rounded-xl border ${role === r ? 'border-[#2f6bff] bg-[#2f6bff]/5' : 'border-border/60 hover:bg-muted/30'} cursor-pointer transition-colors`}
                  >
                    <Icon className={role === r ? 'text-[#2f6bff]' : 'text-muted-foreground'} size={20} />
                    <div className="flex flex-col flex-1">
                      <span className="text-sm font-semibold text-foreground">{title}</span>
                      <span className="text-xs text-muted-foreground mt-0.5">{description}</span>
                    </div>
                    <div className={`w-4 h-4 rounded-full border flex items-center justify-center mt-0.5 ${role === r ? 'border-[#2f6bff]' : 'border-muted-foreground/30'}`}>
                      {role === r && <div className="w-2 h-2 rounded-full bg-[#2f6bff]" />}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="px-6 py-4 flex justify-end border-t border-border/40 bg-muted/10">
              <Button 
                onClick={handleNext}
                disabled={isSubmitting || (mode==='INVITE' && !email)}
                className="bg-[#2f6bff] hover:bg-[#1a55e8] text-white shadow-sm gap-2"
              >
                {isSubmitting && isAdminRole(role) ? <Loader2 size={16} className="animate-spin" /> : null}
                {isAdminRole(role) ? (mode === 'INVITE' ? 'Enviar invitación' : 'Guardar') : 'Continuar a permisos'}
                {!isAdminRole(role) && <ArrowRight size={16} />}
              </Button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="flex flex-col max-h-[85vh]">
            <div className="px-6 py-5 border-b border-border/40 flex items-center gap-3 shrink-0">
              <button 
                onClick={() => setStep(1)} 
                className="p-1 hover:bg-muted rounded-md text-muted-foreground transition-colors"
              >
                <ArrowLeft size={18} />
              </button>
              <div className="flex flex-col">
                <DialogTitle className="text-lg font-semibold">Configurar permisos</DialogTitle>
                <span className="text-xs text-muted-foreground">{email || "Miembro"}</span>
              </div>
            </div>

            <div className="p-6 flex flex-col gap-8 overflow-y-auto w-full">
              
              {/* Scope & Visibilidad */}
              <div className="flex flex-col gap-4">
                <div>
                  <h3 className="text-sm font-semibold text-foreground">Nivel de Visibilidad (Scope)</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">Define si el usuario puede ver la red completa de la empresa o requiere que le asignen records.</p>
                </div>
                
                <div className="grid grid-cols-2 gap-3">
                  <div 
                    onClick={() => setPerms((p: MemberPermissionsPayload) => ({...p, visibilityScope: "GLOBAL"}))}
                    className={`flex flex-col gap-1.5 p-3 rounded-lg border ${perms.visibilityScope === 'GLOBAL' ? 'border-[#2f6bff] bg-[#2f6bff]/5' : 'border-border/60 hover:bg-muted/30'} cursor-pointer text-center`}
                  >
                    <span className="text-sm font-semibold text-foreground">Global</span>
                    <span className="text-[11px] text-muted-foreground">Puede ver todos los registros del CRM (de las secciones permitidas).</span>
                  </div>
                  <div 
                    onClick={() => setPerms((p: MemberPermissionsPayload) => ({...p, visibilityScope: "OWNED"}))}
                    className={`flex flex-col gap-1.5 p-3 rounded-lg border ${perms.visibilityScope === 'OWNED' ? 'border-[#2f6bff] bg-[#2f6bff]/5' : 'border-border/60 hover:bg-muted/30'} cursor-pointer text-center`}
                  >
                    <span className="text-sm font-semibold text-foreground">Restringida</span>
                    <span className="text-[11px] text-muted-foreground">Solo ve los registros en los que figura como Asignado / Ownership.</span>
                  </div>
                </div>
              </div>

              {/* Secciones Habilitadas */}
              <div className="flex flex-col gap-4">
                <div>
                  <h3 className="text-sm font-semibold text-foreground">Módulos Habilitados</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">Controla qué enlaces aparecen en la barra lateral del miembro y a qué datos puede acceder.</p>
                </div>
                
                <div className="flex flex-col border border-border/60 rounded-xl divide-y divide-border/40 overflow-hidden">
                  <div className="flex items-center justify-between p-3 bg-background">
                    <div className="flex items-center gap-2.5">
                      <div className="w-6 h-6 rounded-md bg-[#2f6bff]/10 text-[#2f6bff] flex items-center justify-center"><Building2 size={13} /></div>
                      <span className="text-[13px] font-medium text-foreground">Empresas</span>
                    </div>
                    <Switch checked={perms.canAccessCompanies} onCheckedChange={(v) => setPerms((p: MemberPermissionsPayload) => ({...p, canAccessCompanies: v}))} />
                  </div>
                  <div className="flex items-center justify-between p-3 bg-background">
                    <div className="flex items-center gap-2.5">
                      <div className="w-6 h-6 rounded-md bg-[#2f6bff]/10 text-[#2f6bff] flex items-center justify-center"><Users size={13} /></div>
                      <span className="text-[13px] font-medium text-foreground">Personas</span>
                    </div>
                    <Switch checked={perms.canAccessPeople} onCheckedChange={(v) => setPerms((p: MemberPermissionsPayload) => ({...p, canAccessPeople: v}))} />
                  </div>
                  <div className="flex items-center justify-between p-3 bg-background">
                    <div className="flex items-center gap-2.5">
                      <div className="w-6 h-6 rounded-md bg-[#f26522]/10 text-[#f26522] flex items-center justify-center"><Target size={13} /></div>
                      <span className="text-[13px] font-medium text-foreground">Oportunidades</span>
                    </div>
                    <Switch checked={perms.canAccessLeads} onCheckedChange={(v) => setPerms((p: MemberPermissionsPayload) => ({...p, canAccessLeads: v}))} />
                  </div>
                  <div className="flex items-center justify-between p-3 bg-background">
                    <div className="flex items-center gap-2.5">
                      <div className="w-6 h-6 rounded-md border text-foreground flex items-center justify-center"><CheckSquare size={13} /></div>
                      <span className="text-[13px] font-medium text-foreground">Gestión de Tareas</span>
                    </div>
                    <Switch checked={perms.canAccessTasks} onCheckedChange={(v) => setPerms((p: MemberPermissionsPayload) => ({...p, canAccessTasks: v}))} />
                  </div>
                </div>
              </div>

              {/* Acciones Operativas */}
              {role !== 'READ_ONLY' && (
              <div className="flex flex-col gap-4">
                <div>
                  <h3 className="text-sm font-semibold text-foreground">Derechos sobre registros</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">Qué interacciones permite el sistema (asumiendo que tiene acceso visual).</p>
                </div>
                
                <div className="grid grid-cols-2 gap-y-4">
                  <label className="flex items-center gap-3 cursor-pointer">
                    <Switch checked={perms.canCreate} onCheckedChange={(v) => setPerms((p: MemberPermissionsPayload) => ({...p, canCreate: v}))} />
                    <span className="text-[13px] font-medium text-foreground">Crear nuevos registros</span>
                  </label>
                  <label className="flex items-center gap-3 cursor-pointer">
                    <Switch checked={perms.canEdit} onCheckedChange={(v) => setPerms((p: MemberPermissionsPayload) => ({...p, canEdit: v}))} />
                    <span className="text-[13px] font-medium text-foreground">Editar registros</span>
                  </label>
                  <label className="flex items-center gap-3 cursor-pointer">
                    <Switch checked={perms.canDelete} onCheckedChange={(v) => setPerms((p: MemberPermissionsPayload) => ({...p, canDelete: v}))} />
                    <span className="text-[13px] font-medium text-destructive">Borrar registros</span>
                  </label>
                  <label className="flex items-center gap-3 cursor-pointer">
                    <Switch checked={perms.canExport} onCheckedChange={(v) => setPerms((p: MemberPermissionsPayload) => ({...p, canExport: v}))} />
                    <span className="text-[13px] font-medium text-foreground">Exportar bases CSV</span>
                  </label>
                </div>
              </div>
              )}

            </div>

            <div className="px-6 py-4 flex items-center justify-between border-t border-border/40 bg-muted/10 shrink-0">
              <span className="text-xs text-muted-foreground">Revisar matriz de seguridad con cuidado.</span>
              <Button 
                onClick={submitData}
                disabled={isSubmitting}
                className="bg-[#2f6bff] hover:bg-[#1a55e8] text-white shadow-sm gap-2 w-[160px]"
              >
                {isSubmitting ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                {mode === 'INVITE' ? 'Enviar invitación' : 'Guardar cambios'}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
