import { exchangeCode, refreshTokens } from "@/features/chatgpt/oauth";
import { json, preflight, readParams } from "@/features/chatgpt/http";
import { RATE_LIMITS, clientIpFrom, rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";
export const OPTIONS = preflight;

export async function POST(req: Request) {
  const limited = await rateLimit(RATE_LIMITS.oauthTokenIp, clientIpFrom(req.headers));
  if (!limited.ok) return json({ error: "slow_down", error_description: "Demasiadas peticiones" }, 429);
  const p = await readParams(req);
  if (!p.client_id) return json({ error: "invalid_request", error_description: "Falta client_id" }, 400);
  let res;
  if (p.grant_type === "authorization_code") {
    if (!p.code || !p.redirect_uri || !p.code_verifier) return json({ error: "invalid_request", error_description: "Faltan code, redirect_uri o code_verifier" }, 400);
    res = await exchangeCode({ code: p.code, clientId: p.client_id, redirectUri: p.redirect_uri, codeVerifier: p.code_verifier });
  } else if (p.grant_type === "refresh_token") {
    if (!p.refresh_token) return json({ error: "invalid_request", error_description: "Falta refresh_token" }, 400);
    res = await refreshTokens({ refreshToken: p.refresh_token, clientId: p.client_id });
  } else {
    return json({ error: "unsupported_grant_type", error_description: "grant_type no soportado" }, 400);
  }
  if ("error" in res) return json(res, 400);
  return json(res);
}
