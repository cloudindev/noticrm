/**
 * Configures NotiCRM's partner webhook in DocuFirma.
 *
 *   npm run docufirma:webhook            # PUT /webhook (prints the secret once) + POST /webhook/test
 *   npm run docufirma:webhook -- show    # GET /webhook
 *   npm run docufirma:webhook -- test    # POST /webhook/test (signed ping)
 *   npm run docufirma:webhook -- rotate  # POST /webhook/rotate-secret (prints the new secret once)
 *   npm run docufirma:webhook -- delete  # DELETE /webhook
 *   ... -- --url=https://www.noticrm.com/api/docufirma/webhook   # override the URL
 *
 * Reads DOCUFIRMA_PARTNER_KEY / DOCUFIRMA_API_URL from the environment (.env.local, .env).
 * The partner key is never printed. The webhook secret is printed only when DocuFirma returns it.
 */
import { config } from "dotenv";

config({ path: ".env.local", quiet: true });
config({ quiet: true });

async function main() {
  // Imported after dotenv so the modules read the loaded variables.
  const { createDocuFirmaClient } = await import("../src/lib/docufirma/client");
  const { docufirmaConfig, webhookUrl } = await import("../src/lib/docufirma/config");
  const { isDocuFirmaError } = await import("../src/lib/docufirma/errors");

  const args = process.argv.slice(2);
  const cmd = args.find((a) => !a.startsWith("--")) ?? "setup";
  const url = args.find((a) => a.startsWith("--url="))?.slice(6) || webhookUrl();
  const { apiUrl, partnerKey } = docufirmaConfig();
  if (!partnerKey) {
    console.error("DOCUFIRMA_PARTNER_KEY no está definido (añádelo a .env.local o expórtalo antes de ejecutar).");
    process.exit(1);
  }
  const df = createDocuFirmaClient({ apiUrl, partnerKey });
  console.log(`DocuFirma: ${apiUrl}`);

  try {
    switch (cmd) {
      case "show": {
        const wh = await df.partner.getWebhook();
        console.log(`Webhook configurado: ${wh.url ?? "(ninguno)"}`);
        break;
      }
      case "test": {
        await df.partner.testWebhook();
        console.log("Evento ping enviado. Comprueba en los logs de Vercel que /api/docufirma/webhook respondió 200.");
        break;
      }
      case "rotate": {
        const wh = await df.partner.rotateWebhookSecret();
        printSecret(wh.secret ?? null);
        break;
      }
      case "delete": {
        await df.partner.deleteWebhook();
        console.log("Webhook eliminado.");
        break;
      }
      case "setup": {
        if (!/^https:\/\//.test(url)) throw new Error(`La URL del webhook debe ser HTTPS: ${url}`);
        const wh = await df.partner.putWebhook({ url });
        console.log(`Webhook configurado: ${wh.url ?? url}`);
        if (wh.secret) printSecret(wh.secret);
        else console.log("DocuFirma no ha devuelto un secreto nuevo (el webhook ya existía). Usa `rotate` si necesitas uno nuevo.");
        await df.partner.testWebhook();
        console.log("Evento ping enviado. Si DOCUFIRMA_WEBHOOK_SECRET aún no está en Vercel, el ping fallará con 400/503: añade el secreto, redespliega y ejecuta `npm run docufirma:webhook -- test`.");
        break;
      }
      default:
        console.error(`Comando desconocido: ${cmd} (usa setup | show | test | rotate | delete)`);
        process.exit(1);
    }
  } catch (err) {
    if (isDocuFirmaError(err)) console.error(`Error de DocuFirma: ${err.status} ${err.code} — ${err.message} (request ${err.requestId ?? "-"})`);
    else console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  }
}

function printSecret(secret: string | null) {
  if (!secret) {
    console.log("DocuFirma no ha devuelto ningún secreto.");
    return;
  }
  console.log("\n================ SECRETO DEL WEBHOOK (se muestra una sola vez) ================");
  console.log(secret);
  console.log("================================================================================");
  console.log("Guárdalo en Vercel (Production) como DOCUFIRMA_WEBHOOK_SECRET y redespliega. No lo subas al repositorio.\n");
}

void main();
