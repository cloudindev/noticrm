import Anthropic from "@anthropic-ai/sdk";
import { AiProviderError, MAX_AGENT_STEPS, parseToolArgs, type AgentRequest, type CompletionRequest } from "./types";

/** Claude via the official Anthropic SDK (Messages API). */
export async function completeWithClaude({ apiKey, model, system, messages }: CompletionRequest): Promise<string> {
  const client = new Anthropic({ apiKey, timeout: 120_000 });
  try {
    const response = await client.beta.messages.create({
      model,
      max_tokens: 16000,
      system,
      messages: messages.map((m) => ({ role: m.role, content: m.content })),
      // Effort defaults to "medium" on Claude Opus 5.5; set explicitly for a responsive chat.
      output_config: { effort: "medium" },
      // Server-side fallback: if the model declines for policy reasons, the API
      // retries on a suitable fallback model within the same request.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
    });

    if (response.stop_reason === "refusal") {
      throw new AiProviderError("El modelo ha declinado responder a esta petición.");
    }
    const text = response.content
      .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
      .map((b) => b.text)
      .join("\n")
      .trim();
    if (!text) throw new AiProviderError("Claude no devolvió texto.");
    if (response.stop_reason === "max_tokens") return `${text}\n\n_(respuesta truncada)_`;
    return text;
  } catch (err) {
    if (err instanceof AiProviderError) throw err;
    if (err instanceof Anthropic.AuthenticationError) throw new AiProviderError("La clave de API de Anthropic no es válida.");
    if (err instanceof Anthropic.PermissionDeniedError) throw new AiProviderError("La clave de Anthropic no tiene permiso para este modelo.");
    if (err instanceof Anthropic.NotFoundError) throw new AiProviderError(`El modelo «${model}» no existe en Anthropic.`);
    if (err instanceof Anthropic.RateLimitError) throw new AiProviderError("Límite de uso de Anthropic alcanzado. Inténtalo en un momento.");
    if (err instanceof Anthropic.BadRequestError) throw new AiProviderError(`Petición rechazada por Anthropic: ${err.message}`);
    if (err instanceof Anthropic.APIError) throw new AiProviderError(`Error de Anthropic (${err.status}): ${err.message}`);
    throw new AiProviderError("No se pudo conectar con Anthropic.");
  }
}

function claudeError(err: unknown, model: string): never {
  if (err instanceof AiProviderError) throw err;
  if (err instanceof Anthropic.AuthenticationError) throw new AiProviderError("La clave de API de Anthropic no es válida.");
  if (err instanceof Anthropic.PermissionDeniedError) throw new AiProviderError("La clave de Anthropic no tiene permiso para este modelo.");
  if (err instanceof Anthropic.NotFoundError) throw new AiProviderError(`El modelo «${model}» no existe en Anthropic.`);
  if (err instanceof Anthropic.RateLimitError) throw new AiProviderError("Límite de uso de Anthropic alcanzado. Inténtalo en un momento.");
  if (err instanceof Anthropic.BadRequestError) throw new AiProviderError(`Petición rechazada por Anthropic: ${err.message}`);
  if (err instanceof Anthropic.APIError) throw new AiProviderError(`Error de Anthropic (${err.status}): ${err.message}`);
  throw new AiProviderError("No se pudo conectar con Anthropic.");
}

/** Claude with CRM tools: manual tool-use loop (assistant content is passed back unchanged). */
export async function runClaudeAgent({ apiKey, model, system, messages, tools, execute }: AgentRequest): Promise<string> {
  const client = new Anthropic({ apiKey, timeout: 120_000 });
  const convo: Anthropic.Beta.BetaMessageParam[] = messages.map((m) => ({ role: m.role, content: m.content }));
  const toolDefs: Anthropic.Beta.BetaTool[] = tools.map((t) => ({
    name: t.name,
    description: t.description,
    input_schema: t.parameters as Anthropic.Beta.BetaTool.InputSchema,
  }));
  try {
    for (let step = 0; step < MAX_AGENT_STEPS; step++) {
      const response = await client.beta.messages.create({
        model,
        max_tokens: 16000,
        system,
        tools: toolDefs,
        messages: convo,
        output_config: { effort: "medium" },
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
      });
      if (response.stop_reason === "refusal") throw new AiProviderError("El modelo ha declinado responder a esta petición.");
      const text = response.content
        .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
        .map((b) => b.text)
        .join("\n")
        .trim();
      const calls = response.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === "tool_use");
      if (response.stop_reason !== "tool_use" || !calls.length) {
        if (response.stop_reason === "pause_turn") {
          convo.push({ role: "assistant", content: response.content });
          continue;
        }
        if (!text) throw new AiProviderError("Claude no devolvió texto.");
        return response.stop_reason === "max_tokens" ? `${text}\n\n_(respuesta truncada)_` : text;
      }
      convo.push({ role: "assistant", content: response.content });
      const results: Anthropic.Beta.BetaToolResultBlockParam[] = [];
      for (const call of calls) {
        results.push({ type: "tool_result", tool_use_id: call.id, content: await execute(call.name, parseToolArgs(call.input)) });
      }
      convo.push({ role: "user", content: results });
    }
    return "He hecho varias operaciones pero no he podido terminar en un solo paso. Revisa los cambios realizados y dime cómo seguir.";
  } catch (err) {
    claudeError(err, model);
  }
}

export async function listClaudeModels(apiKey: string): Promise<string[]> {
  const client = new Anthropic({ apiKey });
  try {
    const ids: string[] = [];
    for await (const m of client.models.list()) ids.push(m.id);
    return ids;
  } catch (err) {
    if (err instanceof Anthropic.AuthenticationError) throw new AiProviderError("La clave de API de Anthropic no es válida.");
    if (err instanceof Anthropic.APIError) throw new AiProviderError(`Error de Anthropic (${err.status}): ${err.message}`);
    throw new AiProviderError("No se pudo conectar con Anthropic.");
  }
}
