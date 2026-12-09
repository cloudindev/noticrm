"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AlertTriangle, CheckCircle2, Loader2, Mail, RefreshCw, Server, Unplug } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GoogleLogo, MicrosoftLogo } from "@/components/brand-logos";
import { cn } from "@/lib/utils";
import { connectPasswordMailbox, disconnectMailbox, syncMailboxNow, type PasswordMailboxInput } from "../actions";

export type MailboxSummary = {
  provider: "gmail" | "microsoft" | "imap" | "pop3";
  email: string;
  status: string;
  lastError: string | null;
  lastSyncAt: string | null;
  syncing: boolean;
  imported: number;
};

const PROVIDER_LABEL = { gmail: "Gmail", microsoft: "Microsoft 365", imap: "IMAP + SMTP", pop3: "POP3 + SMTP" } as const;

const FLASH: Record<string, [string, boolean]> = {
  connected: ["Buzón conectado. Estamos importando los emails de los últimos 30 días con tus contactos.", true],
  denied: ["Has cancelado la conexión.", false],
  scope: ["Faltan permisos: vuelve a conectar y acepta leer y enviar emails.", false],
  unavailable: ["Esta conexión no está disponible todavía en NotiCRM.", false],
  error: ["No se pudo conectar el buzón. Vuelve a intentarlo.", false],
};

const when = (iso: string) => new Date(iso).toLocaleString("es-ES", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** Common servers, to fill the form in one click. */
const PRESETS: Record<string, Partial<PasswordMailboxInput>> = {
  "gmail.com": { incomingHost: "imap.gmail.com", smtpHost: "smtp.gmail.com" },
  "outlook.com": { incomingHost: "outlook.office365.com", smtpHost: "smtp.office365.com", smtpPort: 587, smtpSecure: false },
  "hotmail.com": { incomingHost: "outlook.office365.com", smtpHost: "smtp.office365.com", smtpPort: 587, smtpSecure: false },
  "icloud.com": { incomingHost: "imap.mail.me.com", smtpHost: "smtp.mail.me.com", smtpPort: 587, smtpSecure: false },
  "yahoo.com": { incomingHost: "imap.mail.yahoo.com", smtpHost: "smtp.mail.yahoo.com" },
  "yahoo.es": { incomingHost: "imap.mail.yahoo.com", smtpHost: "smtp.mail.yahoo.com" },
};

export function MailboxSettings({
  tenantSlug,
  account,
  oauth,
  flash,
}: {
  tenantSlug: string;
  account: MailboxSummary | null;
  oauth: { gmail: boolean; microsoft: boolean };
  flash: string | null;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<null | "sync" | "disconnect" | "connect">(null);
  const [form, setForm] = useState(false);
  const flashMsg = flash ? FLASH[flash] : null;

  const sync = async () => {
    setBusy("sync");
    const res = await syncMailboxNow(tenantSlug);
    setBusy(null);
    if ("error" in res) toast.error(res.error);
    else if (res.busy) toast.info("Ya se está sincronizando tu buzón. Los emails aparecerán en unos segundos.");
    else toast.success(res.imported ? `${res.imported} ${res.imported === 1 ? "email nuevo importado" : "emails nuevos importados"}` : "Todo al día: no hay emails nuevos con tus contactos");
    router.refresh();
  };

  const disconnect = async () => {
    if (!confirm("¿Desconectar tu buzón? Los emails ya importados se quedan en NotiCRM y los nuevos se enviarán desde la dirección de NotiCRM.")) return;
    setBusy("disconnect");
    const res = await disconnectMailbox(tenantSlug);
    setBusy(null);
    if ("error" in res) return toast.error(res.error);
    toast.success("Buzón desconectado");
    router.refresh();
  };

  return (
    <div className="space-y-6">
      {flashMsg && (
        <p className={cn("rounded-lg border px-3 py-2.5 text-[13px]", flashMsg[1] ? "border-green-200 bg-green-50 text-green-800 dark:border-green-900/50 dark:bg-green-950/30 dark:text-green-300" : "border-red-200 bg-red-50 text-red-800 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300")}>
          {flashMsg[0]}
        </p>
      )}

      {account ? (
        <section className="rounded-xl border border-border/60">
          <div className="flex flex-wrap items-start justify-between gap-4 p-5">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-border/60 bg-background">
                {account.provider === "gmail" ? <GoogleLogo className="size-5" /> : account.provider === "microsoft" ? <MicrosoftLogo className="size-5" /> : <Server size={18} className="text-muted-foreground" />}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{account.email}</p>
                <p className="text-xs text-muted-foreground">{PROVIDER_LABEL[account.provider]}</p>
              </div>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" className="gap-1.5" disabled={busy !== null || account.syncing} onClick={sync}>
                {busy === "sync" || account.syncing ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />} Sincronizar ahora
              </Button>
              <Button variant="ghost" size="sm" className="gap-1.5 text-muted-foreground hover:text-red-600" disabled={busy !== null} onClick={disconnect}>
                <Unplug size={13} /> Desconectar
              </Button>
            </div>
          </div>
          <div className="border-t border-border/60 px-5 py-3 text-[13px]">
            {account.status === "error" && account.lastError ? (
              <p className="flex items-start gap-2 text-red-600 dark:text-red-400">
                <AlertTriangle size={15} className="mt-0.5 shrink-0" /> {account.lastError}
              </p>
            ) : (
              <p className="flex items-center gap-2 text-muted-foreground">
                <CheckCircle2 size={15} className="shrink-0 text-emerald-600" />
                {account.syncing ? "Sincronizando…" : account.lastSyncAt ? `Última sincronización: ${when(account.lastSyncAt)}` : "Preparando la primera importación…"} · {account.imported}{" "}
                {account.imported === 1 ? "email importado" : "emails importados"}
              </p>
            )}
          </div>
        </section>
      ) : (
        <section className="rounded-xl border border-border/60 p-5">
          <h2 className="text-sm font-semibold">Conecta tu buzón</h2>
          <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
            Los emails que envíes desde NotiCRM saldrán desde tu dirección, y los que intercambies con tus contactos se guardarán solos en su ficha.
          </p>
          <div className="mt-4 grid gap-2 sm:grid-cols-3">
            <ProviderButton href={`/api/email/oauth/gmail/connect?tenant=${encodeURIComponent(tenantSlug)}`} enabled={oauth.gmail} icon={<GoogleLogo className="size-5" />} label="Gmail" hint="Google Workspace o Gmail" />
            <ProviderButton href={`/api/email/oauth/microsoft/connect?tenant=${encodeURIComponent(tenantSlug)}`} enabled={oauth.microsoft} icon={<MicrosoftLogo className="size-5" />} label="Microsoft 365" hint="Outlook y Exchange Online" />
            <button
              type="button"
              onClick={() => setForm((v) => !v)}
              className={cn("flex items-center gap-3 rounded-lg border px-3.5 py-3 text-left hover:bg-muted/40", form ? "border-[#2f6bff]" : "border-border/60")}
            >
              <Server size={20} className="shrink-0 text-muted-foreground" />
              <span>
                <span className="block text-sm font-medium">IMAP / POP3</span>
                <span className="block text-xs text-muted-foreground">Cualquier otro proveedor</span>
              </span>
            </button>
          </div>
          {form && <PasswordForm tenantSlug={tenantSlug} busy={busy === "connect"} setBusy={(b) => setBusy(b ? "connect" : null)} onDone={() => router.refresh()} />}
        </section>
      )}

      <section className="rounded-xl border border-border/60 p-5 text-[13px] text-muted-foreground">
        <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-foreground">
          <Mail size={15} /> Cómo funciona
        </h2>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Solo se importan los emails con personas que ya están en NotiCRM, o con empresas cuyo dominio coincide con su web. El resto de tu buzón no se lee ni se guarda.</li>
          <li>La primera vez se importan los últimos 30 días. Después, los emails nuevos se sincronizan al abrir NotiCRM y una vez al día.</li>
          <li>Los emails importados aparecen en Correos y en la ficha de la persona y su empresa, visibles para tu equipo como el resto del CRM.</li>
          <li>Las contraseñas y los accesos se guardan cifrados. Puedes desconectar el buzón cuando quieras.</li>
        </ul>
      </section>
    </div>
  );
}

function ProviderButton({ href, enabled, icon, label, hint }: { href: string; enabled: boolean; icon: React.ReactNode; label: string; hint: string }) {
  const body = (
    <>
      <span className="shrink-0">{icon}</span>
      <span>
        <span className="block text-sm font-medium">{label}</span>
        <span className="block text-xs text-muted-foreground">{enabled ? hint : "No disponible todavía"}</span>
      </span>
    </>
  );
  return enabled ? (
    <a href={href} className="flex items-center gap-3 rounded-lg border border-border/60 px-3.5 py-3 hover:bg-muted/40">
      {body}
    </a>
  ) : (
    <span className="flex cursor-not-allowed items-center gap-3 rounded-lg border border-border/60 px-3.5 py-3 opacity-60">{body}</span>
  );
}

function PasswordForm({ tenantSlug, busy, setBusy, onDone }: { tenantSlug: string; busy: boolean; setBusy: (b: boolean) => void; onDone: () => void }) {
  const [v, setV] = useState<PasswordMailboxInput>({
    protocol: "imap",
    email: "",
    username: "",
    password: "",
    incomingHost: "",
    incomingPort: 993,
    incomingSecure: true,
    smtpHost: "",
    smtpPort: 465,
    smtpSecure: true,
  });
  const set = <K extends keyof PasswordMailboxInput>(k: K, val: PasswordMailboxInput[K]) => setV((s) => ({ ...s, [k]: val }));

  const onEmail = (email: string) => {
    const domain = email.split("@")[1]?.toLowerCase() ?? "";
    const preset = PRESETS[domain];
    setV((s) => ({
      ...s,
      email,
      ...(preset ?? {}),
    }));
  };
  const fillFromDomain = () => {
    const domain = v.email.split("@")[1]?.toLowerCase();
    if (!domain || PRESETS[domain]) return;
    setV((s) => ({ ...s, incomingHost: s.incomingHost || `${s.protocol === "pop3" ? "pop" : "imap"}.${domain}`, smtpHost: s.smtpHost || `smtp.${domain}` }));
  };
  const setProtocol = (protocol: "imap" | "pop3") =>
    setV((s) => ({ ...s, protocol, incomingPort: protocol === "pop3" ? (s.incomingSecure ? 995 : 110) : s.incomingSecure ? 993 : 143 }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const res = await connectPasswordMailbox(tenantSlug, v);
    setBusy(false);
    if ("error" in res) return toast.error(res.error);
    toast.success("Buzón conectado. Importando los emails de los últimos 30 días…");
    onDone();
  };

  const label = "mb-1 block text-xs font-medium text-muted-foreground";
  return (
    <form onSubmit={submit} className="mt-5 space-y-4 rounded-lg border border-border/60 p-4">
      <div className="flex gap-2">
        {(["imap", "pop3"] as const).map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setProtocol(p)}
            className={cn("rounded-md border px-3 py-1.5 text-xs font-medium", v.protocol === p ? "border-[#2f6bff] bg-[#2f6bff]/10 text-[#2f6bff]" : "border-border/60 text-muted-foreground")}
          >
            {p === "imap" ? "IMAP (recomendado)" : "POP3"}
          </button>
        ))}
      </div>
      {v.protocol === "pop3" && <p className="text-xs text-muted-foreground">Con POP3 solo se leen los emails recibidos; los enviados desde NotiCRM se guardan igualmente.</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className={label}>Email</label>
          <Input type="email" required value={v.email} onChange={(e) => onEmail(e.target.value)} onBlur={fillFromDomain} placeholder="tu@empresa.com" />
        </div>
        <div>
          <label className={label}>Contraseña</label>
          <Input type="password" required value={v.password} onChange={(e) => set("password", e.target.value)} autoComplete="new-password" />
        </div>
        <div className="sm:col-span-2">
          <label className={label}>Usuario (si es distinto del email)</label>
          <Input value={v.username} onChange={(e) => set("username", e.target.value)} placeholder="Opcional" />
        </div>
      </div>
      <ServerFields
        title={`Servidor de entrada (${v.protocol.toUpperCase()})`}
        host={v.incomingHost}
        port={v.incomingPort}
        secure={v.incomingSecure}
        onHost={(x) => set("incomingHost", x)}
        onPort={(x) => set("incomingPort", x)}
        onSecure={(x) => setV((s) => ({ ...s, incomingSecure: x, incomingPort: s.protocol === "pop3" ? (x ? 995 : 110) : x ? 993 : 143 }))}
        secureLabel="SSL/TLS"
      />
      <ServerFields
        title="Servidor de salida (SMTP)"
        host={v.smtpHost}
        port={v.smtpPort}
        secure={v.smtpSecure}
        onHost={(x) => set("smtpHost", x)}
        onPort={(x) => set("smtpPort", x)}
        onSecure={(x) => setV((s) => ({ ...s, smtpSecure: x, smtpPort: x ? 465 : 587 }))}
        secureLabel="SSL/TLS (465) · desmarcado: STARTTLS (587)"
      />
      <p className="text-xs text-muted-foreground">
        En Gmail, iCloud o Yahoo con verificación en dos pasos, usa una <strong>contraseña de aplicación</strong>. Para Gmail y Microsoft 365 es mejor conectar con su botón.
      </p>
      <Button type="submit" disabled={busy} className="gap-1.5 bg-[#2f6bff] text-white hover:bg-[#1a55e8]">
        {busy && <Loader2 size={14} className="animate-spin" />} {busy ? "Comprobando el acceso…" : "Conectar buzón"}
      </Button>
    </form>
  );
}

function ServerFields(p: { title: string; host: string; port: number; secure: boolean; onHost: (v: string) => void; onPort: (v: number) => void; onSecure: (v: boolean) => void; secureLabel: string }) {
  return (
    <fieldset className="space-y-2">
      <legend className="mb-1 text-xs font-semibold">{p.title}</legend>
      <div className="grid grid-cols-[1fr_96px] gap-2">
        <Input required value={p.host} onChange={(e) => p.onHost(e.target.value)} placeholder="mail.tudominio.com" />
        <Input required type="number" min={1} max={65535} value={p.port} onChange={(e) => p.onPort(Number(e.target.value))} />
      </div>
      <label className="flex items-center gap-2 text-xs text-muted-foreground">
        <input type="checkbox" checked={p.secure} onChange={(e) => p.onSecure(e.target.checked)} className="accent-[#2f6bff]" /> {p.secureLabel}
      </label>
    </fieldset>
  );
}
