import { describe, expect, it } from "vitest";
import { normalizeSlug, sanitizeSlugInput, slugify, slugProblem } from "./slug";

describe("workspace slug helpers", () => {
  it("slugifies company names (accents, spaces, punctuation)", () => {
    expect(slugify("Peñalara Diseño, S.L.")).toBe("penalara-diseno-s-l");
    expect(slugify("  --Acme   Corp--  ")).toBe("acme-corp");
    expect(slugify("Ñandú & Co")).toBe("nandu-co");
  });

  it("caps the length without leaving a trailing hyphen", () => {
    const s = slugify("abcdefghij abcdefghij abcdefghij abcdefghij");
    expect(s.length).toBeLessThanOrEqual(30);
    expect(s.endsWith("-")).toBe(false);
  });

  it("sanitises typed input but keeps a trailing hyphen while typing", () => {
    expect(sanitizeSlugInput("Acme_CRM.es")).toBe("acme-crm-es");
    expect(sanitizeSlugInput("acme-")).toBe("acme-");
    expect(sanitizeSlugInput("-acme--crm")).toBe("acme-crm");
    expect(sanitizeSlugInput("ác mé!")).toBe("ac-me");
  });

  it("reports problems", () => {
    expect(slugProblem("")).toBe("empty");
    expect(slugProblem("ab")).toBe("short");
    expect(slugProblem("acme-")).toBe("format");
    expect(slugProblem("a".repeat(31))).toBe("long");
    expect(slugProblem("login")).toBe("reserved");
    expect(slugProblem("onboarding")).toBe("reserved");
    expect(slugProblem("api")).toBe("reserved");
    expect(slugProblem("acme-corp")).toBeNull();
    expect(slugProblem(normalizeSlug("Acme Corp"))).toBeNull();
  });
});
