import { headers } from "next/headers";

/** Absolute base URL of the app: NEXT_PUBLIC_APP_URL in production, otherwise derived from the request. */
export async function getAppUrl(): Promise<string> {
  // In production, links in emails (invites, password resets) must never come from request headers.
  const configured = process.env.NEXT_PUBLIC_APP_URL;
  if (configured && process.env.NODE_ENV === "production") return configured.replace(/\/$/, "");
  try {
    const h = await headers();
    const origin = h.get("origin");
    if (origin && /^https?:\/\//.test(origin)) return origin.replace(/\/$/, "");
    const host = h.get("x-forwarded-host") || h.get("host");
    if (host) {
      const proto =
        h.get("x-forwarded-proto")?.split(",")[0]?.trim() ||
        (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
      return `${proto}://${host}`;
    }
  } catch {
    // headers() unavailable outside a request
  }
  return (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");
}

/** Only allow same-origin relative paths as post-login destinations. */
export function safeCallbackPath(value: unknown): string | null {
  if (typeof value !== "string") return null;
  // Browsers strip tabs/newlines and treat "\\" like "/", so "/\t/evil.com" would become "//evil.com".
  if (/[\u0000-\u001F\u007F\\]/.test(value)) return null;
  if (!value.startsWith("/") || value.startsWith("//")) return null;
  // Final guard: it must resolve to the same origin.
  try {
    if (new URL(value, "http://noticrm.local").origin !== "http://noticrm.local") return null;
  } catch {
    return null;
  }
  if (value.startsWith("/login") || value.startsWith("/register") || value.startsWith("/signout")) return null;
  return value;
}
