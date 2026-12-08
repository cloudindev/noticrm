"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { AlertTriangle, Download, ExternalLink, FileImage, FileSpreadsheet, FileText, FolderOpen, Loader2, Paperclip, Plus, Trash2, Unlink, Upload } from "lucide-react";
import { GoogleDriveLogo } from "@/components/brand-logos";
import { attachDriveFiles, createDriveFolder, getDrivePickerConfig, unlinkDriveFile, uploadToDrive } from "@/features/gdrive/actions";
import { pickDriveFiles } from "@/features/gdrive/components/drive-picker";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatDay } from "@/lib/crm-client";
import { deleteLeadDocument, uploadDocuments } from "../document-actions";
import { formatPackPrice, formatStorage, STORAGE_PACKS } from "@/features/storage/plans";
import { formatBytes, isPreviewable, MAX_DOCUMENT_BYTES, MAX_DOCUMENTS_PER_UPLOAD, type DocumentOwner, type LeadDocumentDTO } from "../documents";

function DocIcon({ doc }: { doc: LeadDocumentDTO }) {
  if (doc.source === "drive")
    return (
      <div className="h-9 w-9 shrink-0 rounded-lg border border-border/60 bg-background flex items-center justify-center">
        {doc.iconUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={doc.iconUrl} alt="" className="size-4" />
        ) : (
          <GoogleDriveLogo className="size-4" />
        )}
      </div>
    );
  const type = doc.contentType.toLowerCase();
  const ext = doc.name.split(".").pop()?.toLowerCase() ?? "";
  const Icon = type.startsWith("image/")
    ? FileImage
    : ["xls", "xlsx", "csv", "ods", "numbers"].includes(ext) || type.includes("spreadsheet")
      ? FileSpreadsheet
      : FileText;
  return (
    <div className="h-9 w-9 shrink-0 rounded-lg bg-cyan-500/10 text-cyan-700 dark:text-cyan-400 flex items-center justify-center">
      <Icon size={17} />
    </div>
  );
}

/** One document: opens in a new tab when the browser can show it, otherwise downloads. */
function DocumentRow({
  doc,
  tenantSlug,
  showLead,
  onDelete,
  deleting,
}: {
  doc: LeadDocumentDTO;
  tenantSlug: string;
  showLead?: boolean;
  onDelete?: () => void;
  deleting?: boolean;
}) {
  const drive = doc.source === "drive";
  const url = drive ? doc.url! : `/api/files/${doc.fileId}`;
  const preview = drive || isPreviewable(doc.contentType);
  return (
    <div className="group flex items-center gap-3 rounded-xl border border-border/60 p-2.5 pr-2 hover:bg-muted/30">
      <DocIcon doc={doc} />
      <div className="min-w-0 flex-1">
        <a
          href={preview ? `${url}?inline=1` : url}
          target={preview ? "_blank" : undefined}
          rel="noopener"
          className="block truncate text-sm font-medium hover:underline"
          title={doc.name}
        >
          {doc.name}
        </a>
        <div className="flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
          {showLead && doc.leadId && (
            <>
              <Link href={`/${tenantSlug}/leads/${doc.leadId}`} className="truncate max-w-[220px] hover:text-foreground hover:underline">
                {doc.leadName}
              </Link>
              <span>·</span>
            </>
          )}
          {drive ? (
            <span className="inline-flex items-center gap-1">
              <GoogleDriveLogo className="size-3" /> Google Drive
            </span>
          ) : (
            <span>{formatBytes(doc.size)}</span>
          )}
          <span>·</span>
          <span>{formatDay(doc.createdAt)}</span>
          {doc.uploadedBy && !showLead && (
            <>
              <span>·</span>
              <span className="truncate">{doc.uploadedBy}</span>
            </>
          )}
        </div>
      </div>
      <a
        href={url}
        {...(drive ? { target: "_blank", rel: "noopener" } : { download: true })}
        aria-label={drive ? `Abrir ${doc.name} en Google Drive` : `Descargar ${doc.name}`}
        title={drive ? "Abrir en Google Drive" : "Descargar"}
        className="h-8 w-8 shrink-0 inline-flex items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        {drive ? <ExternalLink size={15} /> : <Download size={15} />}
      </a>
      {onDelete && (
        <button
          type="button"
          onClick={onDelete}
          disabled={deleting}
          aria-label={drive ? `Quitar ${doc.name}` : `Eliminar ${doc.name}`}
          title={drive ? "Quitar de NotiCRM (sigue en Google Drive)" : "Eliminar"}
          className="h-8 w-8 shrink-0 inline-flex items-center justify-center rounded-md text-muted-foreground hover:bg-red-500/10 hover:text-red-600 disabled:opacity-50"
        >
          {deleting ? <Loader2 size={15} className="animate-spin" /> : drive ? <Unlink size={15} /> : <Trash2 size={15} />}
        </button>
      )}
    </div>
  );
}

/**
 * "Documentos" of an opportunity or a company: upload (button or drag and drop), open, download,
 * delete. A company also lists its opportunities' documents (labelled with the opportunity).
 * `compact` (company overview): a small upload button and the first few documents.
 */
export function RecordDocuments({
  tenantSlug,
  owner,
  documents,
  canUpload,
  canDeleteAny,
  currentUserId,
  compact = false,
  emptyText,
  drive,
  storage,
}: {
  tenantSlug: string;
  owner: DocumentOwner;
  documents: LeadDocumentDTO[];
  canUpload: boolean;
  canDeleteAny: boolean;
  currentUserId: string;
  compact?: boolean;
  emptyText?: string;
  /** Google Drive module (installed and configured): this member's connection and the record's folder. */
  drive?: { connected: boolean; folderUrl: string | null; connectHref: string };
  /** The workspace's document space: from 75% a warning links to the packs. */
  storage?: { usedBytes: number; limitBytes: number; warn: boolean; full: boolean };
}) {
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const [toDrive, setToDrive] = useState(false);
  const [driveBusy, setDriveBusy] = useState<null | "pick" | "folder">(null);

  const pickFromDrive = async () => {
    setDriveBusy("pick");
    try {
      const cfg = await getDrivePickerConfig(tenantSlug);
      if ("error" in cfg) return toast.error(cfg.error);
      const ids = await pickDriveFiles(cfg);
      if (!ids.length) return;
      const res = await attachDriveFiles(tenantSlug, owner, ids);
      if ("error" in res) toast.error(res.error);
      else toast.success(res.count === 1 ? "Archivo vinculado" : res.count ? `${res.count} archivos vinculados` : "Ya estaban vinculados");
    } catch {
      toast.error("No se pudo abrir Google Drive");
    } finally {
      setDriveBusy(null);
    }
  };

  const openFolder = async () => {
    if (drive?.folderUrl) return void window.open(drive.folderUrl, "_blank", "noopener");
    setDriveBusy("folder");
    const res = await createDriveFolder(tenantSlug, owner);
    setDriveBusy(null);
    if ("error" in res) return toast.error(res.error);
    toast.success("Carpeta creada en tu Google Drive");
    window.open(res.url, "_blank", "noopener");
  };

  const upload = async (list: FileList | File[] | null) => {
    const files = [...(list ?? [])];
    if (!files.length || uploading) return;
    if (files.length > MAX_DOCUMENTS_PER_UPLOAD) return toast.error(`Sube como máximo ${MAX_DOCUMENTS_PER_UPLOAD} archivos a la vez`);
    const big = files.find((f) => f.size > MAX_DOCUMENT_BYTES);
    if (big) return toast.error(`«${big.name}» pesa más de ${formatBytes(MAX_DOCUMENT_BYTES)}`);
    const fd = new FormData();
    files.forEach((f) => fd.append("file", f));
    setUploading(true);
    try {
      const viaDrive = toDrive && drive?.connected;
      const res = viaDrive ? await uploadToDrive(tenantSlug, owner, fd) : await uploadDocuments(tenantSlug, owner, fd);
      if ("error" in res) toast.error(res.error);
      else toast.success(`${res.count === 1 ? "Documento subido" : `${res.count} documentos subidos`}${viaDrive ? " a Google Drive" : ""}`);
    } catch {
      toast.error("No se pudo subir: comprueba el tamaño del archivo");
    } finally {
      setUploading(false);
      if (input.current) input.current.value = "";
    }
  };

  const remove = async (doc: LeadDocumentDTO) => {
    const drive = doc.source === "drive";
    if (!confirm(drive ? `¿Quitar «${doc.name}» de NotiCRM? El archivo seguirá en Google Drive.` : `¿Eliminar «${doc.name}»? No se puede deshacer.`)) return;
    setDeleting(doc.id);
    const res = drive ? await unlinkDriveFile(tenantSlug, doc.id) : await deleteLeadDocument(tenantSlug, doc.id);
    setDeleting(null);
    if ("error" in res) toast.error(res.error);
    else toast.success(drive ? "Quitado de NotiCRM" : "Documento eliminado");
  };

  const dropProps = canUpload
    ? {
        onDragOver: (e: React.DragEvent) => {
          if (![...e.dataTransfer.types].includes("Files")) return;
          e.preventDefault();
          setDragging(true);
        },
        onDragLeave: () => setDragging(false),
        onDrop: (e: React.DragEvent) => {
          e.preventDefault();
          setDragging(false);
          upload(e.dataTransfer.files);
        },
      }
    : {};
  const fileInput = <input ref={input} type="file" multiple className="hidden" onChange={(e) => upload(e.target.files)} />;
  const limit = compact && !all ? 5 : documents.length;
  const shown = documents.slice(0, limit);

  const storageWarning = canUpload && storage?.warn && (
    <div
      className={cn(
        "flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-[13px]",
        storage.full
          ? "border-red-200 bg-red-50 text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
          : "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300"
      )}
    >
      <AlertTriangle size={15} className="mt-0.5 shrink-0" />
      <p className="min-w-0 flex-1">
        {storage.full ? "Espacio de documentos lleno" : "Te queda poco espacio para documentos"}: {formatStorage(storage.usedBytes)} de {formatStorage(storage.limitBytes)}.{" "}
        {!compact && `Amplíalo desde ${formatPackPrice(STORAGE_PACKS[0].price)} al mes. `}
        <Link href={`/${tenantSlug}/settings/modules/docs`} className="font-semibold underline underline-offset-2">
          Ampliar espacio
        </Link>
      </p>
    </div>
  );

  return (
    <div className={cn("space-y-3", compact && dragging && "rounded-xl ring-2 ring-[#2f6bff]/40")} {...(compact ? dropProps : {})}>
      {storageWarning}
      {canUpload && !compact && (
        <div
          {...dropProps}
          className={cn(
            "flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-4 py-6 text-center transition-colors",
            dragging ? "border-[#2f6bff] bg-[#2f6bff]/5" : "border-border"
          )}
        >
          <div className="h-9 w-9 rounded-full bg-muted flex items-center justify-center text-muted-foreground">
            {uploading ? <Loader2 size={17} className="animate-spin" /> : <Upload size={17} />}
          </div>
          <p className="text-sm">{uploading ? "Subiendo…" : "Arrastra aquí presupuestos, planos, contratos…"}</p>
          <Button variant="outline" size="sm" className="gap-1.5" disabled={uploading} onClick={() => input.current?.click()}>
            <Paperclip size={13} /> Elegir archivos
          </Button>
          <p className="text-[11px] text-muted-foreground">Hasta {formatBytes(MAX_DOCUMENT_BYTES)} por archivo.</p>
          {drive?.connected && (
            <label className="flex items-center gap-1.5 text-xs text-muted-foreground cursor-pointer select-none">
              <input type="checkbox" checked={toDrive} onChange={(e) => setToDrive(e.target.checked)} className="accent-[#2f6bff]" />
              Guardar en Google Drive (carpeta de este registro)
            </label>
          )}
          {fileInput}
        </div>
      )}
      {canUpload && !compact && drive && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border/60 px-3 py-2.5">
          <GoogleDriveLogo className="size-5 shrink-0" />
          {drive.connected ? (
            <>
              <span className="mr-auto text-sm font-medium">Google Drive</span>
              <Button variant="outline" size="sm" className="gap-1.5" disabled={!!driveBusy} onClick={pickFromDrive}>
                {driveBusy === "pick" ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />} Añadir desde Google Drive
              </Button>
              <Button variant="outline" size="sm" className="gap-1.5" disabled={!!driveBusy} onClick={openFolder}>
                {driveBusy === "folder" ? <Loader2 size={13} className="animate-spin" /> : <FolderOpen size={13} />} {drive.folderUrl ? "Abrir carpeta" : "Crear carpeta"}
              </Button>
            </>
          ) : (
            <>
              <span className="mr-auto text-sm text-muted-foreground">Conecta tu Google Drive para vincular archivos a este registro.</span>
              <a href={drive.connectHref} className="inline-flex h-7 items-center rounded-md border border-border px-2.5 text-[0.8rem] font-medium hover:bg-muted">
                Conectar Google Drive
              </a>
            </>
          )}
        </div>
      )}
      {compact && (
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold">
            Documentos <span className="text-muted-foreground font-normal">({documents.length})</span>
          </h3>
          {canUpload && (
            <Button variant="ghost" size="sm" className="gap-1" disabled={uploading} onClick={() => input.current?.click()}>
              {uploading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />} Subir
            </Button>
          )}
          {fileInput}
        </div>
      )}
      {documents.length === 0 ? (
        <p className="text-sm text-muted-foreground border border-dashed border-border/60 rounded-xl p-4 text-center">
          {emptyText ?? "Todavía no hay documentos."}
          {compact && canUpload && " Arrástralos aquí o pulsa Subir."}
        </p>
      ) : (
        <div className="space-y-2">
          {shown.map((d) => {
            // Documents can be removed where they belong (a company shows its opportunities' too).
            const own = owner.type === "LEAD" ? d.leadId === owner.id : d.companyId === owner.id;
            return (
              <DocumentRow
                key={d.id}
                doc={d}
                tenantSlug={tenantSlug}
                showLead={owner.type === "COMPANY"}
                deleting={deleting === d.id}
                onDelete={own && canUpload && (canDeleteAny || d.uploadedById === currentUserId) ? () => remove(d) : undefined}
              />
            );
          })}
          {documents.length > shown.length && (
            <button type="button" onClick={() => setAll(true)} className="text-xs text-muted-foreground hover:text-foreground">
              Ver los {documents.length} documentos
            </button>
          )}
        </div>
      )}
    </div>
  );
}
