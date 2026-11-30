// Client-safe helpers to prepare a signer for DocuFirma.

/** "+34 600 12 34 56", "600123456", "0034600123456" → "+34600123456". Null when it cannot be made E.164. */
export function normalizePhone(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let p = raw.replace(/[\s().\-]/g, "");
  if (p.startsWith("00")) p = `+${p.slice(2)}`;
  // Spanish numbers without prefix (mobile 6/7, landline 8/9).
  if (/^[6789]\d{8}$/.test(p)) p = `+34${p}`;
  return /^\+[1-9]\d{6,14}$/.test(p) ? p : null;
}

/** "Pablo García López" → { firstName: "Pablo", lastName: "García López" } */
export function splitName(full: string): { firstName: string; lastName: string } {
  const parts = full.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstName: "", lastName: "" };
  if (parts.length === 1) return { firstName: parts[0], lastName: "" };
  return { firstName: parts[0], lastName: parts.slice(1).join(" ") };
}
