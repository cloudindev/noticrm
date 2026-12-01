"use client";

import React, { useRef, useState, useTransition } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Camera, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { removeProfileAvatar, updateProfileAvatar } from "../actions";
import { IMAGE_ACCEPT, prepareImageUpload, UPLOAD_FAILED } from "./image-file";

interface AvatarUploadProps {
  currentImageUrl?: string | null;
  userName: string;
  userInitials: string;
  tenantSlug: string;
}

export function AvatarUpload({ currentImageUrl, userName, userInitials, tenantSlug }: AvatarUploadProps) {
  const [savedUrl, setSavedUrl] = useState<string | null>(currentImageUrl || null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(currentImageUrl || null);
  const [isPending, startTransition] = useTransition();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const pickFile = () => {
    if (!isPending) fileInputRef.current?.click();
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
      // Local instant preview while it uploads.
      const objectUrl = URL.createObjectURL(prepared.file);
      setPreviewUrl(objectUrl);

      const formData = new FormData();
      formData.append("file", prepared.file);
      const result = await updateProfileAvatar(tenantSlug, formData).catch(() => ({ error: UPLOAD_FAILED }));
      URL.revokeObjectURL(objectUrl);
      if ("error" in result) {
        toast.error(result.error);
        setPreviewUrl(savedUrl);
      } else {
        toast.success("Foto de perfil actualizada");
        setSavedUrl(result.url);
        setPreviewUrl(result.url);
      }
    });
  };

  const handleRemove = () => {
    startTransition(async () => {
      const result = await removeProfileAvatar(tenantSlug).catch(() => ({ error: "No se pudo eliminar la foto de perfil." }));
      if ("error" in result) return void toast.error(result.error);
      setSavedUrl(null);
      setPreviewUrl(null);
      toast.success("Foto de perfil eliminada");
    });
  };

  return (
    <div className="flex items-center gap-5 sm:gap-6">
      <input
        type="file"
        accept={IMAGE_ACCEPT}
        ref={fileInputRef}
        onChange={handleFileChange}
        className="hidden"
        tabIndex={-1}
        aria-hidden
      />

      <button
        type="button"
        onClick={pickFile}
        disabled={isPending}
        aria-label="Cambiar foto de perfil"
        className="relative group shrink-0 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-[#2f6bff] focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        <Avatar className="h-20 w-20 ring-1 ring-border/50 ring-offset-2 ring-offset-background group-hover:opacity-90 transition-opacity">
          {previewUrl && <AvatarImage src={previewUrl} alt={userName} className="object-cover" />}
          <AvatarFallback className="text-xl bg-primary/10 text-primary font-semibold">{userInitials}</AvatarFallback>
        </Avatar>
        <span
          aria-hidden
          className={`absolute inset-0 bg-black/40 rounded-full flex items-center justify-center transition-opacity ${isPending ? "opacity-100" : "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"}`}
        >
          {isPending ? <Loader2 className="w-6 h-6 text-white animate-spin" /> : <Camera className="w-6 h-6 text-white" />}
        </span>
      </button>

      <div className="text-sm min-w-0">
        <h2 className="font-semibold text-foreground mb-1">Foto de perfil</h2>
        <p className="text-muted-foreground text-[13px]">PNG, JPG, GIF o WebP de hasta 5 MB. Mejor si es cuadrada.</p>
        <div className="flex gap-3 mt-3" aria-live="polite">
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
      </div>
    </div>
  );
}
