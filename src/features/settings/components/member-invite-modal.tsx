"use client";

import React, { useState } from "react";
import type { Role } from "@prisma/client";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Building2, Users, Target, CheckSquare, Shield, ShieldAlert, ArrowRight, Save, Loader2, ArrowLeft, Crown, Eye } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { MIN_SEAT_PRICE, PLAN } from "@/features/billing/plans";

import { inviteMemberAction, updateMemberPermissionsAction } from "../members.actions";
// Type-only import: erased at build time, so no server code reaches the client bundle.
import type { MemberPermissionsPayload } from "@/features/auth/server/invites";

export const ROLE_LABELS: Record<Role, string> = {
  OWNER: "Propietario",
  ADMIN: "Administrador",
  MANAGER: "Manager",
  MEMBER: "Miembro",
  READ_ONLY: "Solo lectura",
};

const ROLE_OPTIONS: { role: Role; title: string; description: string; icon: React.ElementType }[] = [
  { role: "OWNER", title: "Propietario", description: "Control total, incluida la suscripción, la eliminación del espacio y la gestión de otros propietarios.", icon: Crown },
  { role: "ADMIN", title: "Administrador", description: "Acceso total a los ajustes y a todos los registros del CRM, sin restricciones.", icon: ShieldAlert },
  { role: "MANAGER", title: "Manager", description: "Miembro con permisos configurables.", icon: Shield },
  { role: "MEMBER", title: "Miembro", description: "Elige qué secciones del CRM puede ver y qué puede hacer con los registros.", icon: Shield },
  { role: "READ_ONLY", title: "Solo lectura", description: "Puede consultar las secciones permitidas, pero no crear, editar ni borrar.", icon: Eye },
];

const SECTIONS: { key: "canAccessCompanies" | "canAccessPeople" | "canAccessLeads" | "canAccessTasks"; label: string; icon: React.ElementType; tone: string }[] = [
  { key: "canAccessCompanies", label: "Empresas", icon: Building2, tone: "bg-[#2f6bff]/10 text-[#2f6bff]" },
  { key: "canAccessPeople", label: "Personas", icon: Users, tone: "bg-[#2f6bff]/10 text-[#2f6bff]" },
  { key: "canAccessLeads", label: "Oportunidades", icon: Target, tone: "bg-[#f26522]/10 text-[#f26522]" },
  { key: "canAccessTasks", label: "Tareas", icon: CheckSquare, tone: "border text-foreground" },
];

const RIGHTS: { key: "canCreate" | "canEdit" | "canDelete" | "canExport"; label: string; danger?: boolean }[] = [
  { key: "canCreate", label: "Crear registros" },
  { key: "canEdit", label: "Editar registros" },
  { key: "canDelete", label: "Borrar registros", danger: true },
  { key: "canExport", label: "Exportar a CSV" },
];

const SCOPES: { value: "GLOBAL" | "OWNED"; title: string; description: string }[] = [
  { value: "GLOBAL", title: "Todos los registros", description: "Ve todos los registros de las secciones permitidas." },
  { value: "OWNED", title: "Solo los suyos", description: "Solo ve los registros de los que es propietario." },
];

const isAdminRole = (r: Role) => r === "OWNER" || r === "ADMIN";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NETWORK_ERROR = "No se pudo conectar con el servidor. Inténtalo de nuevo.";

interface MemberModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tenantSlug: string;
  mode: "INVITE" | "EDIT";
  /** Only owners may grant the OWNER role. */
  canGrantOwner?: boolean;
  membershipId?: string;
  /** Name or email of the member being edited. */
  memberLabel?: string;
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
  memberLabel,
  initialRole = "MEMBER",
  initialPermissions = defaultPermissions,
}: MemberModalProps) {
  // The parent mounts this component only while open, so initial state is enough.
  const [step, setStep] = useState<1 | 2>(1);
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [role, setRole] = useState<Role>(initialRole);
  const [perms, setPerms] = useState<MemberPermissionsPayload>(initialPermissions);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const roleOptions = ROLE_OPTIONS.filter((o) => {
    if (o.role === "OWNER") return mode === "EDIT" && (canGrantOwner || initialRole === "OWNER");
    if (o.role === "MANAGER") return initialRole === "MANAGER";
    return true;
  });
  const setPerm = <K extends keyof MemberPermissionsPayload>(key: K, value: MemberPermissionsPayload[K]) =>
    setPerms((p) => ({ ...p, [key]: value }));
  const noSections = !perms.canAccessCompanies && !perms.canAccessPeople && !perms.canAccessLeads && !perms.canAccessTasks;
  const who = mode === "INVITE" ? email.trim() : memberLabel || "Miembro";

  const submitData = async () => {
    if (mode === "EDIT" && !membershipId) return;
    setIsSubmitting(true);
    const result = await (mode === "INVITE"
      ? inviteMemberAction(tenantSlug, email.trim(), role, perms)
      : updateMemberPermissionsAction(tenantSlug, membershipId!, role, perms)
    ).catch(() => ({ error: NETWORK_ERROR }));
    setIsSubmitting(false);

    if ("error" in result) {
      toast.error(result.error);
      return;
    }
    if (mode === "INVITE") {
      if ("emailSent" in result && result.emailSent === false) {
        toast.warning("Invitación creada, pero no se pudo enviar el email. Puedes reenviarla más tarde.");
      } else {
        toast.success(`Invitación enviada a ${email.trim()}.`);
      }
    } else {
      toast.success("Permisos actualizados.");
    }
    onOpenChange(false);
  };

  const handleNext = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === "INVITE" && !EMAIL_RE.test(email.trim())) {
      setEmailError("Introduce un email válido.");
      return;
    }
    // Owners/admins have full access: no permissions step.
    if (isAdminRole(role)) void submitData();
    else setStep(2);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    void submitData();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !isSubmitting && onOpenChange(o)}>
      <DialogContent className="sm:max-w-xl p-0 gap-0 overflow-hidden bg-background">
        {step === 1 && (
          <form onSubmit={handleNext} noValidate className="flex flex-col min-w-0 max-h-[85dvh]">
            <div className="px-5 sm:px-6 py-5 border-b border-border/40 shrink-0">
              <DialogTitle className="text-lg font-semibold">{mode === "INVITE" ? "Invitar al equipo" : "Editar miembro"}</DialogTitle>
              <DialogDescription className="text-xs mt-1">
                {mode === "INVITE"
                  ? `Recibirá un email con un enlace para unirse. Cada miembro se suma a la suscripción: de ${MIN_SEAT_PRICE} a ${PLAN.price} € al mes por usuario, según el tamaño del equipo.`
                  : memberLabel}
              </DialogDescription>
            </div>

            <div className="p-5 sm:p-6 flex flex-col gap-6 overflow-y-auto">
              {mode === "INVITE" && (
                <div className="flex flex-col gap-2">
                  <label htmlFor="invite-email" className="text-xs font-semibold text-muted-foreground">
                    Correo electrónico
                  </label>
                  <Input
                    id="invite-email"
                    type="email"
                    inputMode="email"
                    autoComplete="off"
                    autoFocus
                    placeholder="nombre@empresa.com"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setEmailError(null);
                    }}
                    aria-invalid={emailError ? true : undefined}
                    aria-describedby={emailError ? "invite-email-error" : undefined}
                    className="h-10 border-border/60 shadow-sm"
                  />
                  {emailError && (
                    <p id="invite-email-error" className="text-[11px] text-red-600">
                      {emailError}
                    </p>
                  )}
                </div>
              )}

              <div className="flex flex-col gap-3" role="radiogroup" aria-labelledby="role-label">
                <span id="role-label" className="text-xs font-semibold text-muted-foreground">
                  Rol en el espacio de trabajo
                </span>
                {roleOptions.map(({ role: r, title, description, icon: Icon }) => (
                  <button
                    key={r}
                    type="button"
                    role="radio"
                    aria-checked={role === r}
                    onClick={() => setRole(r)}
                    className={cn(
                      "flex items-start gap-3 p-4 rounded-xl border text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[#2f6bff]/40",
                      role === r ? "border-[#2f6bff] bg-[#2f6bff]/5" : "border-border/60 hover:bg-muted/30"
                    )}
                  >
                    <Icon className={role === r ? "text-[#2f6bff] shrink-0" : "text-muted-foreground shrink-0"} size={20} />
                    <span className="flex flex-col flex-1">
                      <span className="text-sm font-semibold text-foreground">{title}</span>
                      <span className="text-xs text-muted-foreground mt-0.5">{description}</span>
                    </span>
                    <span
                      aria-hidden
                      className={cn(
                        "w-4 h-4 rounded-full border flex items-center justify-center mt-0.5 shrink-0",
                        role === r ? "border-[#2f6bff]" : "border-muted-foreground/30"
                      )}
                    >
                      {role === r && <span className="w-2 h-2 rounded-full bg-[#2f6bff]" />}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="px-5 sm:px-6 py-4 flex justify-end gap-2 border-t border-border/40 bg-muted/10 shrink-0">
              <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
                Cancelar
              </Button>
              <Button type="submit" disabled={isSubmitting || (mode === "INVITE" && !email.trim())} className="bg-[#2f6bff] hover:bg-[#1a55e8] text-white shadow-sm gap-2">
                {isSubmitting && <Loader2 size={16} className="animate-spin" />}
                {isAdminRole(role) ? (mode === "INVITE" ? "Enviar invitación" : "Guardar cambios") : "Siguiente: permisos"}
                {!isAdminRole(role) && <ArrowRight size={16} />}
              </Button>
            </div>
          </form>
        )}

        {step === 2 && (
          <form onSubmit={handleSave} className="flex flex-col min-w-0 max-h-[85dvh]">
            <div className="px-5 sm:px-6 py-5 border-b border-border/40 flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setStep(1)}
                aria-label="Volver al rol"
                className="p-1 hover:bg-muted rounded-md text-muted-foreground transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[#2f6bff]/40"
              >
                <ArrowLeft size={18} />
              </button>
              <div className="flex flex-col min-w-0">
                <DialogTitle className="text-lg font-semibold">Permisos</DialogTitle>
                <DialogDescription className="text-xs truncate">
                  {who} · {ROLE_LABELS[role]}
                </DialogDescription>
              </div>
            </div>

            <div className="p-5 sm:p-6 flex flex-col gap-8 overflow-y-auto w-full">
              {/* Visibility */}
              <fieldset className="flex flex-col gap-3">
                <legend className="mb-3">
                  <span className="block text-sm font-semibold text-foreground">Visibilidad</span>
                  <span className="block text-xs text-muted-foreground mt-0.5">Qué registros puede ver dentro de cada sección.</span>
                </legend>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="radiogroup" aria-label="Visibilidad">
                  {SCOPES.map((s) => (
                    <button
                      key={s.value}
                      type="button"
                      role="radio"
                      aria-checked={perms.visibilityScope === s.value}
                      onClick={() => setPerm("visibilityScope", s.value)}
                      className={cn(
                        "flex flex-col gap-1 p-3 rounded-lg border text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[#2f6bff]/40",
                        perms.visibilityScope === s.value ? "border-[#2f6bff] bg-[#2f6bff]/5" : "border-border/60 hover:bg-muted/30"
                      )}
                    >
                      <span className="text-sm font-semibold text-foreground">{s.title}</span>
                      <span className="text-[11px] text-muted-foreground">{s.description}</span>
                    </button>
                  ))}
                </div>
              </fieldset>

              {/* Sections */}
              <fieldset className="flex flex-col gap-3">
                <legend className="mb-3">
                  <span className="block text-sm font-semibold text-foreground">Secciones</span>
                  <span className="block text-xs text-muted-foreground mt-0.5">Las secciones desactivadas no aparecen en su menú y no puede acceder a sus datos.</span>
                </legend>
                <div className="flex flex-col border border-border/60 rounded-xl divide-y divide-border/40 overflow-hidden">
                  {SECTIONS.map(({ key, label, icon: Icon, tone }) => (
                    <label key={key} className="flex items-center justify-between gap-3 p-3 bg-background cursor-pointer">
                      <span className="flex items-center gap-2.5">
                        <span className={cn("w-6 h-6 rounded-md flex items-center justify-center", tone)} aria-hidden>
                          <Icon size={13} />
                        </span>
                        <span className="text-[13px] font-medium text-foreground">{label}</span>
                      </span>
                      <Switch checked={perms[key]} onCheckedChange={(v) => setPerm(key, v)} />
                    </label>
                  ))}
                </div>
                {noSections && <p className="text-[11px] text-amber-700 dark:text-amber-400">Sin ninguna sección solo verá el inicio y los ajustes.</p>}
              </fieldset>

              {/* Rights */}
              {role !== "READ_ONLY" && (
                <fieldset className="flex flex-col gap-3">
                  <legend className="mb-3">
                    <span className="block text-sm font-semibold text-foreground">Acciones</span>
                    <span className="block text-xs text-muted-foreground mt-0.5">Qué puede hacer con los registros que ve.</span>
                  </legend>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-4 gap-x-6">
                    {RIGHTS.map(({ key, label, danger }) => (
                      <label key={key} className="flex items-center gap-3 cursor-pointer">
                        <Switch checked={perms[key]} onCheckedChange={(v) => setPerm(key, v)} />
                        <span className={cn("text-[13px] font-medium", danger ? "text-destructive" : "text-foreground")}>{label}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              )}
            </div>

            <div className="px-5 sm:px-6 py-4 flex items-center justify-end gap-2 border-t border-border/40 bg-muted/10 shrink-0">
              <Button type="button" variant="ghost" onClick={() => setStep(1)} disabled={isSubmitting}>
                Atrás
              </Button>
              <Button type="submit" disabled={isSubmitting} className="bg-[#2f6bff] hover:bg-[#1a55e8] text-white shadow-sm gap-2">
                {isSubmitting ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                {mode === "INVITE" ? "Enviar invitación" : "Guardar cambios"}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
