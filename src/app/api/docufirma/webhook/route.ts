import { after } from "next/server";
import { docufirmaConfig } from "@/lib/docufirma/config";
import { handleWebhook } from "@/features/docufirma/webhook-handler";
import { prismaEventStore, prismaWebhookHandlers } from "@/features/docufirma/webhook-deps";

// DocuFirma partner webhook: POST https://www.noticrm.com/api/docufirma/webhook
// Answers fast (status updates only); signed PDF downloads run after the response via after().

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
  // Raw body first: the HMAC covers the exact bytes DocuFirma sent.
  const raw = await req.text();
  const result = await handleWebhook(raw, req.headers.get("docufirma-signature"), {
    secret: docufirmaConfig().webhookSecret,
    store: prismaEventStore,
    handlers: prismaWebhookHandlers,
  });
  for (const task of result.background) {
    after(async () => {
      try {
        await task();
      } catch (err) {
        console.warn(`[docufirma] background task failed: ${(err as Error)?.message ?? "error"}`);
      }
    });
  }
  return Response.json(result.body, { status: result.status, headers: { "Cache-Control": "no-store" } });
}
