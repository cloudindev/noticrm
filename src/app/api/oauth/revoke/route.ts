import { revokeToken } from "@/features/chatgpt/oauth";
import { json, preflight, readParams } from "@/features/chatgpt/http";

// RFC 7009: always 200, whether or not the token existed.
export const dynamic = "force-dynamic";
export const OPTIONS = preflight;

export async function POST(req: Request) {
  const p = await readParams(req);
  if (p.token) await revokeToken(p.token);
  return json({});
}
