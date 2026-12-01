import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ headers: vi.fn() }));
vi.mock("next/headers", () => ({ headers: h.headers }));

import { getAppUrl, safeCallbackPath } from "./app-url";

const BASE = "https://app.noticrm.test";
/** Where a browser would actually land if redirected to `path` from BASE. */
const landsOn = (path: string) => new URL(path, BASE).origin;

describe("safeCallbackPath", () => {
  it.each(["/acme/home", "/acme/leads/l1?tab=notes#n1", "/", "/invite?token=abc", "/%2F%2Fevil.com", "/acme/companies?q=//x"])("allows same-origin path %j", (p) => {
    expect(safeCallbackPath(p)).toBe(p);
    expect(landsOn(p)).toBe(BASE);
  });

  it.each([
    ["//evil.com", "protocol-relative"],
    ["//evil.com/acme/home", "protocol-relative with path"],
    ["/\\evil.com", "backslash (browsers treat \\ as /)"],
    ["/\\/evil.com", "backslash + slash"],
    ["http://evil.com", "absolute http"],
    ["https://evil.com/acme", "absolute https"],
    ["javascript:alert(1)", "javascript: URL"],
    ["evil.com", "relative without leading slash"],
    ["%2F%2Fevil.com", "encoded slashes without leading slash"],
    [" /acme", "leading space"],
    ["", "empty"],
  ])("rejects %j (%s)", (p) => {
    expect(safeCallbackPath(p)).toBeNull();
  });

  it.each([undefined, null, 42, ["/acme"], { href: "/acme" }])("rejects non-strings (%j)", (v) => {
    expect(safeCallbackPath(v)).toBeNull();
  });

  it.each(["/login", "/login?callbackUrl=/x", "/register", "/signout"])("rejects auth pages to avoid loops (%j)", (p) => {
    expect(safeCallbackPath(p)).toBeNull();
  });

  // Known gap (see report): the WHATWG URL parser strips tabs/newlines, so "/<TAB>/evil.com"
  // becomes "//evil.com" in the browser. `?callbackUrl=/%09/evil.com` decodes to exactly this.
  const controlCharBypasses = ["/\t/evil.com", "/\n/evil.com", "/\r\n/evil.com"];

  it.each(controlCharBypasses)("%j really lands on another origin in a browser", (p) => {
    expect(landsOn(p)).toBe("https://evil.com");
  });

  it.each(controlCharBypasses)("rejects control-character bypass %j", (p) => {
    expect(safeCallbackPath(p)).toBeNull();
  });
});

describe("getAppUrl", () => {
  const withHeaders = (values: Record<string, string>) => {
    h.headers.mockResolvedValue(new Headers(values));
  };

  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://fallback.noticrm.test/");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    h.headers.mockReset();
  });

  it("prefers an http(s) Origin header, without trailing slash", async () => {
    withHeaders({ origin: "https://app.noticrm.test/", host: "other.test" });
    expect(await getAppUrl()).toBe("https://app.noticrm.test");
  });

  it("ignores non-http origins and falls back to forwarded host/proto", async () => {
    withHeaders({ origin: "null", "x-forwarded-host": "app.noticrm.test", "x-forwarded-proto": "https, http", host: "internal:3000" });
    expect(await getAppUrl()).toBe("https://app.noticrm.test");
  });

  it("uses http for localhost and https for other hosts without x-forwarded-proto", async () => {
    withHeaders({ host: "localhost:3000" });
    expect(await getAppUrl()).toBe("http://localhost:3000");
    withHeaders({ host: "127.0.0.1:3000" });
    expect(await getAppUrl()).toBe("http://127.0.0.1:3000");
    withHeaders({ host: "app.noticrm.test" });
    expect(await getAppUrl()).toBe("https://app.noticrm.test");
  });

  it("falls back to NEXT_PUBLIC_APP_URL outside a request", async () => {
    h.headers.mockRejectedValue(new Error("headers() called outside a request scope"));
    expect(await getAppUrl()).toBe("https://fallback.noticrm.test");
    withHeaders({});
    expect(await getAppUrl()).toBe("https://fallback.noticrm.test");
  });

  it("defaults to localhost when nothing is configured", async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "");
    withHeaders({});
    expect(await getAppUrl()).toBe("http://localhost:3000");
  });
});
