import { AiProviderError, MAX_AGENT_STEPS, parseToolArgs, type AgentRequest, type CompletionRequest } from "./types";

const BASE = "https://generativelanguage.googleapis.com/v1beta";

async function readError(res: Response) {
  try {
    const j = (await res.json()) as { error?: { message?: string } };
    return j.error?.message ?? res.statusText;
  } catch {
    return res.statusText;
  }
}

/** Gemini via the Generative Language REST API. */
export async function completeWithGemini({ apiKey, model, system, messages }: CompletionRequest): Promise<string> {
  let res: Response;
  try {
    res = await fetch(`${BASE}/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: { "x-goog-api-key": apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: messages.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] })),
      }),
      signal: AbortSignal.timeout(120_000),
    });
  } catch {
    throw new AiProviderError("No se pudo conectar con Gemini.");
  }
  if (res.status === 400 || res.status === 403) {
    const msg = await readError(res);
    if (/api.?key/i.test(msg)) throw new AiProviderError("La clave de API de Gemini no es válida.");
    throw new AiProviderError(`Error de Gemini: ${msg}`);
  }
  if (res.status === 404) throw new AiProviderError(`El modelo «${model}» no existe en Gemini.`);
  if (res.status === 429) throw new AiProviderError("Límite de uso de Gemini alcanzado.");
  if (!res.ok) throw new AiProviderError(`Gemini no está disponible ahora mismo (error ${res.status}). Inténtalo más tarde.`);
  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[];
    promptFeedback?: { blockReason?: string };
  };
  if (data.promptFeedback?.blockReason) throw new AiProviderError("Gemini ha bloqueado esta petición.");
  const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("").trim();
  if (!text) throw new AiProviderError("Gemini no devolvió texto.");
  return text;
}

type GeminiPart = { text?: string; functionCall?: { id?: string; name: string; args?: unknown }; functionResponse?: unknown; thoughtSignature?: string };
type GeminiContent = { role: "user" | "model"; parts: GeminiPart[] };

/** Gemini with CRM tools (function calling). Model turns are passed back unchanged (thought signatures). */
export async function runGeminiAgent({ apiKey, model, system, messages, tools, execute }: AgentRequest): Promise<string> {
  const contents: GeminiContent[] = messages.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] }));
  const functionDeclarations = tools.map((t) => ({ name: t.name, description: t.description, parametersJsonSchema: t.parameters }));
  for (let step = 0; step < MAX_AGENT_STEPS; step++) {
    let res: Response;
    try {
      res = await fetch(`${BASE}/models/${encodeURIComponent(model)}:generateContent`, {
        method: "POST",
        headers: { "x-goog-api-key": apiKey, "Content-Type": "application/json" },
        body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents, tools: [{ functionDeclarations }] }),
        signal: AbortSignal.timeout(120_000),
      });
    } catch {
      throw new AiProviderError("No se pudo conectar con Gemini.");
    }
    if (res.status === 400 || res.status === 403) {
      const msg = await readError(res);
      if (/api.?key/i.test(msg)) throw new AiProviderError("La clave de API de Gemini no es válida.");
      throw new AiProviderError(`Error de Gemini: ${msg}`);
    }
    if (res.status === 404) throw new AiProviderError(`El modelo «${model}» no existe en Gemini.`);
    if (res.status === 429) throw new AiProviderError("Límite de uso de Gemini alcanzado.");
    if (!res.ok) throw new AiProviderError(`Gemini no está disponible ahora mismo (error ${res.status}). Inténtalo más tarde.`);
    const data = (await res.json()) as { candidates?: { content?: GeminiContent }[]; promptFeedback?: { blockReason?: string } };
    if (data.promptFeedback?.blockReason) throw new AiProviderError("Gemini ha bloqueado esta petición.");
    const content = data.candidates?.[0]?.content;
    const parts = content?.parts ?? [];
    const calls = parts.filter((p) => p.functionCall).map((p) => p.functionCall!);
    if (!calls.length) {
      const text = parts.map((p) => p.text ?? "").join("").trim();
      if (!text) throw new AiProviderError("Gemini no devolvió texto.");
      return text;
    }
    contents.push({ role: "model", parts });
    const responses: GeminiPart[] = [];
    for (const call of calls) {
      const out = await execute(call.name, parseToolArgs(call.args));
      let result: unknown;
      try {
        result = JSON.parse(out);
      } catch {
        result = out;
      }
      responses.push({ functionResponse: { ...(call.id ? { id: call.id } : {}), name: call.name, response: { result } } });
    }
    contents.push({ role: "user", parts: responses });
  }
  return "He hecho varias operaciones pero no he podido terminar en un solo paso. Revisa los cambios realizados y dime cómo seguir.";
}

export async function listGeminiModels(apiKey: string): Promise<string[]> {
  const res = await fetch(`${BASE}/models?pageSize=200`, { headers: { "x-goog-api-key": apiKey } }).catch(() => null);
  if (!res) throw new AiProviderError("No se pudo conectar con Gemini.");
  if (!res.ok) {
    const msg = await readError(res);
    if (/api.?key/i.test(msg) || res.status === 400 || res.status === 401 || res.status === 403)
      throw new AiProviderError("La clave de API de Gemini no es válida.");
    throw new AiProviderError(`Gemini no está disponible ahora mismo (error ${res.status}). Inténtalo más tarde.`);
  }
  const data = (await res.json()) as { models?: { name: string; supportedGenerationMethods?: string[] }[] };
  return (data.models ?? [])
    .filter((m) => m.supportedGenerationMethods?.includes("generateContent") && m.name.includes("gemini"))
    .map((m) => m.name.replace(/^models\//, ""));
}
