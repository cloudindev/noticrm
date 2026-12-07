import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  execute: vi.fn(),
  pending: [] as unknown[],
  changes: [] as unknown[],
  runPendingActions: vi.fn(),
  requireActionContext: vi.fn(async () => ({ userId: "u1" })),
}));
vi.mock("@/features/ai/tools", async () => {
  const defs = await vi.importActual<typeof import("@/features/ai/tool-defs")>("@/features/ai/tool-defs");
  return {
    toolsFor: (t: { modules: string[] }) => [...defs.AI_TOOLS, ...defs.BILLING_TOOLS.filter((x) => t.modules.includes("billing") || x.name.includes("email"))],
    createToolbox: () => ({ execute: m.execute, pending: m.pending, changes: m.changes }),
    runPendingActions: m.runPendingActions,
  };
});
vi.mock("@/lib/tenant", () => ({ requireActionContext: m.requireActionContext }));
vi.mock("@/lib/rate-limit", () => ({ RATE_LIMITS: { mcpUser: {}, mcpUserDaily: {} }, rateLimitAll: vi.fn(async () => ({ ok: true })), rateLimitMessage: () => "" }));

import { handleRpc, toCard } from "@/features/chatgpt/mcp";
import { WIDGET_URI } from "@/features/chatgpt/widget";
import type { Tenant } from "@prisma/client";

const auth = { user: { id: "u1", name: "Luis", email: "l@x.es" }, tenant: { id: "t1", slug: "acme", name: "Acme", modules: ["chatgpt"] } as unknown as Tenant };
const rpc = (method: string, params?: Record<string, unknown>, id: number | null = 1) => handleRpc({ jsonrpc: "2.0", id, method, params }, auth, "https://www.noticrm.com");

beforeEach(() => {
  vi.clearAllMocks();
  m.pending.length = 0;
  m.changes.length = 0;
});

describe("MCP server", () => {
  it("initializes with the requested protocol version and capabilities", async () => {
    const res = (await rpc("initialize", { protocolVersion: "2025-03-26" })) as { result: Record<string, unknown> };
    expect(res.result).toMatchObject({ protocolVersion: "2025-03-26", serverInfo: { name: "noticrm" }, capabilities: { tools: {}, resources: {}, prompts: {} } });
    expect(await rpc("notifications/initialized", {}, null)).toBeNull();
  });

  it("lists tools with annotations and the card template; billing tools only with Facturación", async () => {
    const { result } = (await rpc("tools/list")) as { result: { tools: { name: string; annotations: Record<string, boolean>; _meta?: Record<string, string> }[] } };
    const byName = Object.fromEntries(result.tools.map((t) => [t.name, t]));
    expect(byName.search_crm.annotations.readOnlyHint).toBe(true);
    expect(byName.search_crm._meta?.["openai/outputTemplate"]).toBe(WIDGET_URI);
    expect(byName.delete_records.annotations.destructiveHint).toBe(true);
    expect(byName.send_email.annotations.openWorldHint).toBe(true);
    expect(byName.create_document).toBeUndefined();
  });

  it("runs a tool as the token's user and returns a card", async () => {
    m.execute.mockResolvedValue(JSON.stringify({ companies: [{ id: "c1", name: "Mercadona", city: "Valencia" }], people: [], opportunities: [], tasks: [] }));
    const res = (await rpc("tools/call", { name: "search_crm", arguments: { query: "Mercadona" } })) as { result: { structuredContent: { kind: string; items: { url: string }[] } } };
    expect(m.requireActionContext).toHaveBeenCalledWith("acme");
    expect(res.result.structuredContent.kind).toBe("list");
    expect(res.result.structuredContent.items[0].url).toBe("https://www.noticrm.com/acme/companies/c1");
  });

  it("runs confirmed destructive actions directly (ChatGPT asked the user)", async () => {
    m.execute.mockImplementation(async () => {
      m.pending.push({ kind: "delete", type: "TASK", id: "t1", label: "tarea «X»" });
      return JSON.stringify({ awaiting_user_confirmation: ["tarea «X»"] });
    });
    m.runPendingActions.mockResolvedValue([{ label: "tarea «X»", ok: true }]);
    const res = (await rpc("tools/call", { name: "delete_records", arguments: { items: [{ type: "TASK", id: "t1" }] } })) as { result: { content: { text: string }[]; isError?: boolean } };
    expect(m.runPendingActions).toHaveBeenCalled();
    expect(JSON.parse(res.result.content[0].text)).toEqual({ results: [{ action: "tarea «X»", ok: true }] });
    expect(res.result.isError).toBeUndefined();
  });

  it("serves the widget and the prompts; unknown methods error", async () => {
    const read = (await rpc("resources/read", { uri: WIDGET_URI })) as { result: { contents: { mimeType: string }[] } };
    expect(read.result.contents[0].mimeType).toBe("text/html+skybridge");
    const prompts = (await rpc("prompts/list")) as { result: { prompts: { name: string }[] } };
    expect(prompts.result.prompts.map((p) => p.name)).toContain("daily_brief");
    const got = (await rpc("prompts/get", { name: "deal_brief", arguments: { oportunidad: "Licencias CRM" } })) as { result: { messages: { content: { text: string } }[] } };
    expect(got.result.messages[0].content.text).toContain("Licencias CRM");
    expect(await rpc("foo/bar")).toMatchObject({ error: { code: -32601 } });
  });

  it("record cards show labelled fields and a link", () => {
    const card = toCard("get_record", { type: "LEAD" }, { id: "l1", name: "Licencias CRM", status: "NEGOTIATION", value: 48000, probability: 75, owner: "Admin", company: { id: "c1", name: "Mercadona" } }, "https://x/acme");
    expect(card).toMatchObject({ kind: "record", title: "Licencias CRM", url: "https://x/acme/leads/l1" });
    const fields = (card as { fields: { label: string; value: string; url?: string }[] }).fields;
    expect(fields).toEqual(expect.arrayContaining([{ label: "Fase", value: "Negociación", url: undefined }, { label: "Empresa", value: "Mercadona", url: "https://x/acme/companies/c1" }]));
  });
});
