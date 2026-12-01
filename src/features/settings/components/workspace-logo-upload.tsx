"use client";

import React, { useRef, useState, useTransition } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Camera, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { removeWorkspaceLogo, updateWorkspaceLogo } from "../actions";
import { IMAGE_ACCEPT, prepareImageUpload, UPLOAD_FAILED } from "./image-file";

interface WorkspaceLogoUploadProps {
  currentLogoUrl?: string | null;
  workspaceName: string;
  tenantSlug: string;
  canEdit?: boolean;
}

export function WorkspaceLogoUpload({ currentLogoUrl, workspaceName, tenantSlug, canEdit = true }: WorkspaceLogoUploadProps) {
  const [savedUrl, setSavedUrl] = useState<string | null>(currentLogoUrl || null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(currentLogoUrl || null);
  const [isPending, startTransition] = useTransition();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const pickFile = () => {
    if (canEdit && !isPending) fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    e.target.value = "";
    if (!picked) return;

    startTransition(async () => {
      const prepared = await prepareImageUpload(picked);
      if ("error" in prepared) {
        toast.error(prepared.error);
        return;
      }
      const objectUrl = URL.createObjectURL(prepared.file);
      setPreviewUrl(objectUrl);

      const formData = new FormData();
      formData.append("file", prepared.file);
      const result = await updateWorkspaceLogo(tenantSlug, formData).catch(() => ({ error: UPLOAD_FAILED }));
      URL.revokeObjectURL(objectUrl);
      if ("error" in result) {
        toast.error(result.error);
        setPreviewUrl(savedUrl);
      } else {
        toast.success("Logo actualizado");
        setSavedUrl(result.url);
        setPreviewUrl(result.url);
      }
    });
  };

  const handleRemove = () => {
    startTransition(async () => {
      const result = await removeWorkspaceLogo(tenantSlug).catch(() => ({ error: "No se pudo eliminar el logo." }));
      if ("error" in result) return void toast.error(result.error);
      setSavedUrl(null);
      setPreviewUrl(null);
      toast.success("Logo eliminado");
    });
  };

  const logo = (
    <Avatar className="h-16 w-16 rounded-full border border-border/50 shadow-sm group-hover:opacity-90 transition-opacity bg-[#2f6bff]">
      {previewUrl && <AvatarImage src={previewUrl} alt={`Logo de ${workspaceName}`} className="object-cover" />}
      <AvatarFallback className="rounded-full text-2xl font-medium bg-transparent text-white">
        {workspaceName.charAt(0).toUpperCase()}
      </AvatarFallback>
    </Avatar>
  );

  return (
    <div className="mb-8 flex items-start gap-5 sm:gap-6">
      {canEdit && (
        <input
          type="file"
          accept={IMAGE_ACCEPT}
          ref={fileInputRef}
          onChange={handleFileChange}
          className="hidden"
          tabIndex={-1}
          aria-hidden
        />
      )}

      {canEdit ? (
        <button
          type="button"
          onClick={pickFile}
          disabled={isPending}
          aria-label="Cambiar logo del espacio de trabajo"
          className="relative group shrink-0 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-[#2f6bff] focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          {logo}
          <span
            aria-hidden
            className={`absolute inset-0 bg-black/40 rounded-full flex items-center justify-center transition-opacity ${isPending ? "opacity-100" : "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"}`}
          >
            {isPending ? <Loader2 className="w-5 h-5 text-white animate-spin" /> : <Camera className="w-5 h-5 text-white" />}
          </span>
        </button>
      ) : (
        <div className="shrink-0">{logo}</div>
      )}

      <div className="flex flex-col gap-1.5 pt-0.5 min-w-0">
        <h2 className="text-sm font-semibold">Logo del espacio</h2>
        <p className="text-xs text-muted-foreground mb-1">PNG, JPG, GIF o WebP de hasta 5 MB. Se muestra en la barra lateral.</p>
        {canEdit && (
          <div className="flex items-center gap-3" aria-live="polite">
            <button
              type="button"
              onClick={pickFile}
              disabled={isPending}
              className="text-xs font-medium text-[#2f6bff] hover:text-[#1a55e8] transition-colors disabled:opacity-50 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-[#2f6bff]/50"
            >
              {isPending ? "Guardando…" : previewUrl ? "Cambiar imagen" : "Subir imagen"}
            </button>
            {previewUrl && (
              <button
                type="button"
                onClick={handleRemove}
                disabled={isPending}
                className="text-xs font-medium text-red-600 hover:text-red-700 transition-colors disabled:opacity-50 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-red-500/50"
              >
                Eliminar
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
