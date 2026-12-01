import React from "react";
import { Sparkles } from "lucide-react";
import { isAdmin, requirePageContext } from "@/lib/tenant";
import { SettingsPage } from "@/features/settings/components/settings-page";
import { PROVIDERS, isProvider, type AiProvider } from "@/features/ai/providers/types";
import { AISettingsForm } from "./ai-settings-form";

export const metadata = { title: "Inteligencia artificial | Ajustes | NotiCRM" };

export default async function AISettingsPage({ params }: { params: Promise<{ tenantSlug: string }> }) {
  const { tenantSlug } = await params;
  const ctx = await requirePageContext(tenantSlug);
  const t = ctx.tenant;
  const provider: AiProvider = isProvider(t.aiProvider) ? t.aiProvider : "gemini";
  const configured: Record<AiProvider, boolean> = {
    anthropic: Boolean(t.anthropicApiKey),
    openai: Boolean(t.openaiApiKey),
    gemini: Boolean(t.geminiApiKey),
  };

  return (
    <SettingsPage
      icon={<Sparkles size={16} />}
      title="Inteligencia artificial"
      description="Conecta tu propia clave de Claude, ChatGPT o Gemini. El asistente del inicio responde con los datos de tu CRM."
    >
      {isAdmin(ctx.membership) ? (
        <AISettingsForm tenantSlug={tenantSlug} initial={{ enabled: t.aiEnabled, provider, model: t.aiModel ?? "", configured }} />
      ) : (
        <ReadOnlySummary enabled={t.aiEnabled} provider={provider} ready={configured[provider]} />
      )}
    </SettingsPage>
  );
}

/** Members see the current setup but none of the controls (keys are admin-only). */
function ReadOnlySummary({ enabled, provider, ready }: { enabled: boolean; provider: AiProvider; ready: boolean }) {
  const label = PROVIDERS.find((p) => p.id === provider)!.label;
  const status = !enabled ? "Desactivado" : ready ? "Activo" : "Sin configurar";
  return (
    <div className="space-y-4">
      <dl className="rounded-xl border border-border/60 divide-y divide-border/40 text-[13px]">
        <div className="flex items-center justify-between gap-4 px-4 py-3">
          <dt className="text-muted-foreground">Asistente de IA</dt>
          <dd className="font-medium">{status}</dd>
        </div>
        <div className="flex items-center justify-between gap-4 px-4 py-3">
          <dt className="text-muted-foreground">Proveedor</dt>
          <dd className="font-medium">{label}</dd>
        </div>
      </dl>
      <p className="text-[13px] text-muted-foreground">Solo los administradores pueden cambiar el proveedor o las claves de API.</p>
    </div>
  );
}
