import { authenticateBearer, originOf } from "@/features/chatgpt/oauth";
import { CORS, json, preflight } from "@/features/chatgpt/http";
import { handleRpc } from "@/features/chatgpt/mcp";

// MCP endpoint for the ChatGPT app (Streamable HTTP, stateless: every POST carries a JSON-RPC
// message and gets a JSON response). Requires an OAuth access token; without one it answers 401
// pointing to the protected resource metadata, which is how ChatGPT discovers the sign-in.

export const dynamic = "force-dynamic";
export const maxDuration = 60;
export const OPTIONS = preflight;

const unauthorized = (origin: string) =>
  json({ jsonrpc: "2.0", id: null, error: { code: -32001, message: "Se requiere iniciar sesión en NotiCRM" } }, 401, {
    "WWW-Authenticate": `Bearer resource_metadata="${origin}/.well-known/oauth-protected-resource"`,
  });

export async function POST(req: Request) {
  const origin = originOf(req);
  const auth = await authenticateBearer(req.headers.get("authorization"));
  if (!auth) return unauthorized(origin);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "JSON no válido" } }, 400);
  }
  const messages = Array.isArray(body) ? body : [body];
  if (!messages.length || messages.some((m) => !m || typeof m !== "object" || typeof (m as { method?: unknown }).method !== "string"))
    return json({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Petición no válida" } }, 400);

  const ctx = { user: auth.user, tenant: auth.tenant };
  const responses = (await Promise.all(messages.map((m) => handleRpc(m as Parameters<typeof handleRpc>[0], ctx, origin)))).filter(Boolean);
  // Only notifications: accepted, no body.
  if (!responses.length) return new Response(null, { status: 202, headers: CORS });
  return json(Array.isArray(body) ? responses : responses[0]);
}

// No server-initiated stream (stateless server).
export async function GET(req: Request) {
  const auth = await authenticateBearer(req.headers.get("authorization"));
  if (!auth) return unauthorized(originOf(req));
  return new Response(null, { status: 405, headers: { ...CORS, Allow: "POST, OPTIONS" } });
}
