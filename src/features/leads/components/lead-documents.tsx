"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Download, FileImage, FileSpreadsheet, FileText, Loader2, Paperclip, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatDay } from "@/lib/crm-client";
import { deleteLeadDocument, uploadDocuments } from "../document-actions";
import { formatBytes, isPreviewable, MAX_DOCUMENT_BYTES, MAX_DOCUMENTS_PER_UPLOAD, type DocumentOwner, type LeadDocumentDTO } from "../documents";

function DocIcon({ doc }: { doc: LeadDocumentDTO }) {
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
  const url = `/api/files/${doc.fileId}`;
  const preview = isPreviewable(doc.contentType);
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
          <span>{formatBytes(doc.size)}</span>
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
        download
        aria-label={`Descargar ${doc.name}`}
        title="Descargar"
        className="h-8 w-8 shrink-0 inline-flex items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <Download size={15} />
      </a>
      {onDelete && (
        <button
          type="button"
          onClick={onDelete}
          disabled={deleting}
          aria-label={`Eliminar ${doc.name}`}
          title="Eliminar"
          className="h-8 w-8 shrink-0 inline-flex items-center justify-center rounded-md text-muted-foreground hover:bg-red-500/10 hover:text-red-600 disabled:opacity-50"
        >
          {deleting ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />}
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
}: {
  tenantSlug: string;
  owner: DocumentOwner;
  documents: LeadDocumentDTO[];
  canUpload: boolean;
  canDeleteAny: boolean;
  currentUserId: string;
  compact?: boolean;
  emptyText?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [all, setAll] = useState(false);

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
      const res = await uploadDocuments(tenantSlug, owner, fd);
      if ("error" in res) toast.error(res.error);
      else toast.success(res.count === 1 ? "Documento subido" : `${res.count} documentos subidos`);
    } catch {
      toast.error("No se pudo subir: comprueba el tamaño del archivo");
    } finally {
      setUploading(false);
      if (input.current) input.current.value = "";
    }
  };

  const remove = async (doc: LeadDocumentDTO) => {
    if (!confirm(`¿Eliminar «${doc.name}»? No se puede deshacer.`)) return;
    setDeleting(doc.id);
    const res = await deleteLeadDocument(tenantSlug, doc.id);
    setDeleting(null);
    if ("error" in res) toast.error(res.error);
    else toast.success("Documento eliminado");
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

  return (
    <div className={cn("space-y-3", compact && dragging && "rounded-xl ring-2 ring-[#2f6bff]/40")} {...(compact ? dropProps : {})}>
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
          {fileInput}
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
