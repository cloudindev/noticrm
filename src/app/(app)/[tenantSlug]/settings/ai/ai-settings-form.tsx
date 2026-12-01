"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, ExternalLink, KeyRound, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { PROVIDERS, type AiProvider } from "@/features/ai/providers/types";
import { saveAiSettings, testAiProvider } from "@/features/ai/actions";

type Initial = {
  enabled: boolean;
  provider: AiProvider;
  model: string;
  configured: Record<AiProvider, boolean>;
};

const NETWORK_ERROR = "No se pudo conectar con el servidor. Inténtalo de nuevo.";

/** Admin-only form: the page renders a read-only summary for everyone else. */
export function AISettingsForm({ tenantSlug, initial }: { tenantSlug: string; initial: Initial }) {
  const router = useRouter();
  const [enabled, setEnabled] = useState(initial.enabled);
  const [provider, setProvider] = useState<AiProvider>(initial.provider);
  const [model, setModel] = useState(initial.model);
  const [apiKey, setApiKey] = useState("");
  const [models, setModels] = useState<string[]>([]);
  const [testError, setTestError] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState(false);
  const meta = PROVIDERS.find((p) => p.id === provider)!;
  const configured = initial.configured[provider];
  const willHaveKey = configured || apiKey.trim().length > 0;

  const pick = (p: AiProvider) => {
    setProvider(p);
    setModels([]);
    setApiKey("");
    setTestError(null);
    setModel(p === initial.provider ? initial.model : "");
  };

  const test = async () => {
    setTesting(true);
    setTestError(null);
    const res = await testAiProvider(tenantSlug, provider, apiKey.trim() || null).catch(() => ({ error: NETWORK_ERROR }));
    setTesting(false);
    if ("error" in res) {
      setTestError(res.error);
      return toast.error(res.error);
    }
    setModels(res.models);
    toast.success(`Clave válida · ${res.models.length} ${res.models.length === 1 ? "modelo disponible" : "modelos disponibles"}`);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const res = await saveAiSettings(tenantSlug, { provider, model, enabled, apiKey: apiKey.trim() || null }).catch(() => ({
      error: NETWORK_ERROR,
    }));
    setSaving(false);
    if ("error" in res) return toast.error(res.error);
    toast.success(enabled && !willHaveKey ? `Ajustes guardados. Añade una clave de ${meta.label} para usar el asistente.` : "Ajustes de IA guardados");
    setApiKey("");
    router.refresh();
  };

  const removeKey = async () => {
    if (!confirm(`¿Eliminar la clave guardada de ${meta.label}? El asistente dejará de funcionar con este proveedor.`)) return;
    setRemoving(true);
    const res = await saveAiSettings(tenantSlug, { provider, model, enabled, clearKey: true }).catch(() => ({ error: NETWORK_ERROR }));
    setRemoving(false);
    if ("error" in res) return toast.error(res.error);
    setModels([]);
    toast.success("Clave eliminada");
    router.refresh();
  };

  return (
    <form onSubmit={save} className="space-y-8">
      <div className="flex items-center justify-between gap-4 rounded-xl border p-4">
        <div>
          <div id="ai-enabled-label" className="text-sm font-medium">
            Asistente de IA
          </div>
          <div id="ai-enabled-hint" className="text-xs text-muted-foreground">
            Activa el chat con tus datos en la página de inicio.
          </div>
        </div>
        <Switch
          checked={enabled}
          onCheckedChange={setEnabled}
          aria-labelledby="ai-enabled-label"
          aria-describedby="ai-enabled-hint"
        />
      </div>

      <fieldset className="space-y-3">
        <legend className="text-sm font-medium mb-3">Proveedor</legend>
        <div className="grid sm:grid-cols-3 gap-3" role="radiogroup" aria-label="Proveedor">
          {PROVIDERS.map((p) => (
            <button
              key={p.id}
              type="button"
              role="radio"
              aria-checked={provider === p.id}
              onClick={() => pick(p.id)}
              className={cn(
                "rounded-xl border p-4 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[#2f6bff]/40",
                provider === p.id ? "border-[#2f6bff] ring-2 ring-[#2f6bff]/15" : "hover:bg-muted/40"
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="text-sm font-semibold">{p.label}</div>
                {initial.provider === p.id && (
                  <span className="shrink-0 rounded bg-[#2f6bff]/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[#2f6bff]">En uso</span>
                )}
              </div>
              <div className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                {initial.configured[p.id] ? (
                  <>
                    <CheckCircle2 size={12} className="text-green-600" /> Clave configurada
                  </>
                ) : (
                  "Sin clave"
                )}
              </div>
            </button>
          ))}
        </div>
      </fieldset>

      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <label htmlFor="ai-key" className="text-sm font-medium flex items-center gap-2">
            <KeyRound size={14} /> Clave de API de {meta.label}
          </label>
          <a
            href={meta.keyUrl}
            target="_blank"
            rel="noreferrer"
            className="shrink-0 text-xs text-[#2f6bff] hover:underline flex items-center gap-1"
          >
            Obtener clave <ExternalLink size={11} />
          </a>
        </div>
        <div className="flex gap-2">
          <Input
            id="ai-key"
            type="password"
            autoComplete="off"
            spellCheck={false}
            value={apiKey}
            onChange={(e) => {
              setApiKey(e.target.value);
              setTestError(null);
            }}
            placeholder={configured ? "•••••••• (guardada; escribe para reemplazarla)" : meta.keyHint}
            aria-invalid={testError ? true : undefined}
            aria-describedby="ai-key-hint"
          />
          <Button type="button" variant="outline" onClick={test} disabled={testing || !willHaveKey} className="shrink-0 gap-1.5">
            {testing && <Loader2 size={14} className="animate-spin" />} Verificar
          </Button>
        </div>
        {testError && (
          <p role="alert" className="text-xs text-red-600">
            {testError}
          </p>
        )}
        <p id="ai-key-hint" className="text-xs text-muted-foreground">
          La clave se guarda en tu espacio de trabajo y nunca se vuelve a mostrar en el navegador.
          {configured && (
            <>
              {" "}
              <button
                type="button"
                onClick={removeKey}
                disabled={removing}
                className="text-red-600 hover:underline disabled:opacity-50 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-red-500/40"
              >
                {removing ? "Eliminando…" : "Eliminar clave guardada"}
              </button>
            </>
          )}
        </p>
      </div>

      <div className="space-y-2">
        <label htmlFor="ai-model" className="text-sm font-medium">
          Modelo
        </label>
        {models.length > 0 ? (
          <select
            id="ai-model"
            value={model}
            onChange={(e) => setModel(e.target.value)}
            className="w-full h-9 rounded-lg border border-input bg-background px-2 text-sm"
          >
            <option value="">Por defecto ({meta.defaultModel})</option>
            {models.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        ) : (
          <Input id="ai-model" value={model} onChange={(e) => setModel(e.target.value)} placeholder={`Por defecto: ${meta.defaultModel}`} />
        )}
        <p className="text-xs text-muted-foreground">Pulsa «Verificar» para cargar la lista de modelos disponibles en tu cuenta.</p>
      </div>

      {enabled && !willHaveKey && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-[13px] text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300">
          {meta.label} no tiene clave: el asistente no podrá responder hasta que añadas una.
        </p>
      )}

      <div className="flex justify-end">
        <Button type="submit" disabled={saving} className="bg-[#2f6bff] hover:bg-[#1a55e8] text-white gap-1.5">
          {saving && <Loader2 size={14} className="animate-spin" />}
          {saving ? "Guardando…" : "Guardar"}
        </Button>
      </div>
    </form>
  );
}
