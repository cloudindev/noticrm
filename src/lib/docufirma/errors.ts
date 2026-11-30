// DocuFirma API error. Every non-2xx response is parsed into this class:
// { "error": { "code", "message", "details" } } + the X-Request-Id header.

export class DocuFirmaError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: unknown;
  readonly requestId: string | null;
  /** Seconds to wait before retrying (429 Retry-After). */
  readonly retryAfter: number | null;

  constructor(init: { status: number; code: string; message?: string; details?: unknown; requestId?: string | null; retryAfter?: number | null }) {
    super(init.message || init.code);
    this.name = "DocuFirmaError";
    this.status = init.status;
    this.code = init.code;
    this.details = init.details ?? null;
    this.requestId = init.requestId ?? null;
    this.retryAfter = init.retryAfter ?? null;
  }
}

export const isDocuFirmaError = (e: unknown): e is DocuFirmaError => e instanceof DocuFirmaError;

/** Fallback code when the body has no `error.code`, derived from the HTTP status. */
export function codeForStatus(status: number): string {
  if (status === 400) return "bad_request";
  if (status === 401) return "unauthorized";
  if (status === 402) return "insufficient_credits";
  if (status === 403) return "forbidden";
  if (status === 404) return "not_found";
  if (status === 409) return "conflict";
  if (status === 413) return "payload_too_large";
  if (status === 422) return "validation_error";
  if (status === 429) return "rate_limited";
  if (status >= 500) return "server_error";
  return "unknown_error";
}

/** Builds a DocuFirmaError from a failed response body (already read as text). */
export function errorFromResponse(status: number, bodyText: string, headers: Headers): DocuFirmaError {
  let code = codeForStatus(status);
  let message = "";
  let details: unknown = null;
  try {
    const parsed = JSON.parse(bodyText) as { error?: { code?: unknown; message?: unknown; details?: unknown } };
    if (parsed && typeof parsed === "object" && parsed.error && typeof parsed.error === "object") {
      if (typeof parsed.error.code === "string" && parsed.error.code) code = parsed.error.code;
      if (typeof parsed.error.message === "string") message = parsed.error.message;
      details = parsed.error.details ?? null;
    }
  } catch {
    // Non-JSON error body (proxy/HTML): keep the status-derived code.
  }
  const ra = headers.get("retry-after");
  const retryAfter = ra && /^\d+$/.test(ra.trim()) ? Number(ra.trim()) : null;
  return new DocuFirmaError({ status, code, message: message || `HTTP ${status}`, details, requestId: headers.get("x-request-id"), retryAfter });
}
