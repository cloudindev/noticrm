import { describe, expect, it } from "vitest";
import { contactName, leadNotes, normalizeKey, parseWebFormSubmission, siteFromUserAgent } from "./parse";

describe("parseWebFormSubmission", () => {
  it("maps the default Contact Form 7 fields", () => {
    const s = parseWebFormSubmission({
      "your-name": "Ana García López",
      "your-email": "  Ana@Example.COM ",
      "your-subject": "Presupuesto reforma",
      "your-message": "Hola, quiero un presupuesto.",
    });
    expect(s).toMatchObject({
      name: "Ana García López",
      email: "ana@example.com",
      subject: "Presupuesto reforma",
      message: "Hola, quiero un presupuesto.",
      spam: false,
      extra: [],
    });
  });

  it("matches Spanish names, accents, underscores and case", () => {
    const s = parseWebFormSubmission({ Nombre: "Luis", Apellidos: "Pérez", "Correo_Electrónico": "l@x.es", "Teléfono": "600 000 000", Empresa: "Acme SL", "tu-mensaje": "Hola" });
    expect(s).toMatchObject({ name: "Luis", lastName: "Pérez", email: "l@x.es", phone: "600 000 000", company: "Acme SL", message: "Hola" });
  });

  it("keeps unknown fields as extra, joins checkbox arrays and drops files/consent/captcha", () => {
    const s = parseWebFormSubmission({
      "your-email": "a@b.co",
      servicios: ["Web", "SEO"],
      presupuesto: 3000,
      "acceptance-rgpd": "1",
      "g-recaptcha-response": "token",
      _wpcf7: "12",
      "file-cv": { name: "cv.pdf", content: "base64…" },
    });
    expect(s.extra).toEqual([
      ["servicios", "Web, SEO"],
      ["presupuesto", "3000"],
    ]);
  });

  it("tolerates a glued suffix in the field name (stray markup, numbers)", () => {
    const s = parseWebFormSubmission({ "your-email": "a@b.co", "your-companydiv": "Empresa web", telefono2: "600", "your-name-extra": "x" });
    expect(s.company).toBe("Empresa web");
    expect(s.phone).toBe("600");
    expect(s.extra).toEqual([["your-name-extra", "x"]]);
  });

  it("flags a filled honeypot as spam, ignores an empty one", () => {
    expect(parseWebFormSubmission({ "your-email": "a@b.co", honeypot: "x" }).spam).toBe(true);
    expect(parseWebFormSubmission({ "your-email": "a@b.co", "website-hp": "" }).spam).toBe(false);
  });

  it("moves an invalid email to extra and normalises the website", () => {
    const s = parseWebFormSubmission({ email: "not-an-email", web: "acme.es" });
    expect(s.email).toBeNull();
    expect(s.website).toBe("https://acme.es");
    expect(s.extra).toContainEqual(["email", "not-an-email"]);
  });

  it("caps long values", () => {
    const s = parseWebFormSubmission({ "your-name": "x".repeat(10_000), "your-message": "m".repeat(30_000) });
    expect(s.name).toHaveLength(5_000);
    expect(s.message).toHaveLength(20_000);
  });
});

describe("helpers", () => {
  it("normalizeKey", () => {
    expect(normalizeKey(" Correo_Electrónico ")).toBe("correo-electronico");
    expect(normalizeKey("your.name")).toBe("your-name");
  });

  it("contactName splits full names and falls back to the email", () => {
    const base = parseWebFormSubmission({});
    expect(contactName({ ...base, name: "Ana García López" })).toEqual({ name: "Ana", lastName: "García López" });
    expect(contactName({ ...base, firstName: "Ana", lastName: "García" })).toEqual({ name: "Ana", lastName: "García" });
    expect(contactName({ ...base, email: "ana.g@x.es" })).toEqual({ name: "ana.g", lastName: null });
    expect(contactName(base)).toEqual({ name: "Contacto web", lastName: null });
  });

  it("leadNotes includes subject, message, extra fields and origin", () => {
    const s = parseWebFormSubmission({ "your-subject": "Info", "your-message": "Hola", servicio: "SEO" });
    const n = leadNotes(s, "midominio.es");
    expect(n).toContain("Asunto: Info");
    expect(n).toContain("Hola");
    expect(n).toContain("- servicio: SEO");
    expect(n).toContain("de midominio.es");
  });

  it("siteFromUserAgent reads the WordPress site", () => {
    expect(siteFromUserAgent("WordPress/6.8.1; https://www.midominio.es")).toBe("www.midominio.es");
    expect(siteFromUserAgent("curl/8.0")).toBeNull();
    expect(siteFromUserAgent(null)).toBeNull();
  });
});
