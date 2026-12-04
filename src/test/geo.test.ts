import { describe, expect, it } from "vitest";
import { SPAIN_PROVINCES, provinceFromZip } from "@/lib/geo";

describe("provinceFromZip", () => {
  it("maps Spanish postal codes to their province", () => {
    expect(provinceFromZip("España", "33001")).toBe("Asturias");
    expect(provinceFromZip(null, "28013")).toBe("Madrid");
    expect(provinceFromZip("España", "07001")).toBe("Illes Balears");
    expect(provinceFromZip("España", "52001")).toBe("Melilla");
  });
  it("ignores other countries and malformed codes", () => {
    expect(provinceFromZip("Italia", "33001")).toBeNull();
    expect(provinceFromZip("España", "3300")).toBeNull();
    expect(provinceFromZip("España", "99001")).toBeNull();
  });
  it("only returns names from the province list", () => {
    for (let n = 1; n <= 52; n++) expect(SPAIN_PROVINCES).toContain(provinceFromZip("España", `${String(n).padStart(2, "0")}000`));
  });
});
