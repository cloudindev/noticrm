"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, Copy, Loader2, Unplug } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GoogleDriveLogo } from "@/components/brand-logos";
import { disconnectGDrive, setGDriveModule } from "../actions";

const FLASH: Record<string, [string, "ok" | "err"]> = {
  connected: ["Google Drive conectado.", "ok"],
  denied: ["Has cancelado la conexión con Google.", "err"],
  scope: ["Google no concedió acceso a Drive: vuelve a conectar y marca el permiso de Google Drive.", "err"],
  unavailable: ["Google Drive no está disponible en este espacio de trabajo.", "err"],
  error: ["No se pudo conectar con Google. Inténtalo de nuevo.", "err"],
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-[15px] font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function CopyRow({ label, value, copied, onCopy }: { label: string; value: string; copied: boolean; onCopy: () => void }) {
  return (
    <div className="space-y-1">
      <div className="text-xs font-medium text-muted-foreground">{label}</div>
      <div className="flex items-center gap-2">
        <code className="flex-1 truncate rounded-lg border border-border/60 bg-muted/40 px-3 py-1.5 text-[12.5px]">{value}</code>
        <Button variant="outline" size="sm" className="gap-1.5" onClick={onCopy}>
          {copied ? <Check size={13} /> : <Copy size={13} />}
        </Button>
      </div>
    </div>
  );
}

export function GDriveSettings({
  tenantSlug,
  configured,
  installed,
  isAdmin,
  connection,
  connectHref,
  redirectUri,
  origin,
  flash,
  stats,
}: {
  tenantSlug: string;
  configured: boolean;
  installed: boolean;
  isAdmin: boolean;
  connection: { email: string | null } | null;
  connectHref: string;
  redirectUri: string;
  origin: string;
  flash: string | null;
  stats: { files: number; folders: number; members: number };
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<null | "module" | "disconnect">(null);
  const [copied, setCopied] = useState<string | null>(null);
  const f = flash ? FLASH[flash] : null;

  const toggle = async () => {
    if (installed && !confirm("¿Desinstalar Google Drive? Se desconectarán las cuentas de Google de todo el equipo. Los archivos siguen en Drive y los vínculos se conservan si lo reinstalas.")) return;
    setBusy("module");
    const res = await setGDriveModule(tenantSlug, !installed);
    setBusy(null);
    if ("error" in res) return toast.error(res.error);
    toast.success(installed ? "Google Drive desinstalado" : "Google Drive instalado");
    router.refresh();
  };

  const disconnect = async () => {
    if (!confirm("¿Desconectar tu cuenta de Google Drive? Los archivos vinculados se seguirán viendo en NotiCRM.")) return;
    setBusy("disconnect");
    const res = await disconnectGDrive(tenantSlug);
    setBusy(null);
    if ("error" in res) return toast.error(res.error);
    toast.success("Google Drive desconectado");
    router.refresh();
  };

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(text);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      toast.error("No se pudo copiar");
    }
  };

  return (
    <div className="space-y-9">
      {f && (
        <div className={`rounded-lg border px-4 py-3 text-sm ${f[1] === "ok" ? "border-emerald-500/30 bg-emerald-500/5 text-emerald-700 dark:text-emerald-400" : "border-red-500/30 bg-red-500/5 text-red-600"}`}>{f[0]}</div>
      )}

      <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-border/60 p-5">
        <span className="flex size-14 items-center justify-center rounded-2xl border border-border/60 bg-white dark:bg-zinc-900">
          <GoogleDriveLogo className="size-8" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-lg font-semibold">Google Drive</div>
          <div className="text-sm text-muted-foreground">Tus archivos de Drive en cada empresa y oportunidad</div>
        </div>
        {!configured ? (
          <span className="rounded bg-muted px-2 py-1 text-xs text-muted-foreground">No configurado</span>
        ) : isAdmin ? (
          <Button onClick={toggle} disabled={!!busy} variant={installed ? "outline" : "default"} className={installed ? "" : "bg-[#2f6bff] hover:bg-[#1a55e8] text-white"}>
            {busy === "module" && <Loader2 size={14} className="animate-spin" />} {installed ? "Desinstalar" : "Instalar"}
          </Button>
        ) : (
          <span className="text-xs text-muted-foreground">{installed ? "Instalado en este espacio" : "Pide a un administrador que lo instale"}</span>
        )}
      </div>

      {configured && installed && (
        <Section title="Tu cuenta de Google">
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border/60 p-4">
            {connection ? (
              <>
                <span className="mr-auto text-sm">
                  Conectado como <span className="font-medium">{connection.email ?? "tu cuenta de Google"}</span>
                </span>
                <Button variant="outline" size="sm" className="gap-1.5" disabled={!!busy} onClick={disconnect}>
                  {busy === "disconnect" ? <Loader2 size={13} className="animate-spin" /> : <Unplug size={13} />} Desconectar
                </Button>
              </>
            ) : (
              <>
                <span className="mr-auto text-sm text-muted-foreground">Conecta tu cuenta para vincular archivos de Drive y crear carpetas.</span>
                <a href={connectHref} className="inline-flex h-8 items-center gap-2 rounded-md bg-[#2f6bff] px-3 text-sm font-medium text-white hover:bg-[#1a55e8]">
                  Conectar Google Drive
                </a>
              </>
            )}
          </div>
          <p className="text-[12px] text-muted-foreground">
            En este espacio: {stats.files} {stats.files === 1 ? "archivo vinculado" : "archivos vinculados"}, {stats.folders} {stats.folders === 1 ? "carpeta" : "carpetas"} y {stats.members}{" "}
            {stats.members === 1 ? "miembro conectado" : "miembros conectados"}.
          </p>
        </Section>
      )}

      <Section title="Visión general">
        <div className="space-y-3 text-[14px] leading-relaxed text-muted-foreground">
          <p>Vincula archivos de Google Drive a cada empresa y oportunidad: aparecen junto a sus documentos, y quien abra la ficha llega al archivo con un clic.</p>
          <p>Crea una carpeta de Drive para cada cliente u oportunidad y guarda ahí lo que subas desde NotiCRM, sin descargar ni volver a subir nada.</p>
          <p>
            Privacidad: NotiCRM solo accede a los archivos que eliges con el selector de Google y a los que crea él mismo. No puede ver el resto de tu Drive. Cada miembro conecta su propia cuenta y los
            permisos de compartir siguen siendo los de Google Drive.
          </p>
        </div>
      </Section>

      <Section title="Cómo funciona">
        <div className="grid gap-3 sm:grid-cols-2">
          {[
            ["Añadir desde Google Drive", "En la pestaña Documentos de una empresa u oportunidad, elige archivos o carpetas de tu Drive (o unidades compartidas) con el selector de Google."],
            ["Carpeta por registro", "«Crear carpeta» crea en tu Drive una carpeta para esa empresa u oportunidad; «Abrir carpeta» te lleva a ella."],
            ["Guardar en Google Drive", "Al subir documentos, marca «Guardar en Google Drive» y se guardarán en la carpeta del registro en lugar de en NotiCRM."],
            ["Quitar sin borrar", "Quitar un archivo de NotiCRM solo elimina el vínculo: el archivo sigue en tu Drive."],
          ].map(([t, d]) => (
            <div key={t} className="rounded-xl border border-border/60 p-4">
              <div className="text-sm font-medium">{t}</div>
              <div className="mt-1 text-[13px] text-muted-foreground">{d}</div>
            </div>
          ))}
        </div>
      </Section>

      {!configured && (
        <Section title="Configuración del servidor">
          <p className="text-[13px] text-muted-foreground">
            {isAdmin
              ? "Google Drive necesita un proyecto de Google Cloud con su cliente OAuth. Una vez configurado podrás instalarlo:"
              : "Un administrador del servidor de NotiCRM debe configurar la conexión con Google antes de poder instalarlo."}
          </p>
          {isAdmin && (
            <>
              <ol className="list-decimal space-y-1.5 pl-5 text-[13.5px]">
                <li>En Google Cloud Console, crea un proyecto y habilita <span className="font-medium">Google Drive API</span> y <span className="font-medium">Google Picker API</span>.</li>
                <li>
                  En <span className="font-medium">Pantalla de consentimiento OAuth</span>, añade el permiso <code className="text-[12px]">…/auth/drive.file</code> (no necesita verificación de seguridad).
                </li>
                <li>
                  Crea un <span className="font-medium">ID de cliente OAuth</span> (aplicación web) con este origen y URI de redirección:
                </li>
              </ol>
              <div className="space-y-2">
                <CopyRow label="Origen autorizado de JavaScript" value={origin} copied={copied === origin} onCopy={() => copy(origin)} />
                <CopyRow label="URI de redirección autorizada" value={redirectUri} copied={copied === redirectUri} onCopy={() => copy(redirectUri)} />
              </div>
              <ol start={4} className="list-decimal space-y-1.5 pl-5 text-[13.5px]">
                <li>
                  Crea una <span className="font-medium">clave de API</span> restringida a la Picker API y a tu dominio.
                </li>
                <li>
                  Añade en el servidor las variables <code className="text-[12px]">GOOGLE_CLIENT_ID</code>, <code className="text-[12px]">GOOGLE_CLIENT_SECRET</code>,{" "}
                  <code className="text-[12px]">GOOGLE_API_KEY</code> y <code className="text-[12px]">GOOGLE_APP_ID</code> (el número del proyecto) y vuelve a desplegar.
                </li>
              </ol>
            </>
          )}
        </Section>
      )}
    </div>
  );
}
