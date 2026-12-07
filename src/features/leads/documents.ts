// Documents of opportunities and companies: shared types and limits (server and client).

export type LeadDocumentDTO = {
  id: string;
  fileId: string;
  name: string;
  size: number;
  contentType: string;
  createdAt: string;
  uploadedBy: string | null;
  uploadedById: string | null;
  /** The opportunity it belongs to (null for a document attached directly to a company). */
  leadId: string | null;
  leadName: string | null;
  companyId: string | null;
  /** Google Drive link (instead of a file stored in NotiCRM). */
  source?: "drive";
  url?: string;
  iconUrl?: string | null;
};

/** Records that hold documents. */
export type DocumentOwner = { type: "LEAD" | "COMPANY"; id: string };

/** Vercel rejects request bodies over 4.5 MB, so one file can't be bigger than this. */
export const MAX_DOCUMENT_BYTES = 4 * 1024 * 1024;
export const MAX_DOCUMENTS_PER_UPLOAD = 10;
/** Per opportunity or company. */
export const MAX_DOCUMENTS_PER_RECORD = 200;

/** Types the browser can show directly (the file route serves them inline). */
export const isPreviewable = (contentType: string) => ["application/pdf", "image/png", "image/jpeg"].includes(contentType.toLowerCase());

export function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;
}
