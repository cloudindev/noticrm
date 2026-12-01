import "server-only";

import React from "react";
import { renderToBuffer } from "@react-pdf/renderer";
import type { PrintData } from "../components/print-document";
import { PdfDocument, type PdfImages } from "./pdf-document";

// Server-side PDF generation for invoices and quotes, using @react-pdf/renderer (pure JS:
// no headless browser, fits Vercel serverless). Used by the "Descargar PDF" route and by
// the DocuFirma "Enviar a firmar" flow.

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

/** Blocks obvious internal targets: the URLs come from user settings (SSRF hardening). */
function isPublicHttpUrl(raw: string) {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return false;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return false;
  const h = u.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (h === "localhost" || h.endsWith(".localhost") || h.endsWith(".internal") || h.endsWith(".local")) return false;
  if (/^(127\.|10\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/.test(h)) return false;
  if (h === "::" || h === "::1" || h.startsWith("fc") || h.startsWith("fd") || h.startsWith("fe80")) return false;
  // IPv4-mapped / translated IPv6 (e.g. ::ffff:10.0.0.1) could reach private IPv4 ranges.
  if (h.startsWith("::ffff:") || h.startsWith("64:ff9b:")) return false;
  return true;
}

function sniff(buf: Uint8Array): "png" | "jpeg" | null {
  if (buf.length > 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return "png";
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpeg";
  return null;
}

/** Downloads a PNG/JPEG and returns it as a data URI (null on any problem: the PDF renders without it). */
export async function loadPdfImage(url: string | null | undefined): Promise<string | null> {
  if (!url) return null;
  if (/^data:image\/(png|jpe?g);base64,/i.test(url)) return url.length < MAX_IMAGE_BYTES * 1.4 ? url : null;
  if (!isPublicHttpUrl(url)) return null;
  try {
    // Follow redirects by hand so every hop is re-checked (a public URL could redirect to an internal one).
    let target = url;
    let res: Response | null = null;
    for (let hop = 0; hop < 4; hop++) {
      res = await fetch(target, { signal: AbortSignal.timeout(5_000), cache: "no-store", redirect: "manual" });
      const location = res.status >= 300 && res.status < 400 ? res.headers.get("location") : null;
      if (!location) break;
      target = new URL(location, target).toString();
      if (!isPublicHttpUrl(target)) return null;
      res = null;
    }
    if (!res || !res.ok) return null;
    const len = Number(res.headers.get("content-length") || 0);
    if (len > MAX_IMAGE_BYTES) return null;
    const buf = new Uint8Array(await res.arrayBuffer());
    if (buf.length > MAX_IMAGE_BYTES) return null;
    const kind = sniff(buf); // WebP/SVG/GIF are not supported by the PDF renderer.
    return kind ? `data:image/${kind};base64,${Buffer.from(buf).toString("base64")}` : null;
  } catch {
    return null;
  }
}

export async function renderDocumentPdf(d: PrintData, opts: { title?: string } = {}): Promise<Buffer> {
  const wantsCover = d.kind === "QUOTE" && d.cover.showCover;
  const [logo, cover] = await Promise.all([loadPdfImage(d.issuer.logoUrl), wantsCover ? loadPdfImage(d.cover.imageUrl) : Promise.resolve(null)]);
  const images: PdfImages = { logo, cover };
  return renderToBuffer(<PdfDocument d={d} images={images} title={opts.title} />);
}
