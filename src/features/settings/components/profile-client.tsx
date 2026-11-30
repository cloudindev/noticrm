"use client";

import React, { useState } from "react";
import { toast } from "sonner";
import { KeyRound, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { initialsOf } from "@/lib/initials";
import { AvatarUpload } from "./avatar-upload";
import { changePassword, updateProfileDetails } from "../actions";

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
  const [saving, setSaving] = useState(false);

  const dirty = name.trim() !== saved.name || email.trim().toLowerCase() !== saved.email;

  async function saveDetails(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = await updateProfileDetails(tenantSlug, { name, email });
    setSaving(false);
    if ("error" in res) return toast.error(res.error);
    setSaved({ name: name.trim(), email: email.trim().toLowerCase() });
    toast.success(res.emailChanged ? "Perfil actualizado. Usa el nuevo email la próxima vez que inicies sesión." : "Perfil actualizado");
  }

  return (
    <div className="max-w-3xl mx-auto space-y-8 pb-12">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold tracking-tight">Perfil</h1>
        <p className="text-sm text-muted-foreground">Tus datos personales. Son los mismos en todos tus espacios de trabajo.</p>
      </div>

      <form onSubmit={saveDetails} className="bg-card border border-border/70 rounded-xl overflow-hidden">
        <div className="p-6 border-b border-border/40">
          <AvatarUpload
            currentImageUrl={user.image}
            userName={name || "Usuario"}
            userInitials={initialsOf(name || email || "U")}
            tenantSlug={tenantSlug}
          />
        </div>

        <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label htmlFor="profile-name" className="text-xs font-semibold">
              Nombre completo
            </label>
            <Input id="profile-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" className="h-9" />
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
              className="h-9"
            />
            <p className="text-[11px] text-muted-foreground">Es el email con el que inicias sesión.</p>
          </div>
        </div>

        <div className="px-6 py-3 bg-muted/20 border-t border-border/40 flex justify-end">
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
    const res = await changePassword(tenantSlug, { currentPassword: current, newPassword: next });
    setBusy(false);
    if ("error" in res) return toast.error(res.error);
    setCurrent("");
    setNext("");
    setConfirm("");
    toast.success("Contraseña actualizada");
  }

  return (
    <form onSubmit={submit} className="bg-card border border-border/70 rounded-xl overflow-hidden">
      <div className="p-6 pb-0">
        <h2 className="text-sm font-semibold flex items-center gap-2">
          <KeyRound size={15} className="text-muted-foreground" /> {hasPassword ? "Cambiar contraseña" : "Crear contraseña"}
        </h2>
        <p className="text-sm text-muted-foreground mt-1">Mínimo 8 caracteres.</p>
      </div>
      <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-4">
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
