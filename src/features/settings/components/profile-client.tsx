"use client";

import React, { useState } from "react";
import { toast } from "sonner";
import { signIn } from "next-auth/react";
import { KeyRound, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { initialsOf } from "@/lib/initials";
import { AvatarUpload } from "./avatar-upload";
import { changePassword, updateProfileDetails } from "../actions";

const NETWORK_ERROR = "No se pudo conectar con el servidor. Inténtalo de nuevo.";

interface ProfileClientProps {
  tenantSlug: string;
  user: {
    name: string | null;
    email: string | null;
    image: string | null;
    hasPassword: boolean;
  };
}

export function ProfileClient({ tenantSlug, user }: ProfileClientProps) {
  const [name, setName] = useState(user.name ?? "");
  const [email, setEmail] = useState(user.email ?? "");
  const [saved, setSaved] = useState({ name: user.name ?? "", email: user.email ?? "" });
  const [emailPassword, setEmailPassword] = useState("");
  const [saving, setSaving] = useState(false);

  const emailChanged = email.trim().toLowerCase() !== saved.email.toLowerCase();
  // Changing the login email needs the current password (only when the account has one).
  const needsPassword = emailChanged && user.hasPassword;
  const dirty = name.trim() !== saved.name || emailChanged;

  async function saveDetails(e: React.FormEvent) {
    e.preventDefault();
    if (needsPassword && !emailPassword) {
      toast.error("Confirma tu contraseña actual para cambiar el email.");
      document.getElementById("profile-email-password")?.focus();
      return;
    }
    setSaving(true);
    const res = await updateProfileDetails(tenantSlug, {
      name,
      email,
      currentPassword: needsPassword ? emailPassword : undefined,
    }).catch(() => ({ error: NETWORK_ERROR }));
    setSaving(false);
    if ("error" in res) return toast.error(res.error);
    setSaved({ name: name.trim(), email: email.trim().toLowerCase() });
    setEmailPassword("");
    toast.success(res.emailChanged ? "Perfil actualizado. Usa el nuevo email la próxima vez que inicies sesión." : "Perfil actualizado");
  }

  return (
    <div className="space-y-8 pb-12">
      <form onSubmit={saveDetails} className="bg-card border border-border/70 rounded-xl overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-border/40">
          <AvatarUpload
            currentImageUrl={user.image}
            userName={name || "Usuario"}
            userInitials={initialsOf(name || email || "U")}
            tenantSlug={tenantSlug}
          />
        </div>

        <div className="p-5 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label htmlFor="profile-name" className="text-xs font-semibold">
              Nombre completo
            </label>
            <Input id="profile-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required maxLength={80} className="h-9" />
          </div>
          <div className="space-y-2">
            <label htmlFor="profile-email" className="text-xs font-semibold">
              Correo electrónico
            </label>
            <Input
              id="profile-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
              aria-describedby="profile-email-hint"
              className="h-9"
            />
            <p id="profile-email-hint" className="text-[11px] text-muted-foreground">Es el email con el que inicias sesión.</p>
          </div>
          {needsPassword && (
            <div className="space-y-2 md:col-start-2">
              <label htmlFor="profile-email-password" className="text-xs font-semibold">
                Contraseña actual
              </label>
              <Input
                id="profile-email-password"
                type="password"
                value={emailPassword}
                onChange={(e) => setEmailPassword(e.target.value)}
                autoComplete="current-password"
                aria-describedby="profile-email-password-hint"
                className="h-9"
              />
              <p id="profile-email-password-hint" className="text-[11px] text-muted-foreground">
                Por seguridad, confírmala para cambiar el email de acceso.
              </p>
            </div>
          )}
        </div>

        <div className="px-5 sm:px-6 py-3 bg-muted/20 border-t border-border/40 flex justify-end">
          <Button type="submit" disabled={saving || !dirty} size="sm" className="bg-[#2f6bff] hover:bg-[#1a55e8] text-white gap-1.5">
            {saving && <Loader2 size={14} className="animate-spin" />}
            Guardar cambios
          </Button>
        </div>
      </form>

      <PasswordForm tenantSlug={tenantSlug} hasPassword={user.hasPassword} />
    </div>
  );
}

function PasswordForm({ tenantSlug, hasPassword }: { tenantSlug: string; hasPassword: boolean }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);

  const mismatch = confirm.length > 0 && next !== confirm;
  const canSubmit = (!hasPassword || current.length > 0) && next.length >= 8 && next === confirm && !busy;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setBusy(true);
    const res = await changePassword(tenantSlug, { currentPassword: current, newPassword: next }).catch(() => ({ error: NETWORK_ERROR }));
    if ("error" in res) {
      setBusy(false);
      return toast.error(res.error);
    }
    setCurrent("");
    setNext("");
    setConfirm("");
    // The change revoked every session (this one too): sign in again with the new password.
    const renewed = res.email
      ? await signIn("credentials", { redirect: false, email: res.email, password: next }).catch(() => null)
      : null;
    if (!renewed || renewed.error || renewed.url?.includes("error=")) {
      toast.success("Contraseña actualizada. Inicia sesión de nuevo con la nueva contraseña.");
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- session invalidated by the password change
      window.location.assign("/login");
      return;
    }
    setBusy(false);
    toast.success("Contraseña actualizada. Se ha cerrado la sesión en tus otros dispositivos.");
  }

  return (
    <form onSubmit={submit} className="bg-card border border-border/70 rounded-xl overflow-hidden">
      <div className="p-5 sm:p-6 pb-0 sm:pb-0">
        <h2 className="text-sm font-semibold flex items-center gap-2">
          <KeyRound size={15} className="text-muted-foreground" /> {hasPassword ? "Cambiar contraseña" : "Crear contraseña"}
        </h2>
        <p className="text-sm text-muted-foreground mt-1">Mínimo 8 caracteres.</p>
      </div>
      <div className="p-5 sm:p-6 grid grid-cols-1 md:grid-cols-3 gap-4">
        {hasPassword && (
          <div className="space-y-2">
            <label htmlFor="pw-current" className="text-xs font-semibold">
              Contraseña actual
            </label>
            <Input id="pw-current" type="password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" className="h-9" />
          </div>
        )}
        <div className="space-y-2">
          <label htmlFor="pw-new" className="text-xs font-semibold">
            Nueva contraseña
          </label>
          <Input id="pw-new" type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" minLength={8} className="h-9" />
        </div>
        <div className="space-y-2">
          <label htmlFor="pw-confirm" className="text-xs font-semibold">
            Repite la nueva contraseña
          </label>
          <Input
            id="pw-confirm"
            type="password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            autoComplete="new-password"
            aria-invalid={mismatch || undefined}
            className="h-9"
          />
          {mismatch && <p className="text-[11px] text-red-600">Las contraseñas no coinciden.</p>}
        </div>
      </div>
      <div className="px-6 py-3 bg-muted/20 border-t border-border/40 flex justify-end">
        <Button type="submit" disabled={!canSubmit} size="sm" variant="outline" className="gap-1.5">
          {busy && <Loader2 size={14} className="animate-spin" />}
          Actualizar contraseña
        </Button>
      </div>
    </form>
  );
}
