import React from "react";
import { Building2, CheckCircle2, Circle, Home, ListTodo, Mail, Sparkles, Target, Users } from "lucide-react";
import { cn } from "@/lib/utils";

/*
 * Right-hand panel of the onboarding wizard: a decorative, live preview of the workspace being set
 * up (name, logo, handle, avatar, invited teammates). Visual language matches AuthShowcase.
 */

export type OnboardingStepKey = "profile" | "workspace" | "team" | "done";

type Props = {
  step: OnboardingStepKey;
  fullName: string;
  avatarUrl: string | null;
  companyName: string;
  handle: string;
  logoUrl: string | null;
  invitees: string[];
};

const COPY: Record<OnboardingStepKey, { eyebrow: string; title: string; text: string }> = {
  profile: {
    eyebrow: "Tu perfil",
    title: "Así te verá tu equipo.",
    text: "Tu nombre y tu foto aparecen en las tareas, notas y oportunidades que gestiones.",
  },
  workspace: {
    eyebrow: "Tu espacio de trabajo",
    title: "Un espacio para toda tu empresa.",
    text: "Contactos, oportunidades, presupuestos y facturas, compartidos con tu equipo y con tu marca.",
  },
  team: {
    eyebrow: "Tu equipo",
    title: "Vender es un deporte de equipo.",
    text: "Invita a tus compañeros: cada uno con su rol y sus permisos. Solo pagas por los usuarios activos.",
  },
  done: {
    eyebrow: "Todo listo",
    title: "Tu CRM está preparado.",
    text: "Empieza por importar tus contactos o crear tu primera oportunidad. Tienes 14 días gratis.",
  },
};

const TONES = ["bg-rose-500", "bg-sky-500", "bg-amber-500", "bg-emerald-500", "bg-violet-500", "bg-cyan-600"];

export function initialsOf(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "";
  return ((parts[0]![0] ?? "") + (parts.length > 1 ? (parts[parts.length - 1]![0] ?? "") : "")).toUpperCase();
}

function Avatar({ name, url, className }: { name: string; url: string | null; className?: string }) {
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#2f6bff] font-semibold text-white",
        className
      )}
    >
      {url ? (
        // Local blob preview; next/image can't optimise blob URLs.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" className="size-full object-cover" />
      ) : (
        initialsOf(name) || "?"
      )}
    </span>
  );
}

function WorkspaceMark({ name, url, className }: { name: string; url: string | null; className?: string }) {
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center overflow-hidden rounded-md bg-foreground font-semibold text-background",
        url && "bg-background ring-1 ring-border",
        className
      )}
    >
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" className="size-full object-contain" />
      ) : (
        (name.trim()[0] ?? "N").toUpperCase()
      )}
    </span>
  );
}

const NAV = [
  { icon: Home, label: "Inicio" },
  { icon: Building2, label: "Empresas" },
  { icon: Users, label: "Personas" },
  { icon: Target, label: "Oportunidades" },
  { icon: ListTodo, label: "Tareas" },
];

const highlight = "ring-2 ring-[#2f6bff]/60 ring-offset-2 ring-offset-background";

export function OnboardingPreview({ step, fullName, avatarUrl, companyName, handle, logoUrl, invitees }: Props) {
  const copy = COPY[step];
  const name = fullName.trim() || "Tu nombre";
  const company = companyName.trim() || "Tu empresa";
  const slug = handle || "tu-empresa";

  return (
    <div className="relative flex h-full flex-col justify-center gap-12 overflow-hidden px-12 py-14 xl:px-16">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-60 [background-image:radial-gradient(var(--border)_1px,transparent_1px)] [background-size:18px_18px] [mask-image:radial-gradient(ellipse_80%_70%_at_60%_45%,black,transparent)]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 -right-40 size-[520px] rounded-full bg-[#2f6bff]/10 blur-3xl dark:bg-[#2f6bff]/15"
      />

      <div className="relative max-w-[480px]" aria-live="polite">
        <p className="text-[12px] font-medium tracking-wide text-[#2f6bff] uppercase dark:text-[#8eb0ff]">{copy.eyebrow}</p>
        <h2 className="mt-3 text-[30px] leading-[1.15] font-semibold tracking-[-0.025em] text-foreground xl:text-[34px]">
          {copy.title}
        </h2>
        <p className="mt-3 text-[14.5px] leading-relaxed text-muted-foreground">{copy.text}</p>
      </div>

      {/* App window */}
      <div className="relative w-full max-w-[620px]" aria-hidden>
        <div className="flex h-[340px] overflow-hidden rounded-xl border border-border bg-background shadow-[0_24px_48px_-12px_rgb(16_24_40/0.18),0_4px_12px_-4px_rgb(16_24_40/0.08)] dark:shadow-[0_24px_48px_-12px_rgb(0_0_0/0.6)]">
          {/* Sidebar */}
          <div className="flex w-[180px] shrink-0 flex-col border-r border-border bg-muted/40 p-2.5">
            <div
              className={cn(
                "flex items-center gap-2 rounded-lg bg-background p-1.5 transition-shadow duration-300",
                // globals.css overrides .shadow-xs with a plain box-shadow, which would drop the ring.
                step === "workspace" ? highlight : "shadow-xs ring-1 ring-border"
              )}
            >
              <WorkspaceMark name={company} url={logoUrl} className="size-6 text-[11px]" />
              <div className="min-w-0 leading-tight">
                <div className="truncate text-[11.5px] font-semibold text-foreground">{company}</div>
                <div className="truncate text-[9.5px] text-muted-foreground">noticrm.com/{slug}</div>
              </div>
            </div>
            <div className="mt-3 flex flex-col gap-0.5">
              {NAV.map(({ icon: Icon, label }, i) => (
                <div
                  key={label}
                  className={cn(
                    "flex items-center gap-2 rounded-md px-2 py-1 text-[11px]",
                    i === 0 ? "bg-background font-medium text-foreground shadow-xs" : "text-muted-foreground"
                  )}
                >
                  <Icon className="size-3.5" />
                  {label}
                </div>
              ))}
            </div>
            <div
              className={cn(
                "mt-auto flex items-center gap-2 rounded-lg p-1.5 transition-shadow duration-300",
                step === "profile" && cn("bg-background ring-1 ring-border", highlight)
              )}
            >
              <Avatar name={fullName} url={avatarUrl} className="size-6 text-[9px]" />
              <span className="truncate text-[11px] font-medium text-foreground">{name}</span>
            </div>
          </div>

          {/* Content */}
          <div className="flex min-w-0 flex-1 flex-col gap-3 bg-muted/20 p-4">
            {step === "profile" && (
              <>
                <div className="text-[13px] font-semibold text-foreground">Mis tareas</div>
                {["Llamar a Clínica Arenal", "Enviar propuesta a Mar Azul", "Revisar factura F-0142"].map((t, i) => (
                  <div key={t} className="flex items-center gap-2.5 rounded-lg border border-border bg-card p-2.5 shadow-xs">
                    <Circle className="size-3.5 text-muted-foreground" />
                    <span className="flex-1 truncate text-[11.5px] text-foreground">{t}</span>
                    <span className="text-[10px] text-muted-foreground">{["Hoy", "Mañana", "Vie"][i]}</span>
                    <Avatar name={fullName} url={avatarUrl} className="size-5 text-[8px]" />
                  </div>
                ))}
              </>
            )}

            {step === "workspace" && (
              <>
                <div className="flex items-center gap-2.5">
                  <WorkspaceMark name={company} url={logoUrl} className="size-8 rounded-lg text-[13px]" />
                  <div className="min-w-0">
                    <div className="truncate text-[13px] font-semibold text-foreground">{company}</div>
                    <div className="truncate text-[10.5px] text-muted-foreground">Presupuesto P-2026-0001</div>
                  </div>
                  <span className="ml-auto rounded bg-[#2f6bff]/10 px-1.5 py-0.5 text-[10px] font-medium text-[#2f6bff] dark:text-[#8eb0ff]">
                    Borrador
                  </span>
                </div>
                <div className="flex flex-col gap-1.5 rounded-lg border border-border bg-card p-3 shadow-xs">
                  {[
                    ["Implantación CRM", "1.200,00 €"],
                    ["Licencias anuales (5)", "2.400,00 €"],
                    ["Formación del equipo", "450,00 €"],
                  ].map(([c, v]) => (
                    <div key={c} className="flex items-center justify-between text-[11px]">
                      <span className="text-muted-foreground">{c}</span>
                      <span className="tabular-nums text-foreground">{v}</span>
                    </div>
                  ))}
                  <div className="mt-1 flex items-center justify-between border-t border-border pt-1.5 text-[11.5px] font-semibold">
                    <span className="text-foreground">Total</span>
                    <span className="tabular-nums text-foreground">4.050,00 €</span>
                  </div>
                </div>
              </>
            )}

            {step === "team" && (
              <>
                <div className="flex items-center justify-between">
                  <div className="text-[13px] font-semibold text-foreground">Miembros</div>
                  <span className="text-[10.5px] text-muted-foreground">{1 + invitees.length} usuarios</span>
                </div>
                <div className="flex flex-col divide-y divide-border rounded-lg border border-border bg-card shadow-xs">
                  <div className="flex items-center gap-2.5 p-2.5">
                    <Avatar name={fullName} url={avatarUrl} className="size-6 text-[9px]" />
                    <span className="flex-1 truncate text-[11.5px] font-medium text-foreground">{name}</span>
                    <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">Propietario</span>
                  </div>
                  {(invitees.length ? invitees : ["compañero@empresa.com"]).slice(0, 4).map((email, i) => (
                    <div key={`${email}-${i}`} className={cn("flex items-center gap-2.5 p-2.5", !invitees.length && "opacity-50")}>
                      <span className={cn("flex size-6 items-center justify-center rounded-full text-white", TONES[i % TONES.length])}>
                        <Mail className="size-3" />
                      </span>
                      <span className="flex-1 truncate text-[11.5px] text-foreground">{email}</span>
                      <span className="rounded bg-amber-500/10 px-1.5 py-0.5 text-[10px] text-amber-700 dark:text-amber-400">
                        Invitación pendiente
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}

            {step === "done" && (
              <>
                <div className="text-[13px] font-semibold text-foreground">Primeros pasos</div>
                <div className="flex flex-col gap-1.5">
                  {[
                    ["Crea tu espacio de trabajo", true],
                    ["Importa tus empresas y contactos", false],
                    ["Crea tu primera oportunidad", false],
                    ["Activa el asistente de IA", false],
                  ].map(([t, done]) => (
                    <div key={t as string} className="flex items-center gap-2.5 rounded-lg border border-border bg-card p-2.5 shadow-xs">
                      {done ? (
                        <CheckCircle2 className="size-4 text-emerald-500" />
                      ) : (
                        <Circle className="size-4 text-muted-foreground" />
                      )}
                      <span className={cn("text-[11.5px]", done ? "text-muted-foreground line-through" : "text-foreground")}>{t}</span>
                    </div>
                  ))}
                </div>
                <div className="mt-auto flex items-center gap-2 rounded-lg border border-border bg-card p-2.5 shadow-xs">
                  <span className="flex size-5 items-center justify-center rounded-md bg-[#2f6bff] text-white">
                    <Sparkles className="size-3" />
                  </span>
                  <span className="truncate text-[11px] text-muted-foreground">¿En qué puedo ayudarte hoy, {name.split(" ")[0]}?</span>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
