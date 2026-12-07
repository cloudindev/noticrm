import { describe, expect, it } from "vitest";
import { moveKey, parseColumnPrefs, resolveColumns } from "@/features/records/column-prefs";

const COLS = [{ key: "name" }, { key: "status" }, { key: "owner" }, { key: "city", hidden: true }];

describe("table column layout", () => {
  it("defaults to the declared order and hidden flags", () => {
    const r = resolveColumns(COLS, null);
    expect(r.order).toEqual(["name", "status", "owner", "city"]);
    expect([...r.hidden]).toEqual(["city"]);
  });

  it("applies a saved layout; the first column stays first; new columns go last with their default", () => {
    const r = resolveColumns([...COLS, { key: "added", hidden: true }, { key: "added2" }], { order: ["city", "gone", "status"], hidden: ["status"] });
    expect(r.order).toEqual(["name", "city", "status", "owner", "added", "added2"]);
    expect([...r.hidden].sort()).toEqual(["added", "status"]);
  });

  it("moves a key onto a target from either side", () => {
    const o = ["name", "a", "b", "c", "d"];
    expect(moveKey(o, "a", "c")).toEqual(["name", "b", "c", "a", "d"]);
    expect(moveKey(o, "d", "b")).toEqual(["name", "a", "d", "b", "c"]);
    expect(moveKey(o, "a", "zz")).toBe(o);
  });

  it("ignores corrupt stored values", () => {
    expect(parseColumnPrefs("{")).toBeNull();
    expect(parseColumnPrefs('{"order":1}')).toBeNull();
    expect(parseColumnPrefs('{"order":["a"],"hidden":[]}')).toEqual({ order: ["a"], hidden: [] });
  });
});
