import { describe, expect, it } from "vitest";
import {
  categoryTree,
  groupSelection,
  normalizeSelection,
  parseCategoryText,
  selectionCsv,
  selectionFilterValues,
  selectionLabel,
  toggleCategory,
  type CategoryDTO,
} from "./categories";

const cat = (id: string, name: string, parentId: string | null = null, position = 0): CategoryDTO => ({ id, name, parentId, position, color: "gray" });
const CATS: CategoryDTO[] = [
  cat("prov", "Proveedor", null, 1),
  cat("cli", "Cliente", null, 0),
  cat("marca", "Marca", null, 2),
  cat("arq", "Arquitectos", "cli", 1),
  cat("tie", "Tiendas", "cli", 0),
  cat("int", "Interioristas", "cli", 2),
  cat("fab", "Fabricantes", "prov", 0),
];
const tree = categoryTree(CATS);

describe("company categories", () => {
  it("builds the tree in configured order", () => {
    expect(tree.map((t) => t.name)).toEqual(["Cliente", "Proveedor", "Marca"]);
    expect(tree[0].children.map((c) => c.name)).toEqual(["Tiendas", "Arquitectos", "Interioristas"]);
  });

  it("a subtype brings its type; unknown ids are dropped", () => {
    expect(normalizeSelection(CATS, ["arq", "nope"]).sort()).toEqual(["arq", "cli"]);
  });

  it("toggling a type off drops its subtypes; a subtype on adds its type", () => {
    expect(toggleCategory(CATS, [], "tie").sort()).toEqual(["cli", "tie"]);
    expect(toggleCategory(CATS, ["cli", "tie", "arq", "prov"], "cli")).toEqual(["prov"]);
    expect(toggleCategory(CATS, ["cli", "tie"], "tie")).toEqual(["cli"]);
  });

  it("labels, filter values and CSV", () => {
    const ids = ["prov", "cli", "arq", "tie"];
    expect(groupSelection(tree, ids).map((g) => g.type.name)).toEqual(["Cliente", "Proveedor"]);
    expect(selectionLabel(tree, ids)).toBe("Cliente › Tiendas, Arquitectos · Proveedor");
    expect(selectionFilterValues(tree, ids)).toEqual(["Cliente", "Cliente › Tiendas", "Cliente › Arquitectos", "Proveedor"]);
    expect(selectionCsv(tree, ids)).toBe("Cliente / Tiendas; Cliente / Arquitectos; Proveedor");
  });

  it("parses CSV cells (round trip, accents/case, bare subtype names, unknowns)", () => {
    const csv = selectionCsv(tree, ["cli", "arq", "prov"]);
    expect(parseCategoryText(CATS, csv).ids.sort()).toEqual(["arq", "cli", "prov"]);
    expect(parseCategoryText(CATS, "cliente › TIENDAS, marca").ids.sort()).toEqual(["cli", "marca", "tie"]);
    expect(parseCategoryText(CATS, "Fabricantes").ids.sort()).toEqual(["fab", "prov"]);
    expect(parseCategoryText(CATS, "Cliente / Hoteles; Distribuidor")).toEqual({ ids: [], unknown: ["Cliente / Hoteles", "Distribuidor"] });
  });
});
