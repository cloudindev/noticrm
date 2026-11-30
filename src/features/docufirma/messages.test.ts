import { describe, expect, it } from "vitest";
import { DocuFirmaError, errorFromResponse } from "@/lib/docufirma/errors";
import { docufirmaErrorMessage } from "./messages";
import { normalizePhone, splitName } from "./signers";
import { signatureDisplayStatus } from "./types";

describe("docufirmaErrorMessage", () => {
  it("maps plan and balance errors to actionable Spanish messages", () => {
    expect(docufirmaErrorMessage({ code: "subscription_required", status: 403 })).toMatch(/Plan Pro/);
    expect(docufirmaErrorMessage({ code: "sms_no_credits", status: 402 })).toMatch(/SMS/);
    expect(docufirmaErrorMessage({ code: "email_in_use", status: 409 })).toMatch(/ya tiene una cuenta de DocuFirma/);
    expect(docufirmaErrorMessage({ code: "invalid_return_url", status: 422 })).toMatch(/noticrm\.com/);
  });

  it("uses needed/available details for insufficient_credits", () => {
    expect(docufirmaErrorMessage({ code: "insufficient_credits", status: 402, details: { needed: 3, available: 1 } })).toBe(
      "Este envío necesita 3 firmas y tienes 1. Compra un pack para continuar."
    );
    expect(docufirmaErrorMessage({ code: "insufficient_credits", status: 402 })).toMatch(/Compra un pack de firmas/);
  });

  it("names the invalid field for validation errors", () => {
    expect(docufirmaErrorMessage({ code: "validation_error", status: 422, details: { field: "signers.0.email" } })).toBe("Hay un dato no válido en el envío: email.");
    expect(docufirmaErrorMessage({ code: "validation_error", status: 422, details: { path: ["signers", 0, "phone"] } })).toBe("Hay un dato no válido en el envío: teléfono.");
    expect(docufirmaErrorMessage({ code: "validation_error", status: 422 })).toMatch(/datos no válidos/);
  });

  it("covers the documented send errors", () => {
    for (const code of ["no_documents", "no_signers", "sms_unavailable", "not_cancelable", "envelope_not_draft", "already_subscribed"]) {
      expect(docufirmaErrorMessage({ code })).not.toMatch(/No se ha podido completar/);
    }
  });

  it("falls back on the HTTP status for unknown codes", () => {
    expect(docufirmaErrorMessage({ code: "something_new", status: 429 })).toMatch(/Demasiadas peticiones/);
    expect(docufirmaErrorMessage({ code: "something_new", status: 500 })).toMatch(/no está disponible/);
    expect(docufirmaErrorMessage({ code: "something_new", status: 418 })).toBe("No se ha podido completar la operación con DocuFirma.");
  });

  it("works with DocuFirmaError instances built from responses", () => {
    const err = errorFromResponse(403, JSON.stringify({ error: { code: "subscription_required", message: "Pro plan required" } }), new Headers({ "x-request-id": "r1" }));
    expect(err).toBeInstanceOf(DocuFirmaError);
    expect(err.requestId).toBe("r1");
    expect(docufirmaErrorMessage(err)).toMatch(/Plan Pro/);
  });
});

describe("signer helpers", () => {
  it("normalizes phones to E.164", () => {
    expect(normalizePhone("600 12 34 56")).toBe("+34600123456");
    expect(normalizePhone("+34 600-123-456")).toBe("+34600123456");
    expect(normalizePhone("0034600123456")).toBe("+34600123456");
    expect(normalizePhone("+44 7700 900123")).toBe("+447700900123");
    expect(normalizePhone("12")).toBeNull();
    expect(normalizePhone("")).toBeNull();
  });

  it("splits names", () => {
    expect(splitName("Pablo García López")).toEqual({ firstName: "Pablo", lastName: "García López" });
    expect(splitName("Pablo")).toEqual({ firstName: "Pablo", lastName: "" });
    expect(splitName("  ")).toEqual({ firstName: "", lastName: "" });
  });

  it("derives the partial-signature badge", () => {
    expect(signatureDisplayStatus("sent", [{ status: "signed" }, { status: "sent" }])).toBe("partial");
    expect(signatureDisplayStatus("viewed", [{ status: "viewed" }])).toBe("sent");
    expect(signatureDisplayStatus("completed", [{ status: "signed" }])).toBe("completed");
  });
});
