import { authServerMetadata, originOf } from "@/features/chatgpt/oauth";
import { json, preflight } from "@/features/chatgpt/http";

// RFC 8414 metadata (also answers path-suffixed lookups such as /.well-known/oauth-authorization-server/api/mcp).
export const dynamic = "force-dynamic";
export const GET = (req: Request) => json(authServerMetadata(originOf(req)));
export const OPTIONS = preflight;
