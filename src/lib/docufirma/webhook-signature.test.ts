import { describe, expect, it } from "vitest";
import { computeSignature, parseSignatureHeader, signatureHeader, verifyWebhookSignature } from "./webhook-signature";

const SECRET = "dfwh_test_secret_0123456789";
const BODY = JSON.stringify({ id: "evt_1", object: "event", type: "ping", created_at: "2026-11-30T10:00:00Z", data: {} });
const NOW = 1_796_000_000;

describe("verifyWebhookSignature", () => {
  it("accepts a valid signature", () => {
    const header = signatureHeader(SECRET, NOW, BODY);
    expect(verifyWebhookSignature(BODY, header, SECRET, NOW)).toEqual({ ok: true, timestamp: NOW });
  });

  it("accepts timestamps within the 5-minute tolerance (both directions)", () => {
    expect(verifyWebhookSignature(BODY, signatureHeader(SECRET, NOW - 299, BODY), SECRET, NOW).ok).toBe(true);
    expect(verifyWebhookSignature(BODY, signatureHeader(SECRET, NOW + 299, BODY), SECRET, NOW).ok).toBe(true);
  });

  it("rejects an altered body", () => {
    const header = signatureHeader(SECRET, NOW, BODY);
    const tampered = BODY.replace("ping", "envelope.completed");
    expect(verifyWebhookSignature(tampered, header, SECRET, NOW)).toEqual({ ok: false, reason: "mismatch" });
  });

  it("rejects a signature made with another secret", () => {
    const header = signatureHeader("dfwh_other", NOW, BODY);
    expect(verifyWebhookSignature(BODY, header, SECRET, NOW)).toEqual({ ok: false, reason: "mismatch" });
  });

  it("rejects an altered timestamp (signature covers t)", () => {
    const sig = computeSignature(SECRET, NOW, BODY);
    expect(verifyWebhookSignature(BODY, `t=${NOW + 1},v1=${sig}`, SECRET, NOW)).toEqual({ ok: false, reason: "mismatch" });
  });

  it("rejects expired signatures (|now - t| > 300 s)", () => {
    expect(verifyWebhookSignature(BODY, signatureHeader(SECRET, NOW - 301, BODY), SECRET, NOW)).toEqual({ ok: false, reason: "expired" });
    expect(verifyWebhookSignature(BODY, signatureHeader(SECRET, NOW + 301, BODY), SECRET, NOW)).toEqual({ ok: false, reason: "expired" });
  });

  it("rejects missing or malformed headers", () => {
    expect(verifyWebhookSignature(BODY, null, SECRET, NOW)).toEqual({ ok: false, reason: "missing" });
    expect(verifyWebhookSignature(BODY, "", SECRET, NOW)).toEqual({ ok: false, reason: "missing" });
    expect(verifyWebhookSignature(BODY, "garbage", SECRET, NOW)).toEqual({ ok: false, reason: "malformed" });
    expect(verifyWebhookSignature(BODY, `t=${NOW}`, SECRET, NOW)).toEqual({ ok: false, reason: "malformed" });
    expect(verifyWebhookSignature(BODY, `t=abc,v1=${computeSignature(SECRET, NOW, BODY)}`, SECRET, NOW)).toEqual({ ok: false, reason: "malformed" });
  });

  it("rejects truncated signatures without throwing (length-safe comparison)", () => {
    const sig = computeSignature(SECRET, NOW, BODY).slice(0, 20);
    expect(verifyWebhookSignature(BODY, `t=${NOW},v1=${sig}`, SECRET, NOW)).toEqual({ ok: false, reason: "mismatch" });
  });

  it("accepts the header when one of several v1 values matches (secret rotation)", () => {
    const good = computeSignature(SECRET, NOW, BODY);
    const old = computeSignature("dfwh_old", NOW, BODY);
    expect(verifyWebhookSignature(BODY, `t=${NOW},v1=${old},v1=${good}`, SECRET, NOW).ok).toBe(true);
  });
});

describe("parseSignatureHeader", () => {
  it("parses t and v1 with whitespace", () => {
    expect(parseSignatureHeader(" t=123 , v1=ABCdef ")).toEqual({ t: 123, v1: ["abcdef"] });
  });
});
