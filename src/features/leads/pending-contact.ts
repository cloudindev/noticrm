// A web form submitter (and their company) kept on the opportunity until it is won: only then are
// they saved as a Person / Company. Shared by server and client: plain data helpers only.

export type PendingContact = {
  name: string | null;
  lastName: string | null;
  email: string | null;
  phone: string | null;
  jobTitle: string | null;
  city: string | null;
  /** Company name typed in the form, when no company with that name existed. */
  company: string | null;
  website: string | null;
};

const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);

/** There is a person to save (as opposed to only a company). */
export const hasPendingPerson = (pc: PendingContact) => Boolean(pc.name || pc.lastName || pc.email || pc.phone);

/** Reads the JSON column; null when empty or with nothing to save. */
export function parsePendingContact(raw: unknown): PendingContact | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  const pc: PendingContact = {
    name: str(o.name),
    lastName: str(o.lastName),
    email: str(o.email),
    phone: str(o.phone),
    jobTitle: str(o.jobTitle),
    city: str(o.city),
    company: str(o.company),
    website: str(o.website),
  };
  return hasPendingPerson(pc) || pc.company ? pc : null;
}

/** "Ana García", else the email, else the phone. */
export function pendingContactName(pc: PendingContact) {
  return [pc.name, pc.lastName].filter(Boolean).join(" ") || pc.email || pc.phone || "Contacto web";
}
