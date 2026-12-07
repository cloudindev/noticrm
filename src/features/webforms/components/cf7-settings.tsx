"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, Copy, ExternalLink, Loader2, RefreshCw, ShieldCheck, Webhook } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { inputCls, primaryBtn, selectCls } from "@/features/invoicing/components/ui";
import { rotateCf7Token, setCf7Module, setCf7Owner } from "../actions";

export const CF7_PLUGIN_URL = "https://wordpress.org/plugins/cf7-to-zapier/";

const Section = ({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) => (
  <section className="rounded-xl border border-border/60">
    <div className="flex h-11 items-center justify-between gap-2 border-b border-border/40 px-4">
      <h2 className="text-[13px] font-semibold">{title}</h2>
      {action}
    </div>
    <div className="p-4">{children}</div>
  </section>
);

const Code = ({ children }: { children: React.ReactNode }) => (
  <code className="rounded bg-muted px-1 py-0.5 font-mono text-[12px] text-foreground">{children}</code>
);

const FIELDS: [string, string, string][] = [
  ["Nombre", "your-name", "nombre, name, first-name + last-name"],
  ["Email", "your-email", "email, correo"],
  ["Teléfono", "your-phone", "tel, telefono, movil, phone"],
  ["Empresa", "your-company", "empresa, company, organizacion"],
  ["Asunto", "your-subject", "asunto, subject"],
  ["Mensaje", "your-message", "mensaje, message, consulta, comentarios"],
];

const EXAMPLE = `<label> Nombre [text* your-name] </label>
<label> Email [email* your-email] </label>
<label> Teléfono [tel your-phone] </label>
<label> Empresa [text your-company] </label>
<label> Mensaje [textarea your-message] </label>
[submit "Enviar"]`;

export type Cf7View = {
  installed: boolean;
  url: string | null;
  ownerId: string | null;
  receivedCount: number;
  lastReceivedAt: string | null;
  members: { id: string; name: string }[];
};

export function Cf7Settings({ tenantSlug, view }: { tenantSlug: string; view: Cf7View }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const run = async (key: string, fn: () => Promise<{ success: true } | { error: string }>, ok?: string) => {
    setBusy(key);
    const res = await fn();
    setBusy(null);
    if ("error" in res) return toast.error(res.error);
    if (ok) toast.success(ok);
    router.refresh();
  };

  const copy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      setTimeout(() => setCopied((c) => (c === key ? null : c)), 1500);
    } catch {
      toast.error("No se pudo copiar: selecciónalo y cópialo a mano");
    }
  };

  if (!view.installed) {
    return (
      <div className="flex items-start gap-3 rounded-xl border border-border/60 p-5">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#E8572A] text-white">
          <Webhook size={20} />
        </span>
        <div className="flex-1">
          <p className="text-[14px] font-semibold">Conecta los formularios de tu web WordPress</p>
          <p className="mt-1 text-[13px] text-muted-foreground">
            Cada envío de un formulario de Contact Form 7 crea una oportunidad en fase «Lead» con origen «Web» (y la empresa), asignada al responsable que elijas. La persona se guarda como contacto cuando ganas la oportunidad.
          </p>
          <Button size="sm" className={cn("mt-4", primaryBtn)} disabled={busy === "install"} onClick={() => run("install", () => setCf7Module(tenantSlug, true), "Módulo instalado")}>
            {busy === "install" && <Loader2 size={14} className="mr-1 animate-spin" />} Instalar módulo
          </Button>
        </div>
      </div>
    );
  }

  const url = view.url ?? "";
  const last = view.lastReceivedAt ? new Date(view.lastReceivedAt).toLocaleString("es-ES", { dateStyle: "medium", timeStyle: "short" }) : null;

  return (
    <div className="space-y-6">
      <Section
        title="URL de tu webhook"
        action={
          <span className="text-[12px] text-muted-foreground">
            {view.receivedCount === 0 ? "Aún no se ha recibido ningún envío" : `${view.receivedCount} envío${view.receivedCount === 1 ? "" : "s"} · último ${last}`}
          </span>
        }
      >
        <div className="flex gap-2">
          <input readOnly value={url} onFocus={(e) => e.currentTarget.select()} className={cn(inputCls, "font-mono text-[12px]")} aria-label="URL del webhook" />
          <Button size="sm" variant="outline" className="shrink-0 gap-1" onClick={() => copy("url", url)}>
            {copied === "url" ? <Check size={14} /> : <Copy size={14} />} {copied === "url" ? "Copiada" : "Copiar"}
          </Button>
        </div>
        <p className="mt-2 flex items-start gap-1.5 text-[12px] text-muted-foreground">
          <ShieldCheck size={14} className="mt-px shrink-0" />
          Trátala como una contraseña: quien la tenga puede crear oportunidades en este espacio. Si se filtra, genera una nueva y actualízala en WordPress.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <a
            href={url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-7 items-center gap-1 rounded-md border border-border/60 px-2.5 text-[12px] font-medium hover:bg-muted"
          >
            Comprobar URL <ExternalLink size={12} />
          </a>
          <Button
            size="sm"
            variant="outline"
            className="gap-1"
            disabled={busy === "rotate"}
            onClick={() => {
              if (!confirm("¿Generar una URL nueva? La actual dejará de funcionar y tendrás que pegar la nueva en cada formulario de WordPress.")) return;
              run("rotate", () => rotateCf7Token(tenantSlug), "URL regenerada: actualízala en WordPress");
            }}
          >
            {busy === "rotate" ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />} Generar nueva URL
          </Button>
        </div>
      </Section>

      <Section title="Responsable de los contactos">
        <p className="mb-2 text-[13px] text-muted-foreground">Las oportunidades, contactos y empresas que lleguen desde la web se asignan a:</p>
        <select
          className={cn(selectCls, "max-w-sm")}
          value={view.ownerId ?? ""}
          disabled={busy === "owner"}
          onChange={(e) => run("owner", () => setCf7Owner(tenantSlug, e.target.value || null), "Responsable guardado")}
        >
          <option value="">Propietario del espacio de trabajo</option>
          {view.members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
      </Section>

      <Section title="Pasos en tu WordPress">
        <ol className="space-y-3 text-[13px]">
          {[
            <>
              Necesitas <strong>Contact Form 7</strong> instalado. En el escritorio de WordPress, ve a <strong>Plugins → Añadir nuevo</strong>, busca{" "}
              <a href={CF7_PLUGIN_URL} target="_blank" rel="noreferrer" className="font-medium text-[#2f6bff] hover:underline">
                CF7 to Webhook
              </a>{" "}
              (de Mário Valney), instálalo y actívalo. Es gratuito.
            </>,
            <>
              Ve a <strong>Contacto → Formularios de contacto</strong> y edita el formulario que quieras conectar.
            </>,
            <>
              Abre la pestaña <strong>Webhook</strong> y marca <strong>Send to Webhook</strong>.
            </>,
            <>
              En <strong>Webhook URL</strong> pega la URL de arriba. Deja el método en <Code>POST</Code> y el cuerpo por defecto (JSON).
            </>,
            <>
              Si quieres seguir recibiendo también el email de Contact Form 7, deja marcada <strong>Send CF7 mail as usually</strong>.
            </>,
            <>
              Opcional: en <strong>Advanced settings → Errors</strong> pon tu email para que el plugin te avise si NotiCRM rechaza algún envío.
            </>,
            <>
              Pulsa <strong>Guardar</strong> y repite con cada formulario que quieras conectar (todos pueden usar la misma URL).
            </>,
            <>
              Haz un envío de prueba desde tu web: aparecerá en{" "}
              <Link href={`/${tenantSlug}/leads`} className="font-medium text-[#2f6bff] hover:underline">
                Oportunidades
              </Link>{" "}
              con origen <strong>Web</strong> y el contador de arriba subirá.
            </>,
          ].map((step, i) => (
            <li key={i} className="flex gap-3">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#2f6bff]/10 text-[11px] font-semibold text-[#2f6bff]">{i + 1}</span>
              <span className="leading-relaxed">{step}</span>
            </li>
          ))}
        </ol>
      </Section>

      <Section title="Campos del formulario">
        <p className="mb-3 text-[13px] text-muted-foreground">
          NotiCRM reconoce estos nombres de campo de Contact Form 7 (también en español y sin el prefijo <Code>your-</Code>). El email o el teléfono son obligatorios; cualquier
          otro campo se guarda en las notas de la oportunidad.
        </p>
        <div className="overflow-hidden rounded-lg border border-border/60">
          <table className="w-full text-[12px]">
            <thead className="bg-muted/40 text-left text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-medium">Dato</th>
                <th className="px-3 py-2 font-medium">Campo CF7</th>
                <th className="hidden px-3 py-2 font-medium sm:table-cell">También vale</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {FIELDS.map(([label, key, alt]) => (
                <tr key={key}>
                  <td className="px-3 py-2">{label}</td>
                  <td className="px-3 py-2">
                    <Code>{key}</Code>
                  </td>
                  <td className="hidden px-3 py-2 text-muted-foreground sm:table-cell">{alt}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-4">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-[12px] font-medium text-muted-foreground">Ejemplo de formulario (pestaña Formulario de Contact Form 7)</span>
            <Button size="sm" variant="ghost" className="h-6 gap-1 px-2 text-[12px]" onClick={() => copy("example", EXAMPLE)}>
              {copied === "example" ? <Check size={12} /> : <Copy size={12} />} Copiar
            </Button>
          </div>
          <pre className="overflow-x-auto rounded-lg bg-muted/50 p-3 font-mono text-[12px] leading-relaxed">{EXAMPLE}</pre>
        </div>
        <p className="mt-3 text-[12px] text-muted-foreground">
          Si el contacto ya existe (mismo email o teléfono) se vincula a la nueva oportunidad; si no, sus datos quedan en la oportunidad hasta que la ganes (o pulses «Guardar ya»). La empresa se reutiliza si ya existe una con el mismo nombre. Los envíos que Contact
          Form 7 marca como spam (reCAPTCHA, Akismet…) no llegan a NotiCRM.
        </p>
      </Section>

      <div className="flex justify-end">
        <Button
          size="sm"
          variant="ghost"
          className="text-muted-foreground hover:text-red-600 dark:hover:text-red-400"
          disabled={busy === "uninstall"}
          onClick={() => {
            if (!confirm("¿Desinstalar el módulo? La URL dejará de aceptar envíos. Los contactos y oportunidades ya recibidos se conservan.")) return;
            run("uninstall", () => setCf7Module(tenantSlug, false), "Módulo desinstalado");
          }}
        >
          Desinstalar módulo
        </Button>
      </div>
    </div>
  );
}
