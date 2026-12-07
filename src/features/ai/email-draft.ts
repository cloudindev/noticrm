/** Reads the model's {"subject","body"} answer; tolerates code fences and plain text. */
export function parseEmailDraft(text: string, fallbackSubject: string): { subject: string; body: string } {
  const raw = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start >= 0 && end > start) {
    try {
      const v = JSON.parse(raw.slice(start, end + 1)) as { subject?: unknown; body?: unknown };
      if (typeof v.body === "string" && v.body.trim()) {
        return { subject: (typeof v.subject === "string" && v.subject.trim()) || fallbackSubject, body: v.body.trim() };
      }
    } catch {
      // not JSON: use the text as the body
    }
  }
  return { subject: fallbackSubject, body: raw };
}
