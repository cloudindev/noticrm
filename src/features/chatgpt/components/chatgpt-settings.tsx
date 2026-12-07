"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, Copy, Loader2, Unplug } from "lucide-react";
import { Button } from "@/components/ui/button";
import { revokeChatGptConnection, setChatGptModule } from "../actions";
import { ChatGptLogo } from "./chatgpt-logo";
import { ClientDate } from "@/features/emails/components/client-date";

export type ChatGptConnection = { id: string; app: string; user: string; mine: boolean; lastUsedAt: string };

const SKILLS = [
  ["Resumen del día", "Tareas, oportunidades que cierran pronto, facturas vencidas y tus 3 prioridades."],
  ["Brief de oportunidad", "Estado, contactos, historial, presupuestos y próximos pasos de un negocio."],
  ["Preparar reunión", "Todo sobre una cuenta antes de una llamada, con puntos a tratar."],
  ["Email de seguimiento", "Un borrador en el idioma del contacto, listo para enviar desde NotiCRM."],
  ["Cierre del día", "Revisa la actividad, propone cambios de fase y tareas, y redacta respuestas."],
  ["Previsión y resumen semanal", "Qué cierra este mes, qué está en riesgo y cómo va cada responsable."],
];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-[15px] font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export function ChatGptSettings({
  tenantSlug,
  installed,
  isAdmin,
  mcpUrl,
  connections,
}: {
  tenantSlug: string;
  installed: boolean;
  isAdmin: boolean;
  mcpUrl: string;
  connections: ChatGptConnection[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [revoking, setRevoking] = useState<string | null>(null);

  const toggle = async () => {
    if (installed && !confirm("¿Desinstalar la app ChatGPT? Se desconectarán todas las cuentas de ChatGPT de este espacio de trabajo.")) return;
    setBusy(true);
    const res = await setChatGptModule(tenantSlug, !installed);
    setBusy(false);
    if ("error" in res) return toast.error(res.error);
    toast.success(installed ? "App desinstalada" : "App instalada");
    router.refresh();
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(mcpUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("No se pudo copiar");
    }
  };

  const revoke = async (c: ChatGptConnection) => {
    if (!confirm(`¿Desconectar ${c.app} de ${c.user}?`)) return;
    setRevoking(c.id);
    const res = await revokeChatGptConnection(tenantSlug, c.id);
    setRevoking(null);
    if ("error" in res) return toast.error(res.error);
    toast.success("Desconectado");
    router.refresh();
  };

  return (
    <div className="space-y-9">
      <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-border/60 p-5">
        <ChatGptLogo className="size-14 rounded-2xl" />
        <div className="min-w-0 flex-1">
          <div className="text-lg font-semibold">ChatGPT</div>
          <div className="text-sm text-muted-foreground">Gestiona tus ventas desde ChatGPT</div>
        </div>
        {isAdmin ? (
          <Button onClick={toggle} disabled={busy} variant={installed ? "outline" : "default"} className={installed ? "" : "bg-[#2f6bff] hover:bg-[#1a55e8] text-white"}>
            {busy && <Loader2 size={14} className="animate-spin" />} {installed ? "Desinstalar" : "Instalar"}
          </Button>
        ) : (
          <span className="text-xs text-muted-foreground">{installed ? "Instalada en este espacio" : "Pide a un administrador que la instale"}</span>
        )}
      </div>

      <Section title="Visión general">
        <div className="space-y-3 text-[14px] leading-relaxed text-muted-foreground">
          <p>Accede a tu CRM directamente desde ChatGPT: empresas, contactos, oportunidades, tareas, emails y facturación de cada cuenta.</p>
          <p>
            Trabaja con tus datos en vivo de NotiCRM para que el pipeline no se pare. Los registros aparecen como tarjetas de NotiCRM dentro del chat, así ves cómo va todo sin
            cambiar de pestaña.
          </p>
          <p>La app incluye habilidades comerciales listas para usar: resumen del día, preparación de reuniones, previsión, revisión del pipeline y seguimientos.</p>
          <p>Los permisos de NotiCRM se mantienen: ChatGPT solo ve y cambia lo mismo que tú, y solo en el espacio de trabajo que elijas al conectar.</p>
        </div>
      </Section>

      <Section title="Cómo funciona">
        <div className="grid gap-3 sm:grid-cols-2">
          {[
            ["Pregunta por cualquier registro", "«Enséñame lo que tengo de Mercadona» o «¿quién es Chiara de Zanotta?»: ChatGPT busca en NotiCRM y te lo muestra en una tarjeta con enlace a la ficha."],
            ["Crea y actualiza sin salir del chat", "Empresas, contactos, oportunidades, tareas, notas, presupuestos y facturas. Pasa oportunidades de fase o registra cobros en una frase."],
            ["Cierra el día en una petición", "Revisa la actividad del día, propone cambios en el pipeline, programa tareas de seguimiento y redacta las respuestas."],
            ["Adelántate a la previsión", "Pregunta qué cierra este mes, qué está en riesgo o cómo va cada responsable: ChatGPT saca los números de NotiCRM."],
          ].map(([t, d]) => (
            <div key={t} className="rounded-xl border border-border/60 p-4">
              <div className="text-sm font-medium">{t}</div>
              <div className="mt-1 text-[13px] text-muted-foreground">{d}</div>
            </div>
          ))}
        </div>
        <div className="rounded-xl border border-border/60 p-4">
          <div className="mb-2 text-sm font-medium">Habilidades incluidas</div>
          <ul className="grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
            {SKILLS.map(([t, d]) => (
              <li key={t} className="text-[13px]">
                <span className="font-medium">{t}</span> <span className="text-muted-foreground">· {d}</span>
              </li>
            ))}
          </ul>
        </div>
        <p className="text-[13px] text-muted-foreground">
          Antes de eliminar, emitir una factura o enviar un email, ChatGPT te pedirá confirmación. Todo queda registrado en la actividad de NotiCRM a tu nombre.
        </p>
      </Section>

      <Section title="Configurar">
        <div className="space-y-2">
          <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">URL del servidor (MCP)</div>
          <div className="flex items-center gap-2">
            <code className="flex-1 truncate rounded-lg border border-border/60 bg-muted/40 px-3 py-2 text-[13px]">{mcpUrl}</code>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={copy}>
              {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? "Copiada" : "Copiar"}
            </Button>
          </div>
        </div>
        <ol className="list-decimal space-y-1.5 pl-5 text-[14px]">
          {!installed && <li>{isAdmin ? "Pulsa «Instalar» arriba." : "Pide a un administrador que instale la app en este espacio de trabajo."}</li>}
          <li>
            En ChatGPT, abre <span className="font-medium">Ajustes → Aplicaciones</span> y crea una app nueva (en «Avanzado», activa el modo desarrollador si tu plan lo pide).
          </li>
          <li>
            Ponle de nombre <span className="font-medium">NotiCRM</span>, pega la URL del servidor de arriba y elige autenticación <span className="font-medium">OAuth</span>.
          </li>
          <li>
            Pulsa <span className="font-medium">Conectar</span> e inicia sesión en NotiCRM si te lo pide.
          </li>
          <li>
            Elige este espacio de trabajo y pulsa <span className="font-medium">Confirmar</span>.
          </li>
          <li>Listo: menciona NotiCRM en el chat o pídele, por ejemplo, «Prepárame el resumen del día».</li>
        </ol>
        <p className="text-[12px] text-muted-foreground">Las apps con servidores propios en ChatGPT dependen de tu plan y de la configuración de tu organización en ChatGPT.</p>
      </Section>

      {installed && (
        <Section title={isAdmin ? "Conexiones activas" : "Tus conexiones"}>
          {connections.length === 0 ? (
            <p className="rounded-xl border border-dashed p-4 text-center text-sm text-muted-foreground">Todavía no hay ninguna cuenta de ChatGPT conectada.</p>
          ) : (
            <div className="divide-y divide-border/50 rounded-xl border border-border/60">
              {connections.map((c) => (
                <div key={c.id} className="flex items-center gap-3 px-4 py-3">
                  <ChatGptLogo className="size-8 rounded-lg" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">
                      {c.app} · {c.user}
                      {c.mine && <span className="ml-1.5 text-xs font-normal text-muted-foreground">(tú)</span>}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Último uso: <ClientDate iso={c.lastUsedAt} format={(d) => d.toLocaleString("es-ES", { dateStyle: "medium", timeStyle: "short" })} />
                    </div>
                  </div>
                  <Button variant="outline" size="sm" className="gap-1.5" disabled={revoking === c.id} onClick={() => revoke(c)}>
                    {revoking === c.id ? <Loader2 size={13} className="animate-spin" /> : <Unplug size={13} />} Desconectar
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Section>
      )}
    </div>
  );
}
