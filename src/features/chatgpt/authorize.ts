import "server-only";
import { findClient, isValidRedirectUri } from "./oauth";
import { appFromResource, type AiApp } from "./apps";

export type AuthorizeRequest = {
  clientId: string;
  clientName: string;
  redirectUri: string;
  codeChallenge: string;
  state: string | null;
  resource: string | null;
  /** The AI app (ChatGPT, Claude, Gemini) the grant is for. */
  app: AiApp;
};

/**
 * Validates an authorization request. Errors that can't be sent back to the client (unknown client,
 * unregistered redirect URI) are shown on the page; the rest are redirected per RFC 6749.
 */
export async function parseAuthorizeRequest(p: Record<string, string | undefined>): Promise<
  { ok: true; req: AuthorizeRequest } | { ok: false; error: string; redirect?: string }
> {
  const clientId = p.client_id ?? "";
  const client = clientId ? await findClient(clientId) : null;
  if (!client) return { ok: false, error: "La aplicación que intenta conectarse no está registrada." };
  const redirectUri = p.redirect_uri ?? "";
  if (!redirectUri || !client.redirectUris.includes(redirectUri) || !isValidRedirectUri(redirectUri))
    return { ok: false, error: "La dirección de retorno de la aplicación no es válida." };
  const back = (error: string, description: string) => {
    const u = new URL(redirectUri);
    u.searchParams.set("error", error);
    u.searchParams.set("error_description", description);
    if (p.state) u.searchParams.set("state", p.state);
    return { ok: false as const, error: description, redirect: u.toString() };
  };
  if (p.response_type !== "code") return back("unsupported_response_type", "Solo se admite response_type=code");
  if (!p.code_challenge || p.code_challenge_method !== "S256" || !/^[A-Za-z0-9\-_]{43}$/.test(p.code_challenge))
    return back("invalid_request", "Se requiere PKCE con code_challenge_method=S256");
  return {
    ok: true,
    req: {
      clientId,
      clientName: client.name,
      redirectUri,
      codeChallenge: p.code_challenge,
      state: p.state ?? null,
      resource: p.resource ?? null,
      app: appFromResource(p.resource, client.name),
    },
  };
}
