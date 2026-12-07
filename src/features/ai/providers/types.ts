export type AiProvider = "gemini" | "openai" | "anthropic";

export type ChatTurn = { role: "user" | "assistant"; content: string };

export type CompletionRequest = {
  apiKey: string;
  model: string;
  system: string;
  messages: ChatTurn[];
};

export class AiProviderError extends Error {}

export const PROVIDERS: { id: AiProvider; label: string; defaultModel: string; keyHint: string; keyUrl: string }[] = [
  {
    id: "anthropic",
    label: "Claude (Anthropic)",
    defaultModel: "claude-opus-5-5",
    keyHint: "sk-ant-…",
    keyUrl: "https://console.anthropic.com/settings/keys",
  },
  {
    id: "openai",
    label: "ChatGPT (OpenAI)",
    defaultModel: "gpt-5",
    keyHint: "sk-…",
    keyUrl: "https://platform.openai.com/api-keys",
  },
  {
    id: "gemini",
    label: "Gemini (Google)",
    defaultModel: "gemini-flash-latest",
    keyHint: "AIza…",
    keyUrl: "https://aistudio.google.com/app/apikey",
  },
];

export const isProvider = (p: unknown): p is AiProvider => PROVIDERS.some((x) => x.id === p);
export const defaultModelFor = (p: AiProvider) => PROVIDERS.find((x) => x.id === p)!.defaultModel;

/** A tool the model may call (JSON Schema parameters), and the request for a tool-using turn. */
export type AgentToolDef = { name: string; description: string; parameters: Record<string, unknown> };
export type AgentRequest = CompletionRequest & {
  tools: AgentToolDef[];
  /** Runs a tool and returns its JSON result as text. */
  execute: (name: string, input: Record<string, unknown>) => Promise<string>;
};

/** Model ↔ tool round trips per user message (each may run several tools). */
export const MAX_AGENT_STEPS = 10;

/** Arguments arrive as JSON text from some providers: parse defensively. */
export function parseToolArgs(raw: unknown): Record<string, unknown> {
  if (raw && typeof raw === "object" && !Array.isArray(raw)) return raw as Record<string, unknown>;
  if (typeof raw === "string") {
    try {
      const v = JSON.parse(raw);
      return v && typeof v === "object" && !Array.isArray(v) ? v : {};
    } catch {
      return {};
    }
  }
  return {};
}

/** The workspace has AI enabled and a key for its provider. */
export function isAiReady(t: { aiEnabled: boolean; aiProvider: string | null; geminiApiKey: string | null; openaiApiKey: string | null; anthropicApiKey: string | null }) {
  const p: AiProvider = isProvider(t.aiProvider) ? t.aiProvider : "gemini";
  return t.aiEnabled && Boolean(p === "anthropic" ? t.anthropicApiKey : p === "openai" ? t.openaiApiKey : t.geminiApiKey);
}
