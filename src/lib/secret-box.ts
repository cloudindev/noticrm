import "server-only";
import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes, timingSafeEqual } from "node:crypto";

// Symmetric encryption for third-party tokens stored in the database (AES-256-GCM) and HMAC
// signing for short-lived values (OAuth state). Keys are derived from AUTH_SECRET with HKDF, one
// per purpose, so rotating AUTH_SECRET invalidates them (users reconnect).

function key(purpose: string) {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET is not set");
  return Buffer.from(hkdfSync("sha256", secret, "noticrm", purpose, 32));
}

export function encryptSecret(plain: string, purpose = "tokens") {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(`enc:${purpose}`), iv);
  const data = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return `v1.${iv.toString("base64url")}.${c.getAuthTag().toString("base64url")}.${data.toString("base64url")}`;
}

export function decryptSecret(box: string, purpose = "tokens") {
  const [v, iv, tag, data] = box.split(".");
  if (v !== "v1" || !iv || !tag || !data) throw new Error("Invalid secret box");
  const d = createDecipheriv("aes-256-gcm", key(`enc:${purpose}`), Buffer.from(iv, "base64url"));
  d.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([d.update(Buffer.from(data, "base64url")), d.final()]).toString("utf8");
}

/** "payload.signature" with a JSON payload (expiry checked by the caller). */
export function signValue(payload: object, purpose: string) {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = createHmac("sha256", key(`sig:${purpose}`)).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function verifyValue<T>(value: string, purpose: string): T | null {
  const [body, sig] = value.split(".");
  if (!body || !sig) return null;
  const expected = createHmac("sha256", key(`sig:${purpose}`)).update(body).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    return JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as T;
  } catch {
    return null;
  }
}
