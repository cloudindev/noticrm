// A web form submitter kept on the opportunity until it is won: only then is it saved as a Person.
// Shared by server and client: plain data helpers only.

export type PendingContact = {
  name: string | null;
  lastName: string | null;
  email: string | null;
  phone: string | null;
  jobTitle: string | null;
  city: string | null;
};

const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);

/** Reads the JSON column; null when empty or without any way to identify the person. */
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
  };
  return pc.name || pc.lastName || pc.email || pc.phone ? pc : null;
}

/** "Ana García", else the email, else the phone. */
export function pendingContactName(pc: PendingContact) {
  return [pc.name, pc.lastName].filter(Boolean).join(" ") || pc.email || pc.phone || "Contacto web";
}
