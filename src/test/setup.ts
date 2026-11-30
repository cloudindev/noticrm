import { afterEach, vi } from "vitest";

// Tests never reach the network (and never DocuFirma): any un-mocked fetch fails loudly.
const blockedFetch = vi.fn(async (input: unknown) => {
  throw new Error(`Network access is disabled in tests (fetch ${String(input)})`);
});

vi.stubGlobal("fetch", blockedFetch);

afterEach(() => {
  vi.stubGlobal("fetch", blockedFetch);
});
