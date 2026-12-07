import { AiProviderError, MAX_AGENT_STEPS, parseToolArgs, type AgentRequest, type CompletionRequest } from "./types";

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

type OpenAIMessage = {
  role: "system" | "user" | "assistant" | "tool";
  content: string | null;
  tool_calls?: { id: string; type: "function"; function: { name: string; arguments: string } }[];
  tool_call_id?: string;
};

/** ChatGPT with CRM tools (Chat Completions function calling). */
export async function runOpenAIAgent({ apiKey, model, system, messages, tools, execute }: AgentRequest): Promise<string> {
  const convo: OpenAIMessage[] = [{ role: "system", content: system }, ...messages];
  const toolDefs = tools.map((t) => ({ type: "function", function: { name: t.name, description: t.description, parameters: t.parameters } }));
  for (let step = 0; step < MAX_AGENT_STEPS; step++) {
    let res: Response;
    try {
      res = await fetch(`${BASE}/chat/completions`, {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ model, messages: convo, tools: toolDefs }),
        signal: AbortSignal.timeout(120_000),
      });
    } catch {
      throw new AiProviderError("No se pudo conectar con OpenAI.");
    }
    if (res.status === 401) throw new AiProviderError("La clave de API de OpenAI no es válida.");
    if (res.status === 404) throw new AiProviderError(`El modelo «${model}» no existe o no está disponible en tu cuenta de OpenAI.`);
    if (res.status === 429) throw new AiProviderError("Límite de uso o saldo de OpenAI agotado.");
    if (!res.ok) throw new AiProviderError(`Error de OpenAI (${res.status}): ${await readError(res)}`);
    const data = (await res.json()) as { choices?: { message?: OpenAIMessage }[] };
    const msg = data.choices?.[0]?.message;
    if (!msg) throw new AiProviderError("OpenAI no devolvió respuesta.");
    if (!msg.tool_calls?.length) {
      const text = msg.content?.trim();
      if (!text) throw new AiProviderError("OpenAI no devolvió texto.");
      return text;
    }
    convo.push({ role: "assistant", content: msg.content ?? null, tool_calls: msg.tool_calls });
    for (const call of msg.tool_calls) {
      convo.push({ role: "tool", tool_call_id: call.id, content: await execute(call.function.name, parseToolArgs(call.function.arguments)) });
    }
  }
  return "He hecho varias operaciones pero no he podido terminar en un solo paso. Revisa los cambios realizados y dime cómo seguir.";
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
