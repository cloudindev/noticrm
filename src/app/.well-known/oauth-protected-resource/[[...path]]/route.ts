import { originOf, protectedResourceMetadata } from "@/features/chatgpt/oauth";
import { json, preflight } from "@/features/chatgpt/http";

// RFC 9728 protected resource metadata for the MCP endpoint (also at .../oauth-protected-resource/api/mcp).
export const dynamic = "force-dynamic";
export const GET = (req: Request) => json(protectedResourceMetadata(originOf(req)));
export const OPTIONS = preflight;
