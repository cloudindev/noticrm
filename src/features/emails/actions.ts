"use server";

import { prisma } from "@/lib/prisma";
import { actionError, requireActionContext } from "@/lib/tenant";
import { revalidateTenant } from "@/lib/crm";
import { deliverEmail } from "./send";

export async function sendOrLogEmail(
  tenantSlug: string,
  input: {
    personId?: string | null;
    companyId?: string | null;
    leadId?: string | null;
    to: string;
    subject: string;
    body: string;
    mode: "send" | "log";
    direction?: "OUTBOUND" | "INBOUND";
  }
) {
  try {
    const ctx = await requireActionContext(tenantSlug, { write: true });
    // Attachments can't come from the client: only the fields above are forwarded.
    const res = await deliverEmail(ctx, {
      personId: input.personId,
      companyId: input.companyId,
      leadId: input.leadId,
      to: input.to,
      subject: input.subject,
      body: input.body,
      mode: input.mode,
      direction: input.direction,
    });
    revalidateTenant(tenantSlug);
    return res;
  } catch (err) {
    return actionError(err, "No se pudo guardar el email");
  }
}

export async function deleteEmail(tenantSlug: string, emailId: string) {
  try {
    const ctx = await requireActionContext(tenantSlug, { operation: "delete" });
    const email = await prisma.emailActivity.findFirst({ where: { id: emailId, tenantId: ctx.tenant.id } });
    if (!email) return { error: "Email no encontrado" };
    await prisma.emailActivity.delete({ where: { id: emailId } });
    revalidateTenant(tenantSlug);
    return { success: true };
  } catch (err) {
    return actionError(err, "No se pudo borrar el email");
  }
}
