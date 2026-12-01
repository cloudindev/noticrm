"use client";

import React, { useState } from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Copy, Loader2, Save } from 'lucide-react';
import { toast } from 'sonner';
import { updateGeneralSettings } from '../actions';

interface GeneralSettingsFormProps {
  tenantSlug: string;
  initialName: string;
  canEdit?: boolean;
}

export function GeneralSettingsForm({ tenantSlug, initialName, canEdit = true }: GeneralSettingsFormProps) {
  const [name, setName] = useState(initialName);
  const [savedName, setSavedName] = useState(initialName);
  const [isPending, setIsPending] = useState(false);

  const copySlug = () => {
    navigator.clipboard
      .writeText(tenantSlug)
      .then(() => toast.success("Identificador copiado"))
      .catch(() => toast.error("No se pudo copiar el identificador"));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      toast.error("El nombre debe tener al menos 2 caracteres.");
      return;
    }

    setIsPending(true);
    const result = await updateGeneralSettings(tenantSlug, { name }).catch(() => ({
      error: "No se pudo conectar con el servidor. Inténtalo de nuevo.",
    }));
    setIsPending(false);

    if ("error" in result) {
      toast.error(result.error);
    } else {
      setSavedName(name.trim());
      toast.success("Nombre del espacio actualizado");
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6 max-w-3xl">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="flex flex-col gap-2">
          <label htmlFor="workspace-name" className="text-xs font-semibold text-muted-foreground">Nombre</label>
          <Input
            id="workspace-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={!canEdit}
            maxLength={80}
            className="h-9 shadow-sm px-3 font-medium" 
          />
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor="workspace-slug" className="text-xs font-semibold text-muted-foreground">Identificador (URL)</label>
          <div className="relative">
            <Input
              id="workspace-slug"
              value={tenantSlug}
              readOnly
              aria-describedby="workspace-slug-hint"
              className="h-9 shadow-sm bg-muted/30 px-3 pr-8 text-muted-foreground" 
            />
            <button 
              type="button"
              onClick={copySlug}
              aria-label="Copiar identificador"
              title="Copiar identificador"
              className="absolute right-1.5 top-1.5 inline-flex h-6 w-6 items-center justify-center rounded text-muted-foreground hover:text-foreground hover:bg-muted transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[#2f6bff]/50"
            >
              <Copy size={14} />
            </button>
          </div>
          <p id="workspace-slug-hint" className="text-[11px] text-muted-foreground mt-1">
            Forma parte de todas las URL del espacio (noticrm.com/{tenantSlug}/…) y no se puede cambiar, para no romper enlaces ni marcadores.
          </p>
        </div>
      </div>
      
      {canEdit ? <div className="flex justify-start">
        <Button 
          type="submit" 
          disabled={isPending || name.trim() === savedName}
          className="bg-[#2f6bff] hover:bg-[#1a55e8] text-white shadow-sm h-8 px-4 font-medium rounded-md gap-2"
        >
          {isPending ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
          Guardar cambios
        </Button>
      </div> : <p className="text-xs text-muted-foreground">Solo los administradores pueden cambiar estos ajustes.</p>}
    </form>
  );
}
