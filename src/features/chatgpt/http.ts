import "server-only";

// CORS for the public OAuth/MCP endpoints: callers authenticate with bearer tokens (never cookies),
// so any origin may call them (MCP inspectors run in the browser).
export const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type, Mcp-Session-Id, Mcp-Protocol-Version",
  "Access-Control-Expose-Headers": "WWW-Authenticate, Mcp-Session-Id",
  "Access-Control-Max-Age": "86400",
};

export const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store", ...CORS, ...headers } });

export const preflight = () => new Response(null, { status: 204, headers: CORS });

/** Reads an application/x-www-form-urlencoded or JSON body as a flat string map. */
export async function readParams(req: Request): Promise<Record<string, string>> {
  const type = (req.headers.get("content-type") ?? "").toLowerCase();
  try {
    if (type.includes("application/json")) {
      const v = (await req.json()) as Record<string, unknown>;
      return Object.fromEntries(Object.entries(v ?? {}).filter(([, x]) => typeof x === "string") as [string, string][]);
    }
    const text = await req.text();
    return Object.fromEntries(new URLSearchParams(text));
  } catch {
    return {};
  }
}
