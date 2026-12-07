import { CORS, preflight } from "@/features/chatgpt/http";
import { handleMcpGet, handleMcpPost } from "@/features/chatgpt/mcp-route";
import type { AiApp } from "@/features/chatgpt/apps";

// MCP endpoints for Claude (/api/mcp/claude) and Gemini (/api/mcp/gemini).
export const dynamic = "force-dynamic";
export const maxDuration = 60;
export const OPTIONS = preflight;

type Ctx = { params: Promise<{ app: string }> };
const appOf = async (ctx: Ctx): Promise<AiApp | null> => {
  const { app } = await ctx.params;
  return app === "claude" || app === "gemini" ? app : null;
};
const notFound = () => new Response(null, { status: 404, headers: CORS });

export async function POST(req: Request, ctx: Ctx) {
  const app = await appOf(ctx);
  return app ? handleMcpPost(req, app) : notFound();
}

export async function GET(req: Request, ctx: Ctx) {
  const app = await appOf(ctx);
  return app ? handleMcpGet(req, app) : notFound();
}
