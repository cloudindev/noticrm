import React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isAdmin } from "@/lib/tenant";
import { parseAuthorizeRequest } from "@/features/chatgpt/authorize";
import { AI_APPS, isAppInstalled } from "@/features/chatgpt/apps";
import { decideAuthorization } from "@/features/chatgpt/authorize-actions";
import { AiAppLogo } from "@/features/chatgpt/components/app-logo";

export const metadata = { title: "Conectar con NotiCRM" };
export const dynamic = "force-dynamic";

type SP = Record<string, string | string[] | undefined>;
const flat = (sp: SP) => Object.fromEntries(Object.entries(sp).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));

export default async function AuthorizePage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = flat(await searchParams);
  const session = await auth();
  if (!session?.user?.id) {
    const qs = new URLSearchParams(Object.entries(sp).filter((e): e is [string, string] => typeof e[1] === "string")).toString();
    redirect(`/login?callbackUrl=${encodeURIComponent(`/oauth/authorize?${qs}`)}`);
  }
  const parsed = await parseAuthorizeRequest(sp);
  if (!parsed.ok && parsed.redirect) redirect(parsed.redirect);

  const memberships = parsed.ok
    ? await prisma.membership.findMany({ where: { userId: session.user.id }, include: { tenant: true }, orderBy: { createdAt: "asc" } })
    : [];
  const app = parsed.ok ? parsed.req.app : "chatgpt";
  const appName = AI_APPS[app].name;
  const options = memberships.map((m) => ({ id: m.tenantId, name: m.tenant.name, slug: m.tenant.slug, installed: isAppInstalled(m.tenant, app), admin: isAdmin(m) }));
  const firstReady = options.find((o) => o.installed);

  return (
    <div className="min-h-dvh flex items-center justify-center bg-muted/30 p-4">
      <div className="w-full max-w-md rounded-2xl border border-border/70 bg-background p-6 shadow-sm">
        <div className="flex items-center justify-center gap-3 mb-5">
          <AiAppLogo app={app} className="size-10 rounded-xl" />
          <span className="text-muted-foreground">⇄</span>
          <span className="flex size-10 items-center justify-center rounded-xl bg-foreground text-background text-sm font-bold">N/</span>
        </div>
        {!parsed.ok ? (
          <>
            <h1 className="text-center text-lg font-semibold">No se puede conectar</h1>
            <p className="mt-2 text-center text-sm text-muted-foreground">{parsed.error}</p>
          </>
        ) : (
          <form action={decideAuthorization} className="space-y-5">
            <div className="text-center">
              <h1 className="text-lg font-semibold">Conectar {parsed.req.clientName} con NotiCRM</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Podrá ver y gestionar los datos del espacio de trabajo que elijas, con tus mismos permisos ({session.user.email}).
              </p>
            </div>
            <input type="hidden" name="client_id" value={parsed.req.clientId} />
            <input type="hidden" name="redirect_uri" value={parsed.req.redirectUri} />
            <input type="hidden" name="code_challenge" value={parsed.req.codeChallenge} />
            {parsed.req.state && <input type="hidden" name="state" value={parsed.req.state} />}
            {parsed.req.resource && <input type="hidden" name="resource" value={parsed.req.resource} />}
            <fieldset className="space-y-2">
              <legend className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">Espacio de trabajo</legend>
              {options.length === 0 && <p className="text-sm text-muted-foreground">No perteneces a ningún espacio de trabajo.</p>}
              {options.map((o) => (
                <label
                  key={o.id}
                  className={`flex items-start gap-3 rounded-xl border p-3 ${o.installed ? "cursor-pointer border-border hover:bg-muted/40 has-[:checked]:border-[#2f6bff] has-[:checked]:bg-[#2f6bff]/5" : "border-dashed border-border/60 opacity-70"}`}
                >
                  <input type="radio" name="tenant_id" value={o.id} disabled={!o.installed} defaultChecked={o.id === firstReady?.id} className="mt-1 accent-[#2f6bff]" />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium">{o.name}</span>
                    {!o.installed && (
                      <span className="block text-xs text-muted-foreground">
                        La app {appName} no está instalada.{" "}
                        {o.admin ? (
                          <Link href={`/${o.slug}/settings/modules/${app}`} className="text-[#2f6bff] hover:underline" target="_blank">
                            Instalarla en el Marketplace
                          </Link>
                        ) : (
                          "Pide a un administrador que la instale desde el Marketplace."
                        )}
                      </span>
                    )}
                  </span>
                </label>
              ))}
            </fieldset>
            <p className="text-xs text-muted-foreground">
              Puedes desconectarla cuando quieras en Ajustes → Módulos → {appName}. Solo se redirigirá a <span className="font-medium">{new URL(parsed.req.redirectUri).host}</span>.
            </p>
            <div className="flex gap-2">
              <button type="submit" name="decision" value="deny" className="h-10 flex-1 rounded-lg border border-border text-sm font-medium hover:bg-muted">
                Cancelar
              </button>
              <button
                type="submit"
                name="decision"
                value="approve"
                disabled={!firstReady}
                className="h-10 flex-1 rounded-lg bg-[#2f6bff] text-sm font-medium text-white hover:bg-[#1a55e8] disabled:opacity-40"
              >
                Confirmar
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
