import { originOf, protectedResourceMetadata } from "@/features/chatgpt/oauth";
import { json, preflight } from "@/features/chatgpt/http";
import { AI_APPS, AI_APP_IDS } from "@/features/chatgpt/apps";

// RFC 9728 protected resource metadata for each app's MCP endpoint
// (/.well-known/oauth-protected-resource/api/mcp/claude → the Claude endpoint; bare path → ChatGPT).
export const dynamic = "force-dynamic";
export const OPTIONS = preflight;

export async function GET(req: Request, ctx: { params: Promise<{ path?: string[] }> }) {
  const { path } = await ctx.params;
  const suffix = path?.length ? `/${path.join("/")}` : "";
  const app = AI_APP_IDS.find((a) => AI_APPS[a].path === suffix) ?? "chatgpt";
  return json(protectedResourceMetadata(originOf(req), app));
}
