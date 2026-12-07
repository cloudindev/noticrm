import { isValidRedirectUri, registerClient } from "@/features/chatgpt/oauth";
import { json, preflight } from "@/features/chatgpt/http";
import { RATE_LIMITS, clientIpFrom, rateLimit } from "@/lib/rate-limit";

// RFC 7591 dynamic client registration (public clients, PKCE). ChatGPT registers itself here.
export const dynamic = "force-dynamic";
export const OPTIONS = preflight;

export async function POST(req: Request) {
  const limited = await rateLimit(RATE_LIMITS.oauthRegisterIp, clientIpFrom(req.headers));
  if (!limited.ok) return json({ error: "slow_down", error_description: "Demasiados registros" }, 429);
  let body: { client_name?: unknown; redirect_uris?: unknown };
  try {
    body = await req.json();
  } catch {
    return json({ error: "invalid_client_metadata", error_description: "JSON no válido" }, 400);
  }
  const uris = Array.isArray(body.redirect_uris) ? body.redirect_uris.filter((u): u is string => typeof u === "string") : [];
  if (!uris.length || uris.length > 10 || !uris.every(isValidRedirectUri))
    return json({ error: "invalid_redirect_uri", error_description: "redirect_uris debe contener URLs https válidas" }, 400);
  const name = typeof body.client_name === "string" && body.client_name.trim() ? body.client_name.trim() : "Aplicación";
  const client = await registerClient({ name, redirectUris: uris });
  return json(
    {
      client_id: client.clientId,
      client_name: client.name,
      redirect_uris: client.redirectUris,
      token_endpoint_auth_method: "none",
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      client_id_issued_at: Math.floor(client.createdAt.getTime() / 1000),
    },
    201
  );
}
