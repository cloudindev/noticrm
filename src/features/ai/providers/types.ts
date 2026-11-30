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
