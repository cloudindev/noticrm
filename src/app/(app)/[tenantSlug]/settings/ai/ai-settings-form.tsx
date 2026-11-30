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

export function AISettingsForm({ tenantSlug, initial, canEdit }: { tenantSlug: string; initial: Initial; canEdit: boolean }) {
  const router = useRouter();
  const [enabled, setEnabled] = useState(initial.enabled);
  const [provider, setProvider] = useState<AiProvider>(initial.provider);
  const [model, setModel] = useState(initial.model);
  const [apiKey, setApiKey] = useState("");
  const [models, setModels] = useState<string[]>([]);
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const meta = PROVIDERS.find((p) => p.id === provider)!;
  const configured = initial.configured[provider];

  const pick = (p: AiProvider) => {
    setProvider(p);
    setModels([]);
    setApiKey("");
    if (p !== initial.provider) setModel("");
    else setModel(initial.model);
  };

  const test = async () => {
    setTesting(true);
    const res = await testAiProvider(tenantSlug, provider, apiKey || null);
    setTesting(false);
    if ("error" in res) return toast.error(res.error);
    setModels(res.models);
    toast.success(`Clave válida · ${res.models.length} modelos disponibles`);
  };

  const save = async () => {
    setSaving(true);
    const res = await saveAiSettings(tenantSlug, { provider, model, enabled, apiKey: apiKey || null });
    setSaving(false);
    if ("error" in res) return toast.error(res.error);
    toast.success("Ajustes de IA guardados");
    setApiKey("");
    router.refresh();
  };

  const removeKey = async () => {
    if (!confirm(`¿Eliminar la clave guardada de ${meta.label}?`)) return;
    const res = await saveAiSettings(tenantSlug, { provider, model, enabled, clearKey: true });
    if ("error" in res) return toast.error(res.error);
    toast.success("Clave eliminada");
    router.refresh();
  };

  return (
    <div className="space-y-8">
      {!canEdit && (
        <p className="text-sm rounded-lg border bg-muted/40 px-4 py-3">Solo los administradores pueden cambiar la configuración de IA.</p>
      )}

      <div className="flex items-center justify-between rounded-xl border p-4">
        <div>
          <div className="text-sm font-medium">Asistente de IA</div>
          <div className="text-xs text-muted-foreground">Activa el chat con tus datos en la página de inicio.</div>
        </div>
        <Switch checked={enabled} onCheckedChange={setEnabled} disabled={!canEdit} />
      </div>

      <div className="space-y-3">
        <div className="text-sm font-medium">Proveedor</div>
        <div className="grid sm:grid-cols-3 gap-3">
          {PROVIDERS.map((p) => (
            <button
              key={p.id}
              type="button"
              disabled={!canEdit}
              onClick={() => pick(p.id)}
              className={cn(
                "rounded-xl border p-4 text-left transition-colors",
                provider === p.id ? "border-[#2f6bff] ring-2 ring-[#2f6bff]/15" : "hover:bg-muted/40"
              )}
            >
              <div className="text-sm font-semibold">{p.label}</div>
              <div className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                {initial.configured[p.id] ? (
                  <>
                    <CheckCircle2 size={12} className="text-green-600" /> Clave configurada
                  </>
                ) : (
                  "Sin clave"
                )}
              </div>
              {initial.provider === p.id && <div className="text-[10px] uppercase font-semibold text-[#2f6bff] mt-2">En uso</div>}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <label className="text-sm font-medium flex items-center gap-2">
            <KeyRound size={14} /> Clave de API de {meta.label}
          </label>
          <a href={meta.keyUrl} target="_blank" rel="noreferrer" className="text-xs text-[#2f6bff] hover:underline flex items-center gap-1">
            Obtener clave <ExternalLink size={11} />
          </a>
        </div>
        <div className="flex gap-2">
          <Input
            type="password"
            autoComplete="off"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder={configured ? "•••••••• (guardada — escribe para reemplazarla)" : meta.keyHint}
            disabled={!canEdit}
          />
          <Button variant="outline" onClick={test} disabled={!canEdit || testing || (!apiKey && !configured)} className="shrink-0 gap-1.5">
            {testing && <Loader2 size={14} className="animate-spin" />} Verificar
          </Button>
        </div>
        {configured && canEdit && (
          <button type="button" onClick={removeKey} className="text-xs text-red-600 hover:underline">
            Eliminar clave guardada
          </button>
        )}
        <p className="text-xs text-muted-foreground">La clave se guarda en tu espacio de trabajo y nunca se muestra de nuevo en el navegador.</p>
      </div>

      <div className="space-y-2">
        <label className="text-sm font-medium">Modelo</label>
        {models.length > 0 ? (
          <select
            value={model}
            onChange={(e) => setModel(e.target.value)}
            disabled={!canEdit}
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
          <Input value={model} onChange={(e) => setModel(e.target.value)} placeholder={`Por defecto: ${meta.defaultModel}`} disabled={!canEdit} />
        )}
        <p className="text-xs text-muted-foreground">Pulsa «Verificar» para cargar la lista de modelos disponibles en tu cuenta.</p>
      </div>

      {canEdit && (
        <div className="flex justify-end">
          <Button onClick={save} disabled={saving} className="bg-[#2f6bff] hover:bg-[#1a55e8] text-white">
            {saving ? "Guardando…" : "Guardar"}
          </Button>
        </div>
      )}
    </div>
  );
}
