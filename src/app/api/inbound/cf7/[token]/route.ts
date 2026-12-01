import { prisma } from "@/lib/prisma";
import { isReadOnlyWorkspace } from "@/lib/tenant";
import { RATE_LIMITS, rateLimitAll } from "@/lib/rate-limit";
import { parseWebFormSubmission, siteFromUserAgent } from "@/features/webforms/parse";
import { ingestWebForm, isCf7Installed } from "@/features/webforms/server";

// Contact Form 7 → NotiCRM. The "CF7 to Webhook" WordPress plugin POSTs each submission here as JSON
// (one key per CF7 field). The token in the URL identifies the workspace; rotate it in
// Ajustes → Módulos → Formularios CF7 if it leaks. Non-2xx answers make the plugin email the WP admin.

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const MAX_BYTES = 1_000_000;
const NO_STORE = { "Cache-Control": "no-store" };
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: NO_STORE });

async function findEndpoint(token: string) {
  if (!/^[A-Za-z0-9_-]{32,64}$/.test(token)) return null;
  const ep = await prisma.webFormEndpoint.findUnique({ where: { token }, include: { tenant: true } });
  if (!ep || ep.provider !== "cf7" || !ep.enabled || !isCf7Installed(ep.tenant)) return null;
  return ep;
}

async function readBody(req: Request): Promise<Record<string, unknown> | null> {
  const type = (req.headers.get("content-type") ?? "").toLowerCase();
  if (type.includes("multipart/form-data")) {
    const fd = await req.formData();
    const out: Record<string, unknown> = {};
    for (const [k, v] of fd.entries()) {
      if (typeof v !== "string") continue; // uploaded files aren't stored
      out[k] = k in out ? [out[k], v].flat() : v;
    }
    return out;
  }
  const raw = await req.text();
  if (raw.length > MAX_BYTES) throw new RangeError("too large");
  if (type.includes("application/x-www-form-urlencoded")) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of new URLSearchParams(raw)) out[k] = k in out ? [out[k], v].flat() : v;
    return out;
  }
  // JSON (the plugin's default); also accepted without a content type.
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** Lets the admin check the URL from a browser. */
export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const ep = await findEndpoint((await params).token);
  if (!ep) return json({ ok: false, error: "URL no válida o módulo desactivado" }, 404);
  return json({ ok: true, message: "Endpoint de NotiCRM activo. Configúralo en Contact Form 7 → pestaña Webhook." });
}

export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const ep = await findEndpoint((await params).token);
  if (!ep) return json({ ok: false, error: "URL no válida o módulo desactivado" }, 404);

  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > MAX_BYTES * 5) return json({ ok: false, error: "Envío demasiado grande" }, 413);

  const limited = await rateLimitAll([
    [RATE_LIMITS.webFormEndpoint, ep.id],
    [RATE_LIMITS.webFormEndpointDaily, ep.id],
  ]);
  if (!limited.ok) {
    return Response.json(
      { ok: false, error: "Demasiados envíos, inténtalo más tarde" },
      { status: 429, headers: { ...NO_STORE, "Retry-After": String(Math.ceil(limited.retryAfterMs / 1000)) } },
    );
  }

  if (isReadOnlyWorkspace(ep.tenant)) {
    return json({ ok: false, error: "El espacio de trabajo de NotiCRM no tiene una suscripción activa" }, 403);
  }

  let body: Record<string, unknown> | null;
  try {
    body = await readBody(req);
  } catch {
    return json({ ok: false, error: "Envío demasiado grande" }, 413);
  }
  if (!body) return json({ ok: false, error: "Cuerpo no válido: se esperaba JSON o un formulario" }, 400);

  const submission = parseWebFormSubmission(body);
  // Honeypot hit: answer OK so bots learn nothing, but store nothing.
  if (submission.spam) return json({ ok: true });
  if (!submission.email && !submission.phone) {
    return json({ ok: false, error: "Falta el email o el teléfono del contacto (campos your-email / your-phone)" }, 422);
  }

  try {
    const res = await ingestWebForm(ep, submission, siteFromUserAgent(req.headers.get("user-agent")));
    return json({ ok: true, leadId: res.leadId }, 201);
  } catch (err) {
    console.error("[webforms] ingest failed", (err as Error)?.message ?? err);
    return json({ ok: false, error: "No se pudo guardar el envío" }, 500);
  }
}
