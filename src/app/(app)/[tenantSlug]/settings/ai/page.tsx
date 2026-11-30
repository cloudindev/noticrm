import React from "react";
import { isAdmin, requirePageContext } from "@/lib/tenant";
import { AISettingsForm } from "./ai-settings-form";

export default async function AISettingsPage({ params }: { params: Promise<{ tenantSlug: string }> }) {
  const { tenantSlug } = await params;
  const ctx = await requirePageContext(tenantSlug);
  const t = ctx.tenant;

  return (
    <div className="max-w-3xl w-full mx-auto px-8 py-10">
      <h1 className="text-xl font-semibold">Inteligencia artificial</h1>
      <p className="text-sm text-muted-foreground mt-1 mb-8">
        Conecta tu propia clave de Claude, ChatGPT o Gemini. El asistente del inicio responde con los datos de tu CRM.
      </p>
      <AISettingsForm
        tenantSlug={tenantSlug}
        canEdit={isAdmin(ctx.membership)}
        initial={{
          enabled: t.aiEnabled,
          provider: (t.aiProvider as "gemini" | "openai" | "anthropic") ?? "gemini",
          model: t.aiModel ?? "",
          configured: {
            anthropic: Boolean(t.anthropicApiKey),
            openai: Boolean(t.openaiApiKey),
            gemini: Boolean(t.geminiApiKey),
          },
        }}
      />
    </div>
  );
}
