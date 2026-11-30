import { AiProviderError, type CompletionRequest } from "./types";

const BASE = "https://api.openai.com/v1";

async function readError(res: Response) {
  try {
    const j = (await res.json()) as { error?: { message?: string } };
    return j.error?.message ?? res.statusText;
  } catch {
    return res.statusText;
  }
}

/** ChatGPT via the OpenAI Chat Completions REST API. */
export async function completeWithOpenAI({ apiKey, model, system, messages }: CompletionRequest): Promise<string> {
  let res: Response;
  try {
    res = await fetch(`${BASE}/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model, messages: [{ role: "system", content: system }, ...messages] }),
      signal: AbortSignal.timeout(120_000),
    });
  } catch {
    throw new AiProviderError("No se pudo conectar con OpenAI.");
  }
  if (res.status === 401) throw new AiProviderError("La clave de API de OpenAI no es válida.");
  if (res.status === 404) throw new AiProviderError(`El modelo «${model}» no existe o no está disponible en tu cuenta de OpenAI.`);
  if (res.status === 429) throw new AiProviderError("Límite de uso o saldo de OpenAI agotado.");
  if (!res.ok) throw new AiProviderError(`Error de OpenAI (${res.status}): ${await readError(res)}`);
  const data = (await res.json()) as { choices?: { message?: { content?: string | null } }[] };
  const text = data.choices?.[0]?.message?.content?.trim();
  if (!text) throw new AiProviderError("OpenAI no devolvió texto.");
  return text;
}

export async function listOpenAIModels(apiKey: string): Promise<string[]> {
  const res = await fetch(`${BASE}/models`, { headers: { Authorization: `Bearer ${apiKey}` } }).catch(() => null);
  if (!res) throw new AiProviderError("No se pudo conectar con OpenAI.");
  if (res.status === 401) throw new AiProviderError("La clave de API de OpenAI no es válida.");
  if (!res.ok) throw new AiProviderError(`Error de OpenAI (${res.status}): ${await readError(res)}`);
  const data = (await res.json()) as { data?: { id: string }[] };
  return (data.data ?? [])
    .map((m) => m.id)
    .filter((id) => /^(gpt|o\d|chatgpt)/.test(id) && !/(audio|realtime|transcribe|tts|image|embedding|search)/.test(id))
    .sort()
    .reverse();
}
