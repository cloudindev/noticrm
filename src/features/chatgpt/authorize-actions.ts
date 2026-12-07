"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { parseAuthorizeRequest } from "./authorize";
import { createAuthCode } from "./oauth";
import { AI_APPS, isAppInstalled } from "./apps";

const field = (fd: FormData, k: string) => {
  const v = fd.get(k);
  return typeof v === "string" ? v : undefined;
};

async function origin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "www.noticrm.com";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

/** The user confirmed (or cancelled) the connection on /oauth/authorize. Everything is re-validated here. */
export async function decideAuthorization(formData: FormData) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) redirect("/login");

  const parsed = await parseAuthorizeRequest({
    client_id: field(formData, "client_id"),
    redirect_uri: field(formData, "redirect_uri"),
    response_type: "code",
    code_challenge: field(formData, "code_challenge"),
    code_challenge_method: "S256",
    state: field(formData, "state"),
    resource: field(formData, "resource"),
  });
  if (!parsed.ok) {
    if (parsed.redirect) redirect(parsed.redirect);
    throw new Error(parsed.error);
  }
  const { req } = parsed;
  const back = new URL(req.redirectUri);
  if (req.state) back.searchParams.set("state", req.state);

  if (field(formData, "decision") !== "approve") {
    back.searchParams.set("error", "access_denied");
    back.searchParams.set("error_description", "El usuario canceló la conexión");
    redirect(back.toString());
  }

  const tenantId = field(formData, "tenant_id") ?? "";
  const membership = await prisma.membership.findFirst({ where: { userId, tenantId }, include: { tenant: true } });
  if (!membership || !isAppInstalled(membership.tenant, req.app)) {
    back.searchParams.set("error", "access_denied");
    back.searchParams.set("error_description", `La app ${AI_APPS[req.app].name} no está instalada en ese espacio de trabajo`);
    redirect(back.toString());
  }

  const code = await createAuthCode({ clientId: req.clientId, userId, tenantId, redirectUri: req.redirectUri, codeChallenge: req.codeChallenge, resource: req.resource, app: req.app });
  back.searchParams.set("code", code);
  back.searchParams.set("iss", await origin());
  redirect(back.toString());
}
