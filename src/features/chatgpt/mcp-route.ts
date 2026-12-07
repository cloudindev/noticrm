import "server-only";
import { authenticateBearer, originOf } from "./oauth";
import { CORS, json } from "./http";
import { handleRpc } from "./mcp";
import { AI_APPS, type AiApp } from "./apps";

// MCP endpoint handlers for one AI app (Streamable HTTP, stateless: every POST carries a JSON-RPC
// message and gets a JSON response). Without a valid token for this app it answers 401 pointing
// to the protected resource metadata, which is how ChatGPT / Claude / Gemini discover the sign-in.

const unauthorized = (origin: string, app: AiApp) =>
  json({ jsonrpc: "2.0", id: null, error: { code: -32001, message: "Se requiere iniciar sesión en NotiCRM" } }, 401, {
    "WWW-Authenticate": `Bearer resource_metadata="${origin}/.well-known/oauth-protected-resource${AI_APPS[app].path}"`,
  });

export async function handleMcpPost(req: Request, app: AiApp) {
  const origin = originOf(req);
  const auth = await authenticateBearer(req.headers.get("authorization"), app);
  if (!auth) return unauthorized(origin, app);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "JSON no válido" } }, 400);
  }
  const messages = Array.isArray(body) ? body : [body];
  if (!messages.length || messages.some((m) => !m || typeof m !== "object" || typeof (m as { method?: unknown }).method !== "string"))
    return json({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Petición no válida" } }, 400);

  const ctx = { user: auth.user, tenant: auth.tenant, app };
  const responses = (await Promise.all(messages.map((m) => handleRpc(m as Parameters<typeof handleRpc>[0], ctx, origin)))).filter(Boolean);
  if (!responses.length) return new Response(null, { status: 202, headers: CORS });
  return json(Array.isArray(body) ? responses : responses[0]);
}

/** No server-initiated stream (stateless server). */
export async function handleMcpGet(req: Request, app: AiApp) {
  const auth = await authenticateBearer(req.headers.get("authorization"), app);
  if (!auth) return unauthorized(originOf(req), app);
  return new Response(null, { status: 405, headers: { ...CORS, Allow: "POST, OPTIONS" } });
}
