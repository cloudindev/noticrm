import { preflight } from "@/features/chatgpt/http";
import { handleMcpGet, handleMcpPost } from "@/features/chatgpt/mcp-route";

// MCP endpoint for the ChatGPT app. Claude and Gemini have their own under /api/mcp/[app].
export const dynamic = "force-dynamic";
export const maxDuration = 60;
export const OPTIONS = preflight;
export const POST = (req: Request) => handleMcpPost(req, "chatgpt");
export const GET = (req: Request) => handleMcpGet(req, "chatgpt");
