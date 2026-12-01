"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  ChevronDown,
  CircleAlert,
  ImagePlus,
  Loader2,
  Mail,
  PartyPopper,
  Plus,
  Sparkles,
  Target,
  Upload,
  UserPlus,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  AuthAlert,
  AuthHeader,
  NotiLogo,
  authInputClass,
  authLabelClass,
  authLinkClass,
  authPrimaryButtonClass,
  authSecondaryButtonClass,
  fieldErrorClass,
} from "@/features/auth/components/auth-ui";
import { checkWorkspaceSlugAction, createWorkspaceAction, inviteUsersAction, updateProfileAction, type SlugCheck } from "../actions";
import { sanitizeSlugInput, slugify, slugProblem, SLUG_MESSAGES } from "../slug";
import { OnboardingPreview, initialsOf, type OnboardingStepKey } from "./onboarding-preview";

type Props = {
  /** 1 = profile, 2 = workspace (used for `?new=1` when the user already has a workspace). */
  initialStep?: 1 | 2;
  initialName?: string;
  initialAvatarUrl?: string | null;
  email?: string | null;
  /** Where "Cancelar" goes when creating an additional workspace. */
  cancelHref?: string | null;
  pendingInvites?: { token: string; tenantName: string }[];
  year?: number;
};

const STEP_LABELS: Record<OnboardingStepKey, string> = {
  profile: "Tu perfil",
  workspace: "Espacio de trabajo",
  team: "Equipo",
  done: "Listo",
};

const COUNTRIES: [string, string][] = [
  ["ES", "España"],
  ["PT", "Portugal"],
  ["FR", "Francia"],
  ["DE", "Alemania"],
  ["IT", "Italia"],
  ["GB", "Reino Unido"],
  ["US", "Estados Unidos"],
  ["MX", "México"],
  ["AR", "Argentina"],
  ["CO", "Colombia"],
  ["CL", "Chile"],
  ["PE", "Perú"],
  ["OTHER", "Otro país"],
];

const MAX_IMAGE = 5 * 1024 * 1024;
const MAX_INVITES = 10;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Picked = { file: File; url: string } | null;
type InviteRow = { id: number; email: string; role: "MEMBER" | "ADMIN"; error?: string };

const selectClass =
  "h-10 w-full appearance-none rounded-lg border border-input bg-background pr-9 pl-3 text-base shadow-xs outline-none transition-colors focus-visible:border-[#2f6bff] focus-visible:ring-3 focus-visible:ring-[#2f6bff]/20 disabled:opacity-50 sm:text-[14px] dark:bg-input/30";

function prefersFinePointer() {
  return typeof window !== "undefined" && window.matchMedia("(pointer: fine)").matches;
}

function validateImage(file: File): string | null {
  if (!["image/png", "image/jpeg", "image/gif", "image/webp"].includes(file.type)) {
    return "Formato no admitido. Usa una imagen JPG, PNG, WebP o GIF.";
  }
  if (file.size > MAX_IMAGE) return "La imagen pesa más de 5 MB. Elige una más ligera.";
  return null;
}

/* ----------------------------------------------------------------------------
 * Small building blocks
 * ------------------------------------------------------------------------- */

function Progress({ steps, current }: { steps: OnboardingStepKey[]; current: OnboardingStepKey }) {
  const index = steps.indexOf(current);
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between text-[12px]">
        <span className="font-medium text-foreground">
          Paso {index + 1} de {steps.length}
          <span className="font-normal text-muted-foreground"> · {STEP_LABELS[current]}</span>
        </span>
      </div>
      <ol className="flex gap-1.5" aria-label="Progreso">
        {steps.map((s, i) => (
          <li
            key={s}
            aria-current={s === current ? "step" : undefined}
            aria-label={`${STEP_LABELS[s]}${i < index ? " (completado)" : ""}`}
            className={cn(
              "h-1 flex-1 rounded-full transition-colors duration-300",
              i <= index ? "bg-[#2f6bff]" : "bg-border"
            )}
          />
        ))}
      </ol>
    </div>
  );
}

function ImagePicker({
  id,
  label,
  hint,
  shape,
  picked,
  fallback,
  existingUrl,
  disabled,
  error,
  onPick,
  onClear,
}: {
  id: string;
  label: string;
  hint: string;
  shape: "circle" | "square";
  picked: Picked;
  fallback: React.ReactNode;
  existingUrl?: string | null;
  disabled?: boolean;
  error?: string | null;
  onPick: (file: File) => void;
  onClear: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const url = picked?.url ?? existingUrl ?? null;
  const radius = shape === "circle" ? "rounded-full" : "rounded-xl";

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-4">
        <button
          type="button"
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
          aria-label={url ? `Cambiar ${label.toLowerCase()}` : `Subir ${label.toLowerCase()}`}
          className={cn(
            "group relative flex size-16 shrink-0 items-center justify-center overflow-hidden border bg-muted/50 text-muted-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-[#2f6bff]/30 disabled:opacity-60",
            radius,
            url ? "border-border" : "border-dashed border-border",
            error && "border-destructive"
          )}
        >
          {url ? (
            // Local blob preview; next/image can't optimise blob URLs.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url} alt="" className={cn("size-full", shape === "circle" ? "object-cover" : "object-contain")} />
          ) : (
            fallback
          )}
          <span
            aria-hidden
            className="absolute inset-0 flex items-center justify-center bg-black/45 text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
          >
            <ImagePlus className="size-5" />
          </span>
        </button>
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-[13px] font-medium text-foreground">{label}</span>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <button
              type="button"
              disabled={disabled}
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded text-[13px] font-medium text-[#2f6bff] outline-none hover:underline focus-visible:underline disabled:opacity-60 dark:text-[#6f9bff]"
            >
              <Upload className="size-3.5" aria-hidden />
              {picked ? "Cambiar" : "Subir imagen"}
            </button>
            {picked && (
              <button
                type="button"
                disabled={disabled}
                onClick={onClear}
                className="rounded text-[13px] text-muted-foreground outline-none hover:text-foreground hover:underline focus-visible:underline"
              >
                Quitar
              </button>
            )}
          </div>
          <span className="text-[12px] text-muted-foreground">{hint}</span>
        </div>
        <input
          ref={inputRef}
          id={id}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) onPick(file);
          }}
        />
      </div>
      {error && (
        <p role="alert" className={fieldErrorClass}>
          {error}
        </p>
      )}
    </div>
  );
}

function Field({
  id,
  label,
  optional,
  error,
  hint,
  children,
}: {
  id: string;
  label: string;
  optional?: boolean;
  error?: string | null;
  hint?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className={authLabelClass}>
        {label}
        {optional && <span className="font-normal text-muted-foreground"> (opcional)</span>}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className={fieldErrorClass}>
          {error}
        </p>
      ) : (
        hint
      )}
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Wizard
 * ------------------------------------------------------------------------- */

export function OnboardingWizard({
  initialStep = 1,
  initialName = "",
  initialAvatarUrl = null,
  email = null,
  cancelHref = null,
  pendingInvites = [],
  year,
}: Props) {
  const steps: OnboardingStepKey[] = initialStep === 2 ? ["workspace", "team", "done"] : ["profile", "workspace", "team", "done"];
  const isAdditional = initialStep === 2;
  const [step, setStep] = useState<OnboardingStepKey>(steps[0]!);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Profile
  const [profile, setProfile] = useState(() => {
    const [firstName = "", ...rest] = initialName.trim().split(/\s+/);
    return { firstName, lastName: rest.join(" ") };
  });
  const [avatar, setAvatar] = useState<Picked>(null);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [profileErrors, setProfileErrors] = useState<{ firstName?: string }>({});

  // Workspace
  const [workspace, setWorkspace] = useState({ companyName: "", handle: "", billingCountry: "ES" });
  const [handleEdited, setHandleEdited] = useState(false);
  const [handleTouched, setHandleTouched] = useState(false);
  const [logo, setLogo] = useState<Picked>(null);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [workspaceErrors, setWorkspaceErrors] = useState<{ companyName?: string; handle?: string }>({});
  const [slugCheck, setSlugCheck] = useState<{ handle: string; result: SlugCheck | null } | null>(null);
  const [created, setCreated] = useState<{ slug: string; name: string } | null>(null);

  // Team
  const nextRowId = useRef(2);
  /** Row whose email input should take focus when it mounts (set by "Añadir otra persona"). */
  const focusRowId = useRef<number | null>(null);
  const [invites, setInvites] = useState<InviteRow[]>([{ id: 1, email: "", role: "MEMBER" }]);
  const [sentInvites, setSentInvites] = useState<string[]>([]);
  const [navigating, setNavigating] = useState(false);

  /* Object URLs and the debounce timer are released on unmount. */
  const objectUrls = useRef<string[]>([]);
  const checkTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const checkSeq = useRef(0);
  useEffect(() => {
    const urls = objectUrls;
    const timer = checkTimer;
    return () => {
      urls.current.forEach((u) => URL.revokeObjectURL(u));
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  /** Focuses the first field of a step on mount (desktop only: avoids popping the mobile keyboard). */
  const autoFocus = useCallback((el: HTMLElement | null) => {
    if (el && prefersFinePointer()) el.focus({ preventScroll: true });
  }, []);

  const focusNewRow = useCallback((el: HTMLInputElement | null) => {
    if (el && focusRowId.current !== null && el.id === `invite-${focusRowId.current}`) {
      focusRowId.current = null;
      el.focus();
    }
  }, []);

  function go(next: OnboardingStepKey) {
    setFormError(null);
    setStep(next);
    window.scrollTo({ top: 0 });
  }

  function pickImage(file: File, set: (p: Picked) => void, setError: (e: string | null) => void, previous: Picked) {
    const problem = validateImage(file);
    if (problem) {
      setError(problem);
      return;
    }
    if (previous) URL.revokeObjectURL(previous.url);
    const url = URL.createObjectURL(file);
    objectUrls.current.push(url);
    setError(null);
    set({ file, url });
  }

  /* ---------------------------- Slug availability ---------------------------- */

  function scheduleSlugCheck(handle: string) {
    if (checkTimer.current) clearTimeout(checkTimer.current);
    const seq = ++checkSeq.current;
    if (slugProblem(handle)) return;
    checkTimer.current = setTimeout(async () => {
      let result: SlugCheck | null = null;
      try {
        const res = await checkWorkspaceSlugAction(handle);
        result = "error" in res ? null : res;
      } catch {
        result = null;
      }
      if (seq === checkSeq.current) setSlugCheck({ handle, result });
    }, 350);
  }

  function setHandle(handle: string, edited: boolean) {
    setWorkspace((w) => ({ ...w, handle }));
    if (edited) setHandleEdited(true);
    setWorkspaceErrors((e) => ({ ...e, handle: undefined }));
    scheduleSlugCheck(handle);
  }

  const handle = workspace.handle;
  const localSlugProblem = slugProblem(handle);
  const checked = slugCheck && slugCheck.handle === handle ? slugCheck.result : undefined;
  type SlugStatus = "idle" | "invalid" | "checking" | "available" | "taken" | "unknown";
  const slugStatus: SlugStatus = !handle
    ? "idle"
    : localSlugProblem
      ? "invalid"
      : checked === undefined
        ? "checking"
        : checked === null
          ? "unknown"
          : checked.available
            ? "available"
            : "taken";
  const slugMessage =
    workspaceErrors.handle ??
    (slugStatus === "invalid" && localSlugProblem && (handleTouched || localSlugProblem !== "short")
      ? SLUG_MESSAGES[localSlugProblem]
      : slugStatus === "taken" && checked && !checked.available
        ? checked.reason
        : null);
  const slugSuggestion = slugStatus === "taken" && checked && !checked.available ? checked.suggestion : null;

  /* --------------------------------- Submits --------------------------------- */

  async function submitProfile(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!profile.firstName.trim()) {
      setProfileErrors({ firstName: "Introduce tu nombre." });
      document.getElementById("firstName")?.focus();
      return;
    }
    setBusy(true);
    setFormError(null);
    const fd = new FormData();
    fd.append("firstName", profile.firstName.trim());
    fd.append("lastName", profile.lastName.trim());
    if (avatar) fd.append("avatar", avatar.file);
    try {
      const res = await updateProfileAction(fd);
      if ("error" in res) {
        setFormError(res.error);
        return;
      }
      if (res.avatarUploaded === false) {
        toast.warning("No hemos podido subir tu foto", {
          description: "Puedes añadirla más tarde en Ajustes → Perfil. Seguimos con la configuración.",
        });
      }
      go("workspace");
    } catch {
      setFormError("No hemos podido guardar tu perfil. Revisa tu conexión e inténtalo de nuevo.");
    } finally {
      setBusy(false);
    }
  }

  async function submitWorkspace(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const errors: { companyName?: string; handle?: string } = {};
    const companyName = workspace.companyName.trim();
    if (companyName.length < 2) errors.companyName = companyName ? "El nombre es demasiado corto." : "Introduce el nombre de tu empresa.";
    const problem = slugProblem(handle);
    if (problem) errors.handle = SLUG_MESSAGES[problem];
    else if (slugStatus === "taken" && checked && !checked.available) errors.handle = checked.reason;
    if (errors.companyName || errors.handle) {
      setWorkspaceErrors(errors);
      setHandleTouched(true);
      document.getElementById(errors.companyName ? "companyName" : "handle")?.focus();
      return;
    }

    setBusy(true);
    setFormError(null);
    const fd = new FormData();
    fd.append("companyName", companyName);
    fd.append("workspaceHandle", handle);
    fd.append("billingCountry", workspace.billingCountry);
    if (logo) fd.append("logo", logo.file);
    try {
      const res = await createWorkspaceAction(fd);
      if ("error" in res) {
        if (res.field === "workspaceHandle") {
          setWorkspaceErrors({ handle: res.error });
          setSlugCheck(null);
          scheduleSlugCheck(handle);
          document.getElementById("handle")?.focus();
        } else {
          setFormError(res.error);
        }
        return;
      }
      if (res.logoUploaded === false) {
        toast.warning("No hemos podido subir el logo", {
          description: "Tu espacio de trabajo está creado. Puedes añadir el logo más tarde en Ajustes → General.",
        });
      }
      setCreated({ slug: res.slug, name: companyName });
      go("team");
    } catch {
      setFormError("No hemos podido crear el espacio de trabajo. Revisa tu conexión e inténtalo de nuevo.");
    } finally {
      setBusy(false);
    }
  }

  const filledInvites = invites.filter((i) => i.email.trim());

  async function submitInvites(e?: React.FormEvent) {
    e?.preventDefault();
    if (busy || !created) return;
    if (filledInvites.length === 0) return go("done");

    // Client-side checks first (the server validates again).
    const seen = new Set<string>();
    const own = email?.trim().toLowerCase();
    let hasErrors = false;
    const checkedRows = invites.map((row) => {
      const value = row.email.trim().toLowerCase();
      let error: string | undefined;
      if (!value) error = undefined;
      else if (!EMAIL_RE.test(value)) error = "Introduce un email válido.";
      else if (own && value === own) error = "Ya formas parte del espacio de trabajo.";
      else if (seen.has(value)) error = "Este email está repetido.";
      seen.add(value);
      if (error) hasErrors = true;
      return { ...row, error };
    });
    if (hasErrors) {
      setInvites(checkedRows);
      const first = checkedRows.find((r) => r.error);
      if (first) document.getElementById(`invite-${first.id}`)?.focus();
      return;
    }

    setBusy(true);
    setFormError(null);
    try {
      const res = await inviteUsersAction(
        created.slug,
        filledInvites.map((i) => ({ email: i.email.trim(), role: i.role }))
      );
      if ("error" in res) {
        setFormError(res.error);
        return;
      }
      const sent = [...sentInvites, ...res.sent];
      setSentInvites(sent);
      if (res.failed.length > 0) {
        // Keep only the failed rows, with their error, so the user can fix them or skip.
        const failed = new Map(res.failed.map((f) => [f.email, f.error]));
        setInvites(
          invites
            .filter((i) => failed.has(i.email.trim().toLowerCase()))
            .map((i) => ({ ...i, error: failed.get(i.email.trim().toLowerCase()) }))
        );
        if (res.sent.length > 0) {
          toast.success(res.sent.length === 1 ? "1 invitación enviada" : `${res.sent.length} invitaciones enviadas`);
        }
        return;
      }
      go("done");
    } catch {
      setFormError("No hemos podido enviar las invitaciones. Revisa tu conexión e inténtalo de nuevo.");
    } finally {
      setBusy(false);
    }
  }

  function goToWorkspace() {
    if (!created || navigating) return;
    setNavigating(true);
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- new workspace membership: reload so the session/layout pick it up
    window.location.assign(`/${created.slug}/home`);
  }

  function updateInvite(id: number, patch: Partial<InviteRow>) {
    setInvites((rows) => rows.map((r) => (r.id === id ? { ...r, ...patch, error: "email" in patch ? undefined : r.error } : r)));
  }

  function addInviteRow() {
    if (invites.length >= MAX_INVITES) return;
    const id = nextRowId.current++;
    focusRowId.current = id;
    setInvites((rows) => [...rows, { id, email: "", role: "MEMBER" }]);
  }

  const fullName = [profile.firstName, profile.lastName].map((s) => s.trim()).filter(Boolean).join(" ");
  const firstName = profile.firstName.trim();

  /* ---------------------------------- Render --------------------------------- */

  return (
    <div className="grid min-h-svh bg-background lg:grid-cols-[minmax(460px,1fr)_minmax(0,1.08fr)]">
      <div className="flex min-h-svh flex-col px-5 py-5 sm:px-10 sm:py-7">
        <header className="flex items-center justify-between gap-4">
          <NotiLogo />
          {email && (
            <div className="flex min-w-0 items-center gap-3 text-[12.5px] text-muted-foreground">
              <span className="hidden truncate sm:inline" title={email}>
                {email}
              </span>
              <Link
                href="/signout"
                className="shrink-0 rounded font-medium text-foreground/80 outline-none hover:text-foreground hover:underline focus-visible:underline"
              >
                Cerrar sesión
              </Link>
            </div>
          )}
        </header>

        <main className="flex flex-1 items-start justify-center pt-10 pb-10 sm:items-center sm:py-12">
          <div className="flex w-full max-w-[400px] flex-col gap-7">
            <Progress steps={steps} current={step} />

            {(step === "profile" || step === "workspace") && pendingInvites.length > 0 && (
              <div className="flex flex-col gap-2 rounded-lg border border-[#2f6bff]/25 bg-[#2f6bff]/[0.04] px-3.5 py-3 dark:bg-[#2f6bff]/10">
                <p className="flex items-center gap-2 text-[13px] font-medium text-foreground">
                  <Mail className="size-4 text-[#2f6bff] dark:text-[#8eb0ff]" aria-hidden />
                  {pendingInvites.length === 1 ? "Tienes una invitación pendiente" : "Tienes invitaciones pendientes"}
                </p>
                <ul className="flex flex-col gap-1">
                  {pendingInvites.map((i) => (
                    <li key={i.token} className="flex items-center justify-between gap-3 pl-6 text-[13px]">
                      <span className="truncate text-muted-foreground">{i.tenantName}</span>
                      <Link href={`/invite?token=${i.token}`} className={cn(authLinkClass, "shrink-0")}>
                        Unirme
                      </Link>
                    </li>
                  ))}
                </ul>
                <p className="pl-6 text-[12px] text-muted-foreground">O continúa para crear tu propio espacio de trabajo.</p>
              </div>
            )}

            {/* ------------------------------ Profile ------------------------------ */}
            {step === "profile" && (
              <section key="profile" className="flex flex-col gap-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
                <AuthHeader title="Cuéntanos sobre ti" description="Tu equipo verá tu nombre y tu foto en tareas, notas y oportunidades." />
                <form onSubmit={submitProfile} noValidate className="flex flex-col gap-5">
                  {formError && <AuthAlert>{formError}</AuthAlert>}
                  <ImagePicker
                    id="avatar"
                    label="Foto de perfil"
                    hint="Opcional · JPG, PNG o WebP · máx. 5 MB"
                    shape="circle"
                    picked={avatar}
                    existingUrl={initialAvatarUrl}
                    disabled={busy}
                    error={avatarError}
                    fallback={
                      firstName ? (
                        <span className="text-[18px] font-semibold text-muted-foreground">{initialsOf(fullName)}</span>
                      ) : (
                        <ImagePlus className="size-5" aria-hidden />
                      )
                    }
                    onPick={(f) => pickImage(f, setAvatar, setAvatarError, avatar)}
                    onClear={() => {
                      if (avatar) URL.revokeObjectURL(avatar.url);
                      setAvatar(null);
                    }}
                  />
                  <div className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 min-[420px]:gap-3">
                    <Field id="firstName" label="Nombre" error={profileErrors.firstName}>
                      <Input
                        id="firstName"
                        ref={autoFocus}
                        autoComplete="given-name"
                        value={profile.firstName}
                        disabled={busy}
                        aria-invalid={!!profileErrors.firstName || undefined}
                        aria-describedby={profileErrors.firstName ? "firstName-error" : undefined}
                        placeholder="Ana"
                        maxLength={60}
                        className={authInputClass}
                        onChange={(e) => {
                          setProfile((p) => ({ ...p, firstName: e.target.value }));
                          if (profileErrors.firstName) setProfileErrors({});
                        }}
                      />
                    </Field>
                    <Field id="lastName" label="Apellidos" optional>
                      <Input
                        id="lastName"
                        autoComplete="family-name"
                        value={profile.lastName}
                        disabled={busy}
                        placeholder="García"
                        maxLength={60}
                        className={authInputClass}
                        onChange={(e) => setProfile((p) => ({ ...p, lastName: e.target.value }))}
                      />
                    </Field>
                  </div>
                  <Button type="submit" disabled={busy} className={cn("mt-1", authPrimaryButtonClass)}>
                    {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
                    {busy ? (avatar ? "Subiendo foto…" : "Guardando…") : "Continuar"}
                    {!busy && <ArrowRight className="size-4" aria-hidden />}
                  </Button>
                </form>
              </section>
            )}

            {/* ----------------------------- Workspace ----------------------------- */}
            {step === "workspace" && (
              <section key="workspace" className="flex flex-col gap-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
                <AuthHeader
                  title={isAdditional ? "Nuevo espacio de trabajo" : "Crea tu espacio de trabajo"}
                  description="Es el espacio compartido de tu empresa: contactos, oportunidades y facturas en un solo lugar."
                />
                <form onSubmit={submitWorkspace} noValidate className="flex flex-col gap-5">
                  {formError && <AuthAlert>{formError}</AuthAlert>}
                  <ImagePicker
                    id="logo"
                    label="Logo de la empresa"
                    hint="Opcional · aparece en presupuestos y facturas"
                    shape="square"
                    picked={logo}
                    disabled={busy}
                    error={logoError}
                    fallback={
                      workspace.companyName.trim() ? (
                        <span className="text-[20px] font-semibold text-muted-foreground">
                          {workspace.companyName.trim()[0]!.toUpperCase()}
                        </span>
                      ) : (
                        <Building2 className="size-5" aria-hidden />
                      )
                    }
                    onPick={(f) => pickImage(f, setLogo, setLogoError, logo)}
                    onClear={() => {
                      if (logo) URL.revokeObjectURL(logo.url);
                      setLogo(null);
                    }}
                  />

                  <Field id="companyName" label="Nombre de la empresa" error={workspaceErrors.companyName}>
                    <Input
                      id="companyName"
                      ref={autoFocus}
                      autoComplete="organization"
                      value={workspace.companyName}
                      disabled={busy}
                      maxLength={80}
                      aria-invalid={!!workspaceErrors.companyName || undefined}
                      aria-describedby={workspaceErrors.companyName ? "companyName-error" : undefined}
                      placeholder="Acme Soluciones S.L."
                      className={authInputClass}
                      onChange={(e) => {
                        const companyName = e.target.value;
                        setWorkspace((w) => ({ ...w, companyName }));
                        if (workspaceErrors.companyName) setWorkspaceErrors((er) => ({ ...er, companyName: undefined }));
                        if (!handleEdited) setHandle(slugify(companyName), false);
                      }}
                    />
                  </Field>

                  <Field
                    id="handle"
                    label="Dirección del espacio de trabajo"
                    error={slugMessage}
                    hint={
                      <p id="handle-hint" className="text-[12.5px] text-muted-foreground" aria-live="polite">
                        {slugStatus === "available" ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                            <Check className="size-3.5" aria-hidden />
                            noticrm.com/{handle} está disponible
                          </span>
                        ) : slugStatus === "checking" ? (
                          "Comprobando disponibilidad…"
                        ) : slugStatus === "unknown" ? (
                          "No hemos podido comprobar la disponibilidad; lo verificaremos al crear el espacio."
                        ) : (
                          "Minúsculas, números y guiones. Podrás compartir esta dirección con tu equipo."
                        )}
                      </p>
                    }
                  >
                    <div
                      className={cn(
                        "flex h-10 items-center overflow-hidden rounded-lg border border-input bg-background shadow-xs transition-colors focus-within:border-[#2f6bff] focus-within:ring-3 focus-within:ring-[#2f6bff]/20 dark:bg-input/30",
                        slugMessage && "border-destructive focus-within:border-destructive focus-within:ring-destructive/20"
                      )}
                    >
                      <span className="flex h-full shrink-0 items-center border-r border-input bg-muted/50 px-3 text-[13px] text-muted-foreground select-none">
                        noticrm.com/
                      </span>
                      <input
                        id="handle"
                        value={handle}
                        disabled={busy}
                        inputMode="url"
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                        maxLength={30}
                        placeholder="acme"
                        aria-invalid={!!slugMessage || undefined}
                        aria-describedby={slugMessage ? "handle-error" : "handle-hint"}
                        className="h-full min-w-0 flex-1 bg-transparent px-2.5 text-base text-foreground outline-none placeholder:text-muted-foreground sm:text-[14px]"
                        onChange={(e) => setHandle(sanitizeSlugInput(e.target.value), true)}
                        onBlur={() => {
                          setHandleTouched(true);
                          // Drop a dangling trailing hyphen when leaving the field.
                          if (handle.endsWith("-")) setHandle(handle.replace(/-+$/, ""), true);
                        }}
                      />
                      <span className="flex w-9 shrink-0 items-center justify-center" aria-hidden>
                        {slugStatus === "checking" && <Loader2 className="size-4 animate-spin text-muted-foreground" />}
                        {slugStatus === "available" && <Check className="size-4 text-emerald-600 dark:text-emerald-400" />}
                        {(slugStatus === "taken" || (slugStatus === "invalid" && slugMessage)) && (
                          <CircleAlert className="size-4 text-destructive" />
                        )}
                      </span>
                    </div>
                  </Field>
                  {slugSuggestion && (
                    <p className="-mt-3 text-[12.5px] text-muted-foreground">
                      Prueba con{" "}
                      <button
                        type="button"
                        className={cn(authLinkClass, "rounded")}
                        onClick={() => {
                          setHandle(slugSuggestion, true);
                          document.getElementById("handle")?.focus();
                        }}
                      >
                        {slugSuggestion}
                      </button>
                    </p>
                  )}

                  <Field
                    id="billingCountry"
                    label="País"
                    hint={<p className="text-[12.5px] text-muted-foreground">Lo usamos para impuestos y formatos de facturación.</p>}
                  >
                    <div className="relative">
                      <select
                        id="billingCountry"
                        className={selectClass}
                        value={workspace.billingCountry}
                        disabled={busy}
                        onChange={(e) => setWorkspace((w) => ({ ...w, billingCountry: e.target.value }))}
                      >
                        {COUNTRIES.map(([code, label]) => (
                          <option key={code} value={code}>
                            {label}
                          </option>
                        ))}
                      </select>
                      <ChevronDown
                        className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground"
                        aria-hidden
                      />
                    </div>
                  </Field>

                  <div className="mt-1 flex flex-col-reverse gap-2.5 min-[420px]:flex-row">
                    {steps.includes("profile") ? (
                      <Button
                        type="button"
                        variant="outline"
                        disabled={busy}
                        onClick={() => go("profile")}
                        className={cn(authSecondaryButtonClass, "min-[420px]:w-auto min-[420px]:px-4")}
                      >
                        <ArrowLeft className="size-4" aria-hidden />
                        Atrás
                      </Button>
                    ) : cancelHref ? (
                      <Link
                        href={cancelHref}
                        className="inline-flex h-10 items-center justify-center rounded-lg border border-border bg-background px-4 text-[14px] font-medium shadow-xs outline-none transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/40 min-[420px]:w-auto dark:bg-input/30"
                      >
                        Cancelar
                      </Link>
                    ) : null}
                    <Button type="submit" disabled={busy} className={cn(authPrimaryButtonClass, "min-[420px]:flex-1")}>
                      {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
                      {busy ? (logo ? "Creando espacio y subiendo logo…" : "Creando espacio…") : "Crear espacio de trabajo"}
                    </Button>
                  </div>
                  {!isAdditional && (
                    <p className="-mt-1 text-center text-[12px] text-muted-foreground">
                      Empiezas con 14 días de prueba gratis · sin tarjeta
                    </p>
                  )}
                </form>
              </section>
            )}

            {/* -------------------------------- Team ------------------------------- */}
            {step === "team" && (
              <section key="team" className="flex flex-col gap-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
                <AuthHeader
                  title="Invita a tu equipo"
                  description={
                    <>
                      Añade a tus compañeros a <span className="font-medium text-foreground">{created?.name}</span>. Recibirán un email
                      con un enlace para unirse.
                    </>
                  }
                />
                <form onSubmit={submitInvites} noValidate className="flex flex-col gap-5">
                  {formError && <AuthAlert>{formError}</AuthAlert>}
                  {sentInvites.length > 0 && (
                    <AuthAlert variant="success">
                      {sentInvites.length === 1 ? "Invitación enviada a " : "Invitaciones enviadas a "}
                      <span className="font-medium">{sentInvites.join(", ")}</span>.
                    </AuthAlert>
                  )}
                  <div className="flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                      <span className={authLabelClass}>Emails de tus compañeros</span>
                      <span className="text-[12px] text-muted-foreground">Rol</span>
                    </div>
                    {invites.map((row, idx) => (
                      <div key={row.id} className="flex flex-col gap-1">
                        <div className="flex items-center gap-2">
                          <Input
                            id={`invite-${row.id}`}
                            ref={idx === 0 ? autoFocus : focusNewRow}
                            type="email"
                            inputMode="email"
                            autoComplete="off"
                            autoCapitalize="none"
                            spellCheck={false}
                            aria-label={`Email del compañero ${idx + 1}`}
                            aria-invalid={!!row.error || undefined}
                            aria-describedby={row.error ? `invite-${row.id}-error` : undefined}
                            placeholder={idx === 0 ? "nombre@empresa.com" : "otro@empresa.com"}
                            value={row.email}
                            disabled={busy}
                            className={cn(authInputClass, "flex-1")}
                            onChange={(e) => updateInvite(row.id, { email: e.target.value })}
                          />
                          <div className="relative w-[124px] shrink-0">
                            <select
                              aria-label={`Rol del compañero ${idx + 1}`}
                              value={row.role}
                              disabled={busy}
                              className={cn(selectClass, "pl-2.5")}
                              onChange={(e) => updateInvite(row.id, { role: e.target.value === "ADMIN" ? "ADMIN" : "MEMBER" })}
                            >
                              <option value="MEMBER">Miembro</option>
                              <option value="ADMIN">Admin</option>
                            </select>
                            <ChevronDown
                              className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-muted-foreground"
                              aria-hidden
                            />
                          </div>
                          {invites.length > 1 && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              disabled={busy}
                              aria-label={`Quitar compañero ${idx + 1}`}
                              className="size-10 shrink-0 rounded-lg text-muted-foreground"
                              onClick={() => setInvites((rows) => rows.filter((r) => r.id !== row.id))}
                            >
                              <X className="size-4" aria-hidden />
                            </Button>
                          )}
                        </div>
                        {row.error && (
                          <p id={`invite-${row.id}-error`} className={fieldErrorClass}>
                            {row.error}
                          </p>
                        )}
                      </div>
                    ))}
                    {invites.length < MAX_INVITES && (
                      <button
                        type="button"
                        onClick={addInviteRow}
                        disabled={busy}
                        className="inline-flex w-fit items-center gap-1.5 rounded text-[13px] font-medium text-[#2f6bff] outline-none hover:underline focus-visible:underline disabled:opacity-60 dark:text-[#6f9bff]"
                      >
                        <Plus className="size-3.5" aria-hidden />
                        Añadir otra persona
                      </button>
                    )}
                    <p className="text-[12px] leading-relaxed text-muted-foreground">
                      Los <span className="font-medium text-foreground/80">miembros</span> trabajan con contactos, oportunidades y
                      tareas. Los <span className="font-medium text-foreground/80">admins</span> además gestionan ajustes, equipo y
                      facturación.
                    </p>
                  </div>

                  <div className="flex flex-col gap-2.5">
                    <Button type="submit" disabled={busy} className={authPrimaryButtonClass}>
                      {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <UserPlus className="size-4" aria-hidden />}
                      {busy
                        ? "Enviando invitaciones…"
                        : filledInvites.length > 1
                          ? `Enviar ${filledInvites.length} invitaciones`
                          : filledInvites.length === 1
                            ? "Enviar invitación"
                            : "Continuar sin invitar"}
                    </Button>
                    {filledInvites.length > 0 && (
                      <Button
                        type="button"
                        variant="ghost"
                        disabled={busy}
                        onClick={() => go("done")}
                        className="h-10 w-full rounded-lg text-[14px] font-medium text-muted-foreground"
                      >
                        Omitir por ahora
                      </Button>
                    )}
                  </div>
                </form>
              </section>
            )}

            {/* -------------------------------- Done ------------------------------- */}
            {step === "done" && created && (
              <section key="done" className="flex flex-col gap-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
                <AuthHeader
                  icon={<PartyPopper className="text-[#2f6bff] dark:text-[#8eb0ff]" />}
                  title={firstName ? `¡Todo listo, ${firstName}!` : "¡Todo listo!"}
                  description={
                    <>
                      <span className="font-medium text-foreground">{created.name}</span> ya está preparado en{" "}
                      <span className="font-medium break-all text-foreground">noticrm.com/{created.slug}</span>.
                    </>
                  }
                />
                <div className="flex flex-col divide-y divide-border rounded-lg border border-border bg-card text-[13px] shadow-xs">
                  <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                    <span className="text-muted-foreground">Prueba gratuita</span>
                    <span className="font-medium text-foreground">14 días · sin tarjeta</span>
                  </div>
                  <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                    <span className="text-muted-foreground">Invitaciones enviadas</span>
                    <span className="font-medium text-foreground tabular-nums">{sentInvites.length}</span>
                  </div>
                </div>
                <div className="flex flex-col gap-2.5">
                  <p className="text-[12px] font-medium tracking-wide text-muted-foreground uppercase">Para empezar</p>
                  {[
                    { icon: Building2, title: "Importa tus contactos", text: "Sube un CSV o añade tus primeras empresas." },
                    { icon: Target, title: "Crea tu primera oportunidad", text: "Sigue cada venta en el tablero." },
                    { icon: Sparkles, title: "Pregunta al asistente de IA", text: "Sobre tus clientes, tareas y ventas." },
                  ].map(({ icon: Icon, title, text }) => (
                    <div key={title} className="flex items-start gap-3">
                      <span className="flex size-7 shrink-0 items-center justify-center rounded-md border border-border bg-card text-[#2f6bff] shadow-xs dark:text-[#8eb0ff]">
                        <Icon className="size-3.5" aria-hidden />
                      </span>
                      <div className="leading-snug">
                        <div className="text-[13.5px] font-medium text-foreground">{title}</div>
                        <div className="text-[12.5px] text-muted-foreground">{text}</div>
                      </div>
                    </div>
                  ))}
                </div>
                <Button ref={autoFocus} type="button" disabled={navigating} onClick={goToWorkspace} className={authPrimaryButtonClass}>
                  {navigating && <Loader2 className="size-4 animate-spin" aria-hidden />}
                  {navigating ? "Abriendo tu espacio…" : "Ir a mi espacio de trabajo"}
                  {!navigating && <ArrowRight className="size-4" aria-hidden />}
                </Button>
              </section>
            )}
          </div>
        </main>

        <footer className="flex flex-col-reverse items-center gap-2 text-[12px] text-muted-foreground sm:flex-row sm:justify-between">
          <span>© {year ?? 2026} NotiCRM</span>
          <nav aria-label="Legal" className="flex items-center gap-4">
            <Link href="/terms" className="outline-none hover:text-foreground focus-visible:text-foreground focus-visible:underline">
              Términos
            </Link>
            <Link href="/privacy" className="outline-none hover:text-foreground focus-visible:text-foreground focus-visible:underline">
              Privacidad
            </Link>
            <a href="mailto:hola@noticrm.com" className="outline-none hover:text-foreground focus-visible:text-foreground focus-visible:underline">
              Ayuda
            </a>
          </nav>
        </footer>
      </div>

      <aside className="sticky top-0 hidden h-svh border-l border-border bg-[#f7f8fa] lg:block dark:bg-muted/20">
        <OnboardingPreview
          step={step}
          fullName={fullName}
          avatarUrl={avatar?.url ?? initialAvatarUrl}
          companyName={workspace.companyName}
          handle={handle}
          logoUrl={logo?.url ?? null}
          invitees={step === "done" ? sentInvites : filledInvites.map((i) => i.email.trim()).filter((e) => EMAIL_RE.test(e))}
        />
      </aside>
    </div>
  );
}
