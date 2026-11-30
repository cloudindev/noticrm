import { headers } from "next/headers";

/** Absolute base URL of the app, derived from the current request (falls back to NEXT_PUBLIC_APP_URL). */
export async function getAppUrl(): Promise<string> {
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
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return null;
  if (value.startsWith("/login") || value.startsWith("/register") || value.startsWith("/signout")) return null;
  return value;
}
