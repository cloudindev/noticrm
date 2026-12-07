// Opportunity documents: shared types and limits (server and client).

export type LeadDocumentDTO = {
  id: string;
  fileId: string;
  name: string;
  size: number;
  contentType: string;
  createdAt: string;
  uploadedBy: string | null;
  uploadedById: string | null;
  leadId: string;
  leadName: string;
};

/** Vercel rejects request bodies over 4.5 MB, so one file can't be bigger than this. */
export const MAX_DOCUMENT_BYTES = 4 * 1024 * 1024;
export const MAX_DOCUMENTS_PER_UPLOAD = 10;
export const MAX_DOCUMENTS_PER_LEAD = 200;

/** Types the browser can show directly (the file route serves them inline). */
export const isPreviewable = (contentType: string) => ["application/pdf", "image/png", "image/jpeg"].includes(contentType.toLowerCase());

export function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;
}
