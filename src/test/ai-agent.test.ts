import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  claudeCreate: vi.fn(),
  createTask: vi.fn(),
  updateRecordField: vi.fn(),
  deleteRecord: vi.fn(),
  deleteTask: vi.fn(),
  createDocument: vi.fn(),
  issueInvoice: vi.fn(),
  sendOrLogEmail: vi.fn(),
  sendDocumentEmail: vi.fn(async () => ({ success: true })),
  prisma: {
    invoice: { findFirst: vi.fn() },
    task: { findFirst: vi.fn(), updateMany: vi.fn(async () => ({ count: 1 })) },
    lead: { findFirst: vi.fn() },
    company: { findFirst: vi.fn() },
    emailActivity: { findFirst: vi.fn() },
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
vi.mock("@/features/invoicing/actions", () => ({
  createDocument: m.createDocument,
  issueInvoice: m.issueInvoice,
  updateDocument: vi.fn(),
  deleteDocument: vi.fn(),
  registerPayment: vi.fn(),
  sendDocumentEmail: m.sendDocumentEmail,
  setQuoteStatus: vi.fn(),
  convertQuoteToInvoice: vi.fn(),
}));
vi.mock("@/features/invoicing/server", async () => ({
  ...(await vi.importActual<typeof import("@/features/invoicing/server")>("@/features/invoicing/server")),
  getBillingSettings: vi.fn(async () => ({ defaultVatRate: 21, defaultIrpfRate: 0, paymentMethod: "Transferencia" })),
}));
vi.mock("@/features/emails/actions", () => ({ sendOrLogEmail: m.sendOrLogEmail, deleteEmail: vi.fn() }));

import { runClaudeAgent } from "@/features/ai/providers/anthropic";
import { runOpenAIAgent } from "@/features/ai/providers/openai";
import { runGeminiAgent } from "@/features/ai/providers/gemini";
import { AI_TOOLS, createToolbox, runDeletions, runPendingActions, toolsFor } from "@/features/ai/tools";
import { parseEmailDraft } from "@/features/ai/email-draft";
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
  const ctx = { userId: "u1", tenant: { id: "t1", modules: [] }, membership: { role: "ADMIN", visibilityScope: "GLOBAL" } } as unknown as TenantContext;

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
    expect(box.pending).toEqual([{ kind: "delete", type: "TASK", id: "tk1", label: "tarea «Reunión con Zanotta»" }]);

    m.deleteTask.mockResolvedValue({ success: true });
    expect(await runDeletions("acme", box.pending)).toEqual([{ label: "tarea «Reunión con Zanotta»", ok: true }]);
    expect(m.deleteTask).toHaveBeenCalledWith("acme", "tk1");
  });

  it("unknown tools and bad input come back as errors", async () => {
    const box = createToolbox("acme", ctx);
    expect(JSON.parse(await box.execute("drop_database", {}))).toMatchObject({ ok: false });
    expect(JSON.parse(await box.execute("get_record", { type: "INVOICE", id: "x" }))).toMatchObject({ ok: false });
  });

  const billingCtx = { ...ctx, tenant: { id: "t1", modules: ["billing"] } } as unknown as TenantContext;

  it("offers billing tools only with the Facturación module", () => {
    expect(toolsFor({ modules: [] }).map((t) => t.name)).not.toContain("create_document");
    expect(toolsFor({ modules: [] }).map((t) => t.name)).toContain("send_email");
    expect(toolsFor({ modules: ["billing"] }).map((t) => t.name)).toEqual(expect.arrayContaining(["create_document", "list_documents", "issue_invoice"]));
  });

  it("creates a quote with the client's fiscal data and default VAT", async () => {
    m.prisma.company.findFirst.mockResolvedValue({ id: "c1", name: "Mercadona", legalName: "Mercadona S.A.", taxId: "A46103834", email: "a@m.es", addressCountry: "España", entityType: "COMPANY" });
    m.createDocument.mockResolvedValue({ success: true, id: "q1" });
    m.prisma.invoice.findFirst.mockResolvedValue({ kind: "QUOTE", fullNumber: "P2026-0007", clientName: "Mercadona S.A.", total: 1210 });
    const box = createToolbox("acme", billingCtx);
    const out = JSON.parse(await box.execute("create_document", { kind: "QUOTE", company_id: "c1", lines: [{ description: "Licencias", quantity: 2, unit_price: 500 }] }));
    expect(out).toMatchObject({ ok: true, id: "q1", number: "P2026-0007" });
    const [, kind, input] = m.createDocument.mock.calls[0];
    expect(kind).toBe("QUOTE");
    expect(input.companyId).toBe("c1");
    expect(input.client).toMatchObject({ name: "Mercadona S.A.", taxId: "A46103834" });
    expect(input.lines).toEqual([{ description: "Licencias", quantity: 2, unitPrice: 500, discountPct: 0, vatRate: 21 }]);
    expect(box.changes[0].href).toBe("/acme/billing/q1");
  });

  it("issuing an invoice and sending emails wait for the user's confirmation", async () => {
    m.prisma.invoice.findFirst.mockResolvedValue({ id: "i1", kind: "INVOICE", status: "DRAFT", fullNumber: null, clientName: "Mercadona S.A.", total: 100 });
    const box = createToolbox("acme", billingCtx);
    await box.execute("issue_invoice", { id: "i1" });
    await box.execute("send_email", { to: "chiara@zanotta.it", subject: "Reunión", body: "Hola Chiara…" });
    expect(m.issueInvoice).not.toHaveBeenCalled();
    expect(m.sendOrLogEmail).not.toHaveBeenCalled();
    expect(box.pending.map((p) => p.kind)).toEqual(["issue_invoice", "send_email"]);

    m.issueInvoice.mockResolvedValue({ success: true });
    m.sendOrLogEmail.mockResolvedValue({ error: "El envío de emails no está configurado" });
    const results = await runPendingActions("acme", box.pending);
    expect(m.issueInvoice).toHaveBeenCalledWith("acme", "i1");
    expect(m.sendOrLogEmail).toHaveBeenCalledWith("acme", expect.objectContaining({ to: "chiara@zanotta.it", mode: "send" }));
    expect(results.map((r) => r.ok)).toEqual([true, false]);
  });
});

describe("documents by email", () => {
  const billingCtx = { userId: "u1", tenant: { id: "t1", modules: ["billing"] }, membership: { role: "ADMIN", visibilityScope: "GLOBAL" } } as unknown as TenantContext;
  it("attaches the PDF only when asked", async () => {
    m.prisma.invoice.findFirst.mockResolvedValue({ id: "q1", kind: "QUOTE", status: "DRAFT", fullNumber: "P2026-0008", clientName: "Zanotta" });
    const box = createToolbox("acme", billingCtx);
    await box.execute("send_document_email", { id: "q1", to: "a@z.it", subject: "Presupuesto", body: "Hola" });
    await box.execute("send_document_email", { id: "q1", to: "a@z.it", subject: "Presupuesto", body: "Hola", attach_pdf: true });
    expect(box.pending.map((p) => p.label)).toEqual([
      "Enviar presupuesto P2026-0008 · Zanotta a a@z.it (sin adjunto)",
      "Enviar presupuesto P2026-0008 · Zanotta a a@z.it (con el PDF adjunto)",
    ]);
    await runPendingActions("acme", box.pending);
    expect(m.sendDocumentEmail.mock.calls.map((c) => (c as unknown as [string, string, { attachPdf: boolean }])[2].attachPdf)).toEqual([false, true]);
  });
});

describe("AI email drafts", () => {
  it("reads JSON (with or without code fences) and falls back to plain text", () => {
    expect(parseEmailDraft('{"subject":"Re: Tarifa","body":"Hola Ana"}', "x")).toEqual({ subject: "Re: Tarifa", body: "Hola Ana" });
    expect(parseEmailDraft('```json\n{"body":"Hola"}\n```', "Re: Hola")).toEqual({ subject: "Re: Hola", body: "Hola" });
    expect(parseEmailDraft("Hola Ana,\ngracias.", "Re: X")).toEqual({ subject: "Re: X", body: "Hola Ana,\ngracias." });
  });
});
