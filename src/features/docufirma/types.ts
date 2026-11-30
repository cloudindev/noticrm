// Client-safe shapes and helpers for the DocuFirma module.

export type SignerDTO = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  status: string;
  delivery: string | null;
  requireSms: boolean;
  signedAt: string | null;
  declinedAt: string | null;
  declineReason: string | null;
};

export type SignatureRequestDTO = {
  id: string;
  envelopeId: string;
  status: string;
  /** UI status: sent | partial | completed | declined | expired | canceled | draft */
  display: string;
  title: string;
  verificationCode: string | null;
  signers: SignerDTO[];
  sentAt: string | null;
  expiresAt: string | null;
  completedAt: string | null;
  declinedAt: string | null;
  expiredAt: string | null;
  canceledAt: string | null;
  signedFileId: string | null;
  evidenceFileId: string | null;
  filesStoredAt: string | null;
  filesError: string | null;
  createdAt: string;
};

export type SignerCandidate = {
  key: string;
  label: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
};

export type PackDTO = { slug: string; kind: "signatures" | "sms"; credits: number; priceCents: number; currency: string };

/** Everything the quote editor needs to render the e-signature UI. */
export type QuoteSignatureState = {
  /** Module configured on the server and enabled for the tenant (false = read-only history). */
  enabled: boolean;
  /** The member can send/remind/cancel (edit permission + writable workspace). */
  canSend: boolean;
  isAdmin: boolean;
  current: SignatureRequestDTO | null;
  previous: SignatureRequestDTO[];
  balance: { planActive: boolean; signatures: number | null; sms: number | null } | null;
  contacts: SignerCandidate[];
  defaultMessage: string;
  defaultExpiryDays: number;
};

export type SendForSignatureInput = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  requireSms: boolean;
  inPerson: boolean;
  message: string;
  expiryDays: number;
  reminderDays: number;
};

/** `{ success }` or `{ error }`; payment problems carry `code` so the UI can offer the right checkout. */
export type DocuFirmaActionError = { error: string; code?: string; details?: unknown };

export const ACTIVE_SIGNATURE_STATUSES = ["draft", "sent", "viewed"];
export const TERMINAL_SIGNATURE_STATUSES = ["completed", "declined", "expired", "canceled"];

export const isActiveSignature = (status: string | null | undefined) => !!status && ACTIVE_SIGNATURE_STATUSES.includes(status);

/** Display status for badges: "partial" when some (not all) signers already signed. */
export function signatureDisplayStatus(status: string, signers: { status: string }[]): string {
  if (status === "sent" || status === "viewed") return signers.some((s) => s.status === "signed") ? "partial" : "sent";
  return status;
}

export const formatPrice = (cents: number, currency = "eur") =>
  new Intl.NumberFormat("es-ES", { style: "currency", currency: currency.toUpperCase(), minimumFractionDigits: cents % 100 ? 2 : 0 }).format(cents / 100);
