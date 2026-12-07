"use server";

import { prisma } from "@/lib/prisma";
import { actionError, requireActionContext } from "@/lib/tenant";
import { revalidateTenant } from "@/lib/crm";
import { RATE_LIMITS, rateLimitAll, rateLimitMessage } from "@/lib/rate-limit";
import { buildCrmContext, SYSTEM_PROMPT } from "./context";
import { AiProviderError, defaultModelFor, isProvider, type AgentRequest, type AiProvider, type ChatTurn } from "./providers/types";
import { listClaudeModels, runClaudeAgent } from "./providers/anthropic";
import { listOpenAIModels, runOpenAIAgent } from "./providers/openai";
import { listGeminiModels, runGeminiAgent } from "./providers/gemini";
import { AI_TOOLS, createToolbox, runDeletions, type AiChange, type PendingDeletion } from "./tools";
import { Prisma } from "@prisma/client";

function keyFor(tenant: { geminiApiKey: string | null; openaiApiKey: string | null; anthropicApiKey: string | null }, p: AiProvider) {
  return p === "anthropic" ? tenant.anthropicApiKey : p === "openai" ? tenant.openaiApiKey : tenant.geminiApiKey;
}

function runAgent(provider: AiProvider, req: AgentRequest) {
  if (provider === "anthropic") return runClaudeAgent(req);
  if (provider === "openai") return runOpenAIAgent(req);
  return runGeminiAgent(req);
}

export type AiMessageMeta = {
  changes?: AiChange[];
  pending?: PendingDeletion[];
  /** Set once the user confirmed or cancelled the pending deletions. */
  resolved?: { label: string; ok: boolean; error?: string }[] | "cancelled";
};

const metaOf = (raw: unknown): AiMessageMeta => (raw && typeof raw === "object" ? (raw as AiMessageMeta) : {});

/** What the model sees of a past assistant turn: its text plus what really happened in the CRM. */
function historyText(content: string, meta: AiMessageMeta) {
  const lines: string[] = [];
  if (meta.changes?.length) lines.push(`[Cambios realizados en el CRM: ${meta.changes.map((c) => `${c.label}${c.href ? ` (${c.href})` : ""}`).join("; ")}]`);
  if (meta.pending?.length) {
    const what = meta.pending.map((p) => `${p.label} (${p.type} ${p.id})`).join("; ");
    if (!meta.resolved) lines.push(`[Eliminación propuesta, pendiente de que el usuario pulse Confirmar: ${what}]`);
    else if (meta.resolved === "cancelled") lines.push(`[El usuario canceló la eliminación de: ${what}]`);
    else lines.push(`[Eliminación confirmada por el usuario: ${meta.resolved.map((r) => `${r.label} ${r.ok ? "eliminado" : `no eliminado (${r.error})`}`).join("; ")}]`);
  }
  return lines.length ? `${content}\n\n${lines.join("\n")}` : content;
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
      ...history.map((h) =>
        h.role === "assistant" ? { role: "assistant" as const, content: historyText(h.content, metaOf(h.meta)) } : { role: "user" as const, content: h.content }
      ),
      { role: "user", content: `<crm>\n${crm}\n</crm>\n\n${text}` },
    ];

    const toolbox = createToolbox(tenantSlug, ctx);
    let answer: string;
    try {
      answer = await runAgent(provider, {
        apiKey,
        model: t.aiModel || defaultModelFor(provider),
        system: SYSTEM_PROMPT,
        messages,
        tools: AI_TOOLS,
        execute: toolbox.execute,
      });
    } catch (err) {
      if (err instanceof AiProviderError) {
        // Tools may already have changed data before the provider failed: keep that visible.
        if (toolbox.changes.length || toolbox.pending.length) answer = `⚠️ ${err.message}`;
        else return { error: err.message, chatId: chat.id };
      } else throw err;
    }

    const meta: AiMessageMeta = {
      ...(toolbox.changes.length ? { changes: toolbox.changes } : {}),
      ...(toolbox.pending.length ? { pending: toolbox.pending } : {}),
    };
    await prisma.aiMessage.create({ data: { chatId: chat.id, role: "user", content: text } });
    const saved = await prisma.aiMessage.create({
      data: { chatId: chat.id, role: "assistant", content: answer, meta: Object.keys(meta).length ? (meta as Prisma.InputJsonValue) : undefined },
      select: { id: true },
    });
    await prisma.aiChat.update({ where: { id: chat.id }, data: { updatedAt: new Date() } });
    if (toolbox.changes.length) revalidateTenant(tenantSlug);
    return { success: true, chatId: chat.id, answer, messageId: saved.id, meta };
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
      chat: {
        id: chat.id,
        title: chat.title,
        messages: chat.messages.map((m) => ({ id: m.id, role: m.role as "user" | "assistant", content: m.content, meta: metaOf(m.meta) })),
      },
    };
  } catch (err) {
    return actionError(err);
  }
}

/**
 * The user's single confirmation of deletions the assistant proposed. The items come from the
 * stored message (never from the client), and each deletion runs through the regular server
 * action, with its own permission check.
 */
export async function confirmAiActions(tenantSlug: string, messageId: string, confirm: boolean) {
  try {
    const ctx = await requireActionContext(tenantSlug, { write: true, personal: true });
    const msg = await prisma.aiMessage.findFirst({
      where: { id: messageId, role: "assistant", chat: { tenantId: ctx.tenant.id, userId: ctx.userId } },
      select: { id: true, meta: true },
    });
    if (!msg) return { error: "Mensaje no encontrado" };
    const meta = metaOf(msg.meta);
    if (!meta.pending?.length) return { error: "No hay nada pendiente de confirmar" };
    if (meta.resolved) return { error: "Esta acción ya se resolvió" };
    // Claim the message first so a double click can't run the deletions twice.
    const claimed = await prisma.aiMessage.updateMany({
      where: { id: msg.id, meta: { equals: msg.meta as Prisma.InputJsonValue } },
      data: { meta: { ...meta, resolved: "cancelled" } as Prisma.InputJsonValue },
    });
    if (!claimed.count) return { error: "Esta acción ya se resolvió" };
    if (!confirm) return { success: true, meta: { ...meta, resolved: "cancelled" as const } };
    const resolved = await runDeletions(tenantSlug, meta.pending);
    const next: AiMessageMeta = { ...meta, resolved };
    await prisma.aiMessage.update({ where: { id: msg.id }, data: { meta: next as Prisma.InputJsonValue } });
    revalidateTenant(tenantSlug);
    return { success: true, meta: next };
  } catch (err) {
    return actionError(err, "No se pudo completar la acción");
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
