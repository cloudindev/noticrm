import React from "react";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { isAdmin, requirePageContext } from "@/lib/tenant";
import { gettingStartedCookie } from "../getting-started-shared";
import { GettingStartedCard, type GettingStartedItem } from "./getting-started-card";

/** Only new workspaces get the checklist. */
const MAX_AGE_DAYS = 45;

function isNewWorkspace(createdAt: Date) {
  return Date.now() - createdAt.getTime() <= MAX_AGE_DAYS * 24 * 60 * 60 * 1000;
}

/**
 * "Primeros pasos" checklist for a new workspace's home. Server component: computes progress from
 * the workspace's data and renders nothing for non-admins, old workspaces, when everything is done
 * or once dismissed (cookie, so there is no flash on reload).
 *
 * Mount it at the top of src/app/(app)/[tenantSlug]/home/page.tsx: `<GettingStarted tenantSlug={tenantSlug} />`.
 */
export async function GettingStarted({ tenantSlug, className }: { tenantSlug: string; className?: string }) {
  const ctx = await requirePageContext(tenantSlug);
  const t = ctx.tenant;
  if (!isAdmin(ctx.membership)) return null;
  if (!isNewWorkspace(t.createdAt)) return null;
  if ((await cookies()).get(gettingStartedCookie(t.id))?.value === "1") return null;

  const [companies, people, leads, members, invites] = await Promise.all([
    prisma.company.count({ where: { tenantId: t.id } }),
    prisma.person.count({ where: { tenantId: t.id } }),
    prisma.lead.count({ where: { tenantId: t.id } }),
    prisma.membership.count({ where: { tenantId: t.id } }),
    prisma.invite.count({ where: { tenantId: t.id } }),
  ]);
  const providerKey =
    t.aiProvider === "anthropic" ? t.anthropicApiKey : t.aiProvider === "openai" ? t.openaiApiKey : t.geminiApiKey;
  const base = `/${t.slug}`;

  const items: GettingStartedItem[] = [
    {
      id: "workspace",
      title: "Crea tu espacio de trabajo",
      text: `${t.name} ya está en marcha.`,
      done: true,
    },
    {
      id: "companies",
      title: "Añade tus empresas",
      text: "Impórtalas desde un CSV o créalas a mano.",
      href: `${base}/companies`,
      cta: "Ir a Empresas",
      done: companies > 0,
    },
    {
      id: "people",
      title: "Añade tus contactos",
      text: "Las personas con las que hablas en cada empresa.",
      href: `${base}/people`,
      cta: "Ir a Personas",
      done: people > 0,
    },
    {
      id: "leads",
      title: "Crea tu primera oportunidad",
      text: "Sigue cada venta en el tablero, de la primera llamada al cierre.",
      href: `${base}/leads`,
      cta: "Ir a Oportunidades",
      done: leads > 0,
    },
    {
      id: "team",
      title: "Invita a tu equipo",
      text: "Trabajad sobre los mismos datos, con permisos por rol.",
      href: `${base}/settings/members`,
      cta: "Invitar",
      done: members > 1 || invites > 0,
    },
    {
      id: "ai",
      title: "Activa el asistente de IA",
      text: "Conecta Claude, ChatGPT o Gemini y pregunta por tus datos.",
      href: `${base}/settings/ai`,
      cta: "Configurar",
      done: t.aiEnabled && Boolean(providerKey),
    },
  ];
  if (items.every((i) => i.done)) return null;

  return <GettingStartedCard tenantId={t.id} items={items} className={className} />;
}
