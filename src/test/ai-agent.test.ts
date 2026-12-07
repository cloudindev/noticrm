import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  claudeCreate: vi.fn(),
  createTask: vi.fn(),
  updateRecordField: vi.fn(),
  deleteRecord: vi.fn(),
  deleteTask: vi.fn(),
  prisma: {
    task: { findFirst: vi.fn(), updateMany: vi.fn(async () => ({ count: 1 })) },
    lead: { findFirst: vi.fn() },
    company: { findFirst: vi.fn() },
    person: { findFirst: vi.fn() },
    note: { findFirst: vi.fn() },
  },
}));

vi.mock("@anthropic-ai/sdk", () => ({
  default: class {
    beta = { messages: { create: m.claudeCreate } };
  },
}));
vi.mock("@/lib/prisma", () => ({ prisma: m.prisma }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth", () => ({ auth: vi.fn() }));
vi.mock("@/features/tasks/actions", () => ({ createTask: m.createTask, deleteTask: m.deleteTask, updateTask: vi.fn(), updateTaskStatus: vi.fn() }));
vi.mock("@/features/records/actions", () => ({ updateRecordField: m.updateRecordField, deleteRecord: m.deleteRecord, deleteNote: vi.fn(), createNote: vi.fn() }));
vi.mock("@/features/companies/actions", () => ({ createCompany: vi.fn() }));
vi.mock("@/features/people/actions", () => ({ createPerson: vi.fn() }));
vi.mock("@/features/leads/actions", () => ({ createLead: vi.fn() }));

import { runClaudeAgent } from "@/features/ai/providers/anthropic";
import { runOpenAIAgent } from "@/features/ai/providers/openai";
import { runGeminiAgent } from "@/features/ai/providers/gemini";
import { AI_TOOLS, createToolbox, runDeletions } from "@/features/ai/tools";
import type { TenantContext } from "@/lib/tenant";

const base = { apiKey: "k", model: "m", system: "sys", messages: [{ role: "user" as const, content: "crea una tarea" }], tools: AI_TOOLS };
const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });

beforeEach(() => vi.clearAllMocks());
afterEach(() => vi.unstubAllGlobals());

describe("assistant tool loops", () => {
  it("OpenAI: runs the requested tools and sends their results back", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        json({ choices: [{ message: { role: "assistant", content: null, tool_calls: [{ id: "call1", type: "function", function: { name: "create_task", arguments: '{"title":"Llamar"}' } }] } }] })
      )
      .mockResolvedValueOnce(json({ choices: [{ message: { role: "assistant", content: "Tarea creada." } }] }));
    vi.stubGlobal("fetch", fetchMock);
    const execute = vi.fn(async () => '{"ok":true}');
    expect(await runOpenAIAgent({ ...base, execute })).toBe("Tarea creada.");
    expect(execute).toHaveBeenCalledWith("create_task", { title: "Llamar" });
    const second = JSON.parse(fetchMock.mock.calls[1][1].body);
    expect(second.messages.at(-1)).toEqual({ role: "tool", tool_call_id: "call1", content: '{"ok":true}' });
    expect(second.tools.map((t: { function: { name: string } }) => t.function.name)).toContain("delete_records");
  });

  it("Gemini: answers function calls with function responses, keeping the model turn", async () => {
    const modelTurn = { role: "model", parts: [{ functionCall: { name: "search_crm", args: { query: "Zanotta" } }, thoughtSignature: "sig" }] };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(json({ candidates: [{ content: modelTurn }] }))
      .mockResolvedValueOnce(json({ candidates: [{ content: { role: "model", parts: [{ text: "Encontrada." }] } }] }));
    vi.stubGlobal("fetch", fetchMock);
    const execute = vi.fn(async () => '{"companies":[]}');
    expect(await runGeminiAgent({ ...base, execute })).toBe("Encontrada.");
    const second = JSON.parse(fetchMock.mock.calls[1][1].body);
    expect(second.contents.at(-2)).toEqual(modelTurn);
    expect(second.contents.at(-1)).toEqual({ role: "user", parts: [{ functionResponse: { name: "search_crm", response: { result: { companies: [] } } } }] });
    expect(second.tools[0].functionDeclarations[0]).toHaveProperty("parametersJsonSchema");
  });

  it("Claude: passes the assistant content back unchanged with the tool results", async () => {
    const toolTurn = [{ type: "tool_use", id: "tu1", name: "create_task", input: { title: "Llamar" } }];
    m.claudeCreate
      .mockResolvedValueOnce({ stop_reason: "tool_use", content: toolTurn })
      .mockResolvedValueOnce({ stop_reason: "end_turn", content: [{ type: "text", text: "Hecho." }] });
    const execute = vi.fn(async () => '{"ok":true}');
    expect(await runClaudeAgent({ ...base, execute })).toBe("Hecho.");
    const second = m.claudeCreate.mock.calls[1][0];
    expect(second.messages.at(-2)).toEqual({ role: "assistant", content: toolTurn });
    expect(second.messages.at(-1)).toEqual({ role: "user", content: [{ type: "tool_result", tool_use_id: "tu1", content: '{"ok":true}' }] });
  });
});

describe("assistant toolbox", () => {
  const ctx = { userId: "u1", tenant: { id: "t1" }, membership: { role: "ADMIN", visibilityScope: "GLOBAL" } } as unknown as TenantContext;

  it("creates tasks day-only (12:00 UTC like the UI) and reports the real change", async () => {
    m.createTask.mockResolvedValue({ success: true, task: { id: "tk1", dueDate: "2026-12-09T12:00:00.000Z", recordName: "Zanotta" } });
    const box = createToolbox("acme", ctx);
    const out = JSON.parse(await box.execute("create_task", { title: "Reunión con Zanotta", due_date: "2026-12-09", description: "Presencial", related_type: "COMPANY", related_id: "c1" }));
    expect(out).toMatchObject({ ok: true, id: "tk1" });
    expect(m.createTask).toHaveBeenCalledWith("acme", "Reunión con Zanotta", "2026-12-09T12:00:00.000Z", null, "c1", "COMPANY");
    expect(m.prisma.task.updateMany).toHaveBeenCalledWith({ where: { id: "tk1", tenantId: "t1" }, data: { description: "Presencial" } });
    expect(box.changes).toEqual([{ label: "Tarea creada: Reunión con Zanotta (2026-12-09)", href: "/acme/tasks" }]);
  });

  it("a failed write is reported as an error and not as a change", async () => {
    m.createTask.mockResolvedValue({ error: "No tienes permiso para esta acción" });
    const box = createToolbox("acme", ctx);
    expect(JSON.parse(await box.execute("create_task", { title: "X" }))).toEqual({ ok: false, error: "No tienes permiso para esta acción" });
    expect(box.changes).toEqual([]);
  });

  it("updates each field through updateRecordField", async () => {
    m.updateRecordField.mockResolvedValueOnce({ success: true, value: "WON" }).mockResolvedValueOnce({ error: "Valor no válido" });
    m.prisma.lead.findFirst.mockResolvedValue({ name: "Licencias CRM" });
    const box = createToolbox("acme", ctx);
    const out = JSON.parse(await box.execute("update_record", { type: "LEAD", id: "l1", fields: { status: "WON", value: "abc" } }));
    expect(out).toEqual({ status: { ok: true, value: "WON" }, value: { error: "Valor no válido" } });
    expect(m.updateRecordField).toHaveBeenCalledWith("acme", "LEAD", "l1", "status", "WON");
    expect(box.changes).toEqual([{ label: "Licencias CRM: actualizado fase", href: "/acme/leads/l1" }]);
  });

  it("never deletes from a tool call: it only proposes, then runDeletions executes on confirmation", async () => {
    m.prisma.task.findFirst.mockResolvedValue({ title: "Reunión con Zanotta" });
    const box = createToolbox("acme", ctx);
    const out = JSON.parse(await box.execute("delete_records", { items: [{ type: "TASK", id: "tk1" }, { type: "TASK", id: "tk1" }] }));
    expect(out).toEqual({ awaiting_user_confirmation: ["tarea «Reunión con Zanotta»"], not_found: [] });
    expect(m.deleteTask).not.toHaveBeenCalled();
    expect(box.pending).toEqual([{ type: "TASK", id: "tk1", label: "tarea «Reunión con Zanotta»" }]);

    m.deleteTask.mockResolvedValue({ success: true });
    expect(await runDeletions("acme", box.pending)).toEqual([{ label: "tarea «Reunión con Zanotta»", ok: true }]);
    expect(m.deleteTask).toHaveBeenCalledWith("acme", "tk1");
  });

  it("unknown tools and bad input come back as errors", async () => {
    const box = createToolbox("acme", ctx);
    expect(JSON.parse(await box.execute("drop_database", {}))).toMatchObject({ ok: false });
    expect(JSON.parse(await box.execute("get_record", { type: "INVOICE", id: "x" }))).toMatchObject({ ok: false });
  });
});
