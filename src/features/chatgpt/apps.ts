// The AI apps that connect to NotiCRM over MCP. Shared by server and client (plain data).

export const AI_APPS = {
  chatgpt: { module: "chatgpt", name: "ChatGPT", path: "/api/mcp" },
  claude: { module: "claude", name: "Claude", path: "/api/mcp/claude" },
  gemini: { module: "gemini", name: "Gemini", path: "/api/mcp/gemini" },
} as const;

export type AiApp = keyof typeof AI_APPS;
export const AI_APP_IDS = Object.keys(AI_APPS) as AiApp[];
export const isAiApp = (v: unknown): v is AiApp => typeof v === "string" && v in AI_APPS;

export const isAppInstalled = (tenant: { modules: string[] }, app: AiApp) => tenant.modules.includes(AI_APPS[app].module);

/** Which app an authorization is for: from the MCP URL it targets (RFC 8707 resource), else the client's name. */
export function appFromResource(resource: string | null | undefined, clientName: string): AiApp {
  if (resource) {
    try {
      const path = new URL(resource).pathname.replace(/\/+$/, "");
      const hit = AI_APP_IDS.find((a) => AI_APPS[a].path === path);
      if (hit) return hit;
    } catch {
      // not a URL: fall back to the name
    }
  }
  const n = clientName.toLowerCase();
  if (n.includes("claude") || n.includes("anthropic")) return "claude";
  if (n.includes("gemini") || n.includes("google")) return "gemini";
  return "chatgpt";
}
