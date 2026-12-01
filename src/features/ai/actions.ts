"use server";

import { prisma } from "@/lib/prisma";
import { actionError, requireActionContext } from "@/lib/tenant";
import { revalidateTenant } from "@/lib/crm";
import { RATE_LIMITS, rateLimitAll, rateLimitMessage } from "@/lib/rate-limit";
import { buildCrmContext, SYSTEM_PROMPT } from "./context";
import { AiProviderError, defaultModelFor, isProvider, type AiProvider, type ChatTurn } from "./providers/types";
import { completeWithClaude, listClaudeModels } from "./providers/anthropic";
import { completeWithOpenAI, listOpenAIModels } from "./providers/openai";
import { completeWithGemini, listGeminiModels } from "./providers/gemini";

function keyFor(tenant: { geminiApiKey: string | null; openaiApiKey: string | null; anthropicApiKey: string | null }, p: AiProvider) {
  return p === "anthropic" ? tenant.anthropicApiKey : p === "openai" ? tenant.openaiApiKey : tenant.geminiApiKey;
}

async function complete(provider: AiProvider, req: Parameters<typeof completeWithClaude>[0]) {
  if (provider === "anthropic") return completeWithClaude(req);
  if (provider === "openai") return completeWithOpenAI(req);
  return completeWithGemini(req);
}

export async function sendChatMessage(tenantSlug: string, chatId: string | null, message: string) {
  try {
    const ctx = await requireActionContext(tenantSlug, { write: true, personal: true });
    const text = message.trim();
    if (!text) return { error: "Escribe una pregunta" };
    const t = ctx.tenant;
    if (!t.aiEnabled) return { error: "La IA está desactivada en este espacio de trabajo." };
    const provider: AiProvider = isProvider(t.aiProvider) ? t.aiProvider : "gemini";
    const apiKey = keyFor(t, provider);
    if (!apiKey) return { error: "Falta configurar la clave de API del proveedor de IA en Ajustes → IA." };
    if (text.length > 8000) return { error: "La pregunta es demasiado larga (máx. 8.000 caracteres)." };
    // Protects the workspace's own AI key from runaway usage.
    const limited = await rateLimitAll([
      [RATE_LIMITS.aiChatUser, ctx.userId],
      [RATE_LIMITS.aiChatUserDaily, ctx.userId],
    ]);
    if (!limited.ok) return { error: rateLimitMessage(limited.retryAfterMs) };

    let chat = chatId ? await prisma.aiChat.findFirst({ where: { id: chatId, tenantId: t.id, userId: ctx.userId } }) : null;
    if (!chat) {
      chat = await prisma.aiChat.create({ data: { tenantId: t.id, userId: ctx.userId, title: text.slice(0, 80) } });
    }
    const history = await prisma.aiMessage.findMany({ where: { chatId: chat.id }, orderBy: { createdAt: "asc" }, take: 30 });

    const crm = await buildCrmContext(ctx, text);
    const messages: ChatTurn[] = [
      ...history.map((h) => ({ role: h.role === "assistant" ? ("assistant" as const) : ("user" as const), content: h.content })),
      { role: "user", content: `<crm>\n${crm}\n</crm>\n\n${text}` },
    ];

    let answer: string;
    try {
      answer = await complete(provider, { apiKey, model: t.aiModel || defaultModelFor(provider), system: SYSTEM_PROMPT, messages });
    } catch (err) {
      if (err instanceof AiProviderError) return { error: err.message, chatId: chat.id };
      throw err;
    }

    await prisma.aiMessage.createMany({
      data: [
        { chatId: chat.id, role: "user", content: text },
        { chatId: chat.id, role: "assistant", content: answer },
      ],
    });
    await prisma.aiChat.update({ where: { id: chat.id }, data: { updatedAt: new Date() } });
    return { success: true, chatId: chat.id, answer };
  } catch (err) {
    return actionError(err, "No se pudo obtener respuesta de la IA");
  }
}

export async function getChat(tenantSlug: string, chatId: string) {
  try {
    const ctx = await requireActionContext(tenantSlug);
    const chat = await prisma.aiChat.findFirst({
      where: { id: chatId, tenantId: ctx.tenant.id, userId: ctx.userId },
      include: { messages: { orderBy: { createdAt: "asc" } } },
    });
    if (!chat) return { error: "Conversación no encontrada" };
    return {
      success: true,
      chat: { id: chat.id, title: chat.title, messages: chat.messages.map((m) => ({ role: m.role as "user" | "assistant", content: m.content })) },
    };
  } catch (err) {
    return actionError(err);
  }
}

export async function deleteChat(tenantSlug: string, chatId: string) {
  try {
    const ctx = await requireActionContext(tenantSlug, { write: true, personal: true });
    await prisma.aiChat.deleteMany({ where: { id: chatId, tenantId: ctx.tenant.id, userId: ctx.userId } });
    revalidateTenant(tenantSlug);
    return { success: true };
  } catch (err) {
    return actionError(err);
  }
}

/* -------------------------------- Settings -------------------------------- */

export async function saveAiSettings(
  tenantSlug: string,
  input: { provider: string; model: string; enabled: boolean; apiKey?: string | null; clearKey?: boolean }
) {
  try {
    const ctx = await requireActionContext(tenantSlug, { adminOnly: true });
    if (!isProvider(input.provider)) return { error: "Proveedor no válido" };
    const keyField = input.provider === "anthropic" ? "anthropicApiKey" : input.provider === "openai" ? "openaiApiKey" : "geminiApiKey";
    const data: Record<string, unknown> = {
      aiProvider: input.provider,
      aiModel: input.model.trim() || null,
      aiEnabled: input.enabled,
    };
    if (input.clearKey) data[keyField] = null;
    else if (input.apiKey && input.apiKey.trim()) data[keyField] = input.apiKey.trim();
    await prisma.tenant.update({ where: { id: ctx.tenant.id }, data });
    revalidateTenant(tenantSlug);
    return { success: true };
  } catch (err) {
    return actionError(err, "No se pudieron guardar los ajustes de IA");
  }
}

/** Validates a key (the given one, or the stored one) by listing the provider's models. */
export async function testAiProvider(tenantSlug: string, provider: string, apiKey?: string | null) {
  try {
    const ctx = await requireActionContext(tenantSlug, { adminOnly: true });
    if (!isProvider(provider)) return { error: "Proveedor no válido" };
    const key = apiKey?.trim() || keyFor(ctx.tenant, provider);
    if (!key) return { error: "Introduce una clave de API" };
    const models =
      provider === "anthropic" ? await listClaudeModels(key) : provider === "openai" ? await listOpenAIModels(key) : await listGeminiModels(key);
    return { success: true, models };
  } catch (err) {
    if (err instanceof AiProviderError) return { error: err.message };
    return actionError(err, "No se pudo verificar la clave");
  }
}
