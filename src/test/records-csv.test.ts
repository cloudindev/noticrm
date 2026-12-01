import { describe, expect, it } from "vitest";
import { parseCsv, toCsv } from "@/features/records/components/csv";

const BOM = "﻿";

describe("parseCsv", () => {
  it("parses a simple comma-separated file", () => {
    expect(parseCsv("name,email\nAcme,hola@acme.com\nBeta,b@beta.io\n")).toEqual({
      headers: ["name", "email"],
      rows: [
        { name: "Acme", email: "hola@acme.com" },
        { name: "Beta", email: "b@beta.io" },
      ],
    });
  });

  it("detects ';' (Spanish Excel) when it dominates the header line", () => {
    const { headers, rows } = parseCsv("Nombre;Valor;Ciudad\nAcme;1.234,56;Madrid");
    expect(headers).toEqual(["Nombre", "Valor", "Ciudad"]);
    expect(rows).toEqual([{ Nombre: "Acme", Valor: "1.234,56", Ciudad: "Madrid" }]);
  });

  it("strips a UTF-8 BOM and handles CRLF line endings", () => {
    const { headers, rows } = parseCsv(`${BOM}name,city\r\nAcme,Madrid\r\nBeta,Sevilla\r\n`);
    expect(headers).toEqual(["name", "city"]);
    expect(rows).toEqual([
      { name: "Acme", city: "Madrid" },
      { name: "Beta", city: "Sevilla" },
    ]);
  });

  it("handles quoted fields with delimiters, escaped quotes and newlines", () => {
    const { rows } = parseCsv('name,notes\n"Acme, S.L.","Dijo ""hola""\nsegunda línea"\n');
    expect(rows).toEqual([{ name: "Acme, S.L.", notes: 'Dijo "hola"\nsegunda línea' }]);
  });

  it("skips blank lines, trims values and fills missing trailing columns", () => {
    const { rows } = parseCsv("name,email,phone\n\n  Acme  , a@acme.com \n,,\nBeta\n");
    expect(rows).toEqual([
      { name: "Acme", email: "a@acme.com", phone: "" },
      { name: "Beta", email: "", phone: "" },
    ]);
  });

  it("parses a last line without a trailing newline", () => {
    expect(parseCsv("a,b\n1,2").rows).toEqual([{ a: "1", b: "2" }]);
  });

  it("returns nothing for empty input", () => {
    expect(parseCsv("")).toEqual({ headers: [], rows: [] });
    expect(parseCsv(BOM)).toEqual({ headers: [], rows: [] });
  });

  it("round-trips toCsv output", () => {
    const rows = [["Acme, S.L.", 'Dijo "hola"', "línea 1\nlínea 2", 1234.5, null]];
    const parsed = parseCsv(toCsv(["a", "b", "c", "d", "e"], rows));
    expect(parsed.rows).toEqual([{ a: "Acme, S.L.", b: 'Dijo "hola"', c: "línea 1\nlínea 2", d: "1234.5", e: "" }]);
  });
});

describe("toCsv", () => {
  it("prefixes a BOM (Excel UTF-8) and uses CRLF", () => {
    expect(toCsv(["a", "b"], [[1, "x"]])).toBe(`${BOM}a,b\r\n1,x`);
  });

  it("quotes values containing delimiters, quotes or newlines", () => {
    expect(toCsv(["v"], [["a,b"], ["a;b"], ['say "hi"'], ["l1\nl2"], ["l1\rl2"]])).toBe(`${BOM}v\r\n"a,b"\r\n"a;b"\r\n"say ""hi"""\r\n"l1\nl2"\r\n"l1\rl2"`);
  });

  it("writes null/undefined as empty cells", () => {
    expect(toCsv(["a", "b", "c"], [[null, undefined, 0]])).toBe(`${BOM}a,b,c\r\n,,0`);
  });

  it("neutralises spreadsheet formula injection like the server export route", () => {
    expect(toCsv(["v"], [["=HYPERLINK(\"http://evil\",\"x\")"]])).not.toMatch(/\r\n"?=/);
    expect(toCsv(["v"], [["@SUM(A1)"], ["-1+1"], ["+34 600 000 000"], [-5]])).toBe("\uFEFFv\r\n'@SUM(A1)\r\n'-1+1\r\n+34 600 000 000\r\n-5");
  });
});
