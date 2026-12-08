"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowRight,
  Check,
  ClipboardList,
  FolderOpen,
  Plus,
  Receipt,
  Search,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { setBillingModule } from "@/features/invoicing/actions";
import { DocuFirmaLogo } from "@/features/docufirma/components/docufirma-logo";
import { ChatGptLogo } from "@/features/chatgpt/components/chatgpt-logo";
import { AiAppLogo } from "@/features/chatgpt/components/app-logo";
import { formatPackPrice, INCLUDED_STORAGE_GB, STORAGE_PACKS } from "@/features/storage/plans";
import { GoogleDriveLogo, GoogleLogo, MetaLogo, MicrosoftLogo, SlackLogo, WordPressLogo } from "@/components/brand-logos";

const CATEGORIES = ["Todos", "Productividad", "Integraciones", "Prospectos"];

type Mod = {
  id: string;
  title: string;
  description: string;
  category: string;
  icon: React.ReactNode;
  available?: boolean;
  badge?: string;
  features?: string[];
  /** The icon is a full brand mark (own background): render it without the bordered tile. */
  brandLogo?: boolean;
  /** Price list shown on the card. */
  pricing?: { title: string; rows: { label: string; price: string }[] };
};

const MODULES: Mod[] = [
  {
    id: "billing",
    title: "Facturación",
    description:
      "Facturas y presupuestos para España: numeración correlativa por series, IVA e IRPF, rectificativas, cobros, portada de presupuesto y PDF listo para enviar.",
    category: "Productividad",
    icon: (
      <span className="flex size-[46px] items-center justify-center rounded-[13px] bg-[#2f6bff] text-white">
        <Receipt size={24} />
      </span>
    ),
    brandLogo: true,
    available: true,
    features: ["Facturas y rectificativas", "Presupuestos con portada", "Registro encadenado (SHA-256)"],
  },
  {
    id: "esign",
    title: "Firma electrónica DocuFirma",
    description:
      "Envía presupuestos a firmar con DocuFirma: firma electrónica avanzada con sello de tiempo cualificado, por email o en persona, y el PDF firmado se guarda en el presupuesto.",
    category: "Productividad",
    icon: <DocuFirmaLogo className="size-[46px]" />,
    brandLogo: true,
    available: true,
    features: ["5 firmas de bienvenida", "Verificación opcional por SMS", "Informe de evidencias"],
  },
  {
    id: "docs",
    title: "Gestor Documental",
    description: "Sube documentos, contratos y planos a cada empresa y oportunidad, y encuéntralos en su ficha. Incluido en todos los espacios de trabajo.",
    category: "Productividad",
    icon: (
      <span className="flex size-[46px] items-center justify-center rounded-[13px] bg-amber-500 text-white">
        <FolderOpen size={24} />
      </span>
    ),
    brandLogo: true,
    available: true,
    features: ["Pestaña Documentos en empresas y oportunidades", "Vista previa de PDF e imágenes", "Archivos privados del espacio de trabajo"],
    pricing: {
      title: `${INCLUDED_STORAGE_GB} GB incluido · Amplía el espacio`,
      rows: STORAGE_PACKS.map((p) => ({ label: `+${p.gb} GB`, price: `${formatPackPrice(p.price)}/mes` })),
    },
  },
  {
    id: "chatgpt",
    title: "ChatGPT",
    description:
      "Gestiona tus ventas desde ChatGPT: consulta y actualiza empresas, contactos, oportunidades, tareas, emails y facturación, con tarjetas de NotiCRM dentro del chat.",
    category: "Integraciones",
    icon: <ChatGptLogo className="size-[46px] rounded-[13px]" />,
    brandLogo: true,
    available: true,
    features: ["Resumen del día y brief de oportunidades", "Crea y actualiza registros hablando", "Con tus mismos permisos"],
  },
  {
    id: "claude",
    title: "Claude",
    description:
      "Gestiona tus ventas desde Claude: consulta y actualiza empresas, contactos, oportunidades, tareas, emails y facturación como conector de Claude.",
    category: "Integraciones",
    icon: <AiAppLogo app="claude" className="size-[46px] rounded-[13px]" />,
    brandLogo: true,
    available: true,
    features: ["Conector personalizado de Claude y Claude Code", "Crea y actualiza registros hablando", "Con tus mismos permisos"],
  },
  {
    id: "gemini",
    title: "Gemini",
    description:
      "Gestiona tus ventas desde Gemini: consulta y actualiza tu CRM desde Gemini CLI y otros clientes de Gemini con servidores MCP.",
    category: "Integraciones",
    icon: <AiAppLogo app="gemini" className="size-[46px] rounded-[13px]" />,
    brandLogo: true,
    available: true,
    features: ["Gemini CLI y clientes MCP", "Crea y actualiza registros hablando", "Con tus mismos permisos"],
  },
  {
    id: "gdrive",
    title: "Google Drive",
    description:
      "Vincula archivos y carpetas de Google Drive a cada empresa y oportunidad, crea una carpeta por cliente y guarda en Drive lo que subas desde NotiCRM.",
    category: "Integraciones",
    icon: (
      <span className="flex size-[46px] items-center justify-center rounded-[13px] border border-border/60 bg-white dark:bg-zinc-900">
        <GoogleDriveLogo className="size-7" />
      </span>
    ),
    brandLogo: true,
    available: true,
    features: ["Selector de archivos de Google", "Carpeta de Drive por registro", "Solo los archivos que eliges"],
  },
  {
    id: "cf7",
    title: "Formularios CF7 WordPress",
    description:
      "Conecta los formularios de Contact Form 7 de tu web WordPress: cada envío crea el contacto, la empresa y una oportunidad con origen «Web» en NotiCRM.",
    category: "Prospectos",
    icon: (
      <span className="flex size-[46px] items-center justify-center rounded-[13px] border border-border/50 bg-white shadow-sm">
        <WordPressLogo className="size-7" />
      </span>
    ),
    brandLogo: true,
    available: true,
    features: ["Plugin gratuito CF7 to Webhook", "Sin contactos duplicados", "Responsable asignado automáticamente"],
  },
  {
    id: "google",
    title: "Google Workspace",
    description: "Sincroniza tus correos electrónicos, calendario y contactos de Workspace automáticamente.",
    category: "Integraciones",
    icon: (
      <span className="flex size-[46px] items-center justify-center rounded-[13px] border border-border/50 bg-white shadow-sm">
        <GoogleLogo className="size-6" />
      </span>
    ),
    brandLogo: true,
  },
  {
    id: "m365",
    title: "Microsoft 365",
    description: "Integración con Outlook, Teams y almacenamiento de documentos en SharePoint.",
    category: "Integraciones",
    icon: (
      <span className="flex size-[46px] items-center justify-center rounded-[13px] border border-border/50 bg-white shadow-sm">
        <MicrosoftLogo className="size-6" />
      </span>
    ),
    brandLogo: true,
  },
  {
    id: "slack",
    title: "Integración Slack",
    description: "Recibe notificaciones en tiempo real sobre prospectos y tareas directamente en canales de Slack.",
    category: "Integraciones",
    icon: (
      <span className="flex size-[46px] items-center justify-center rounded-[13px] border border-border/50 bg-white shadow-sm">
        <SlackLogo className="size-6" />
      </span>
    ),
    brandLogo: true,
  },
  {
    id: "meta-leads",
    title: "Leads Meta",
    description: "Sincroniza prospectos de Facebook e Instagram directamente en las campañas de tu CRM.",
    category: "Prospectos",
    icon: (
      <span className="flex size-[46px] items-center justify-center rounded-[13px] border border-border/50 bg-white shadow-sm">
        <MetaLogo className="size-7" />
      </span>
    ),
    brandLogo: true,
  },
  {
    id: "forms",
    title: "Constructor de Formularios",
    description: "Crea formularios de contacto personalizados e insértalos fácilmente en tu sitio web.",
    category: "Prospectos",
    icon: (
      <span className="flex size-[46px] items-center justify-center rounded-[13px] bg-orange-500 text-white">
        <ClipboardList size={24} />
      </span>
    ),
    brandLogo: true,
  },
];

export function MarketplaceClient({
  tenantSlug,
  billingInstalled,
  isAdmin,
  esign,
  cf7Installed,
  chatgptInstalled = false,
  aiApps = { claude: false, gemini: false },
  gdrive = { configured: false, installed: false },
}: {
  tenantSlug: string;
  billingInstalled: boolean;
  isAdmin: boolean;
  /** DocuFirma: configured on the server (partner key) and enabled for this workspace. */
  esign: { configured: boolean; enabled: boolean };
  cf7Installed: boolean;
  chatgptInstalled?: boolean;
  /** Claude / Gemini apps installed here. */
  aiApps?: { claude: boolean; gemini: boolean };
  /** Google Drive: configured on the server (Google Cloud client) and installed here. */
  gdrive?: { configured: boolean; installed: boolean };
}) {
  const router = useRouter();
  const [searchTerm, setSearchTerm] = useState("");
  const [activeCategory, setActiveCategory] = useState("Todos");
  const [busy, setBusy] = useState<string | null>(null);

  const installed = (m: Mod) => (m.id === "billing" && billingInstalled) || (m.id === "esign" && esign.enabled) || (m.id === "cf7" && cf7Installed) || (m.id === "chatgpt" && chatgptInstalled) || (m.id === "claude" && aiApps.claude) || (m.id === "gemini" && aiApps.gemini) || (m.id === "gdrive" && gdrive.installed) || m.id === "docs";
  const esignSettings = `/${tenantSlug}/settings/modules/docufirma`;

  const toggle = async (m: Mod) => {
    if (m.id !== "billing") return;
    const install = !billingInstalled;
    if (!install && !confirm("¿Desinstalar Facturación? Las facturas y presupuestos se conservan y volverán a estar disponibles si lo reinstalas.")) return;
    setBusy(m.id);
    const res = await setBillingModule(tenantSlug, install);
    setBusy(null);
    if ("error" in res) return toast.error(res.error);
    toast.success(install ? "Facturación instalada" : "Facturación desinstalada");
    router.refresh();
  };

  const filtered = MODULES.filter((mod) => {
    const t = searchTerm.toLowerCase();
    const matchesSearch = mod.title.toLowerCase().includes(t) || mod.description.toLowerCase().includes(t);
    const matchesCategory = activeCategory === "Todos" || mod.category === activeCategory;
    return matchesSearch && matchesCategory;
  });

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 p-6 pb-8 md:p-8">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Marketplace</h1>
          <p className="mt-1 text-muted-foreground">Amplía las capacidades de tu CRM con módulos específicos para tu sector e integraciones.</p>
        </div>
        <div className="flex items-center gap-2">
          <Link href={`/${tenantSlug}/marketplace/request`}>
            <Button variant="outline">Solicitar módulo</Button>
          </Link>
          <Link href={`/${tenantSlug}/marketplace/submit`}>
            <Button>Crear integración</Button>
          </Link>
        </div>
      </div>

      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="relative flex w-full max-w-sm items-center">
          <Search className="absolute left-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar módulos..."
            className="w-full border-border/60 bg-background pl-9 shadow-sm"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((cat) => (
            <Badge
              key={cat}
              variant={activeCategory === cat ? "default" : "outline"}
              className={cn(
                "cursor-pointer px-3 py-1.5 transition-colors",
                activeCategory !== cat ? "border-border/60 font-medium text-muted-foreground hover:bg-muted" : "font-semibold"
              )}
              onClick={() => setActiveCategory(cat)}
            >
              {cat}
            </Badge>
          ))}
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {filtered.length > 0 ? (
          filtered.map((mod) => {
            const isInstalled = installed(mod);
            return (
              <div
                key={mod.id}
                className={cn(
                  "flex flex-col overflow-hidden rounded-xl border bg-card transition-all",
                  mod.available ? "border-[#2f6bff]/30 hover:shadow-md" : "border-border/60 opacity-80"
                )}
              >
                <div className="flex items-start justify-between p-6 pb-4">
                  {mod.brandLogo ? (
                    <div className="flex rounded-[13px] shadow-sm">{mod.icon}</div>
                  ) : (
                    <div className="flex items-center justify-center rounded-lg border border-border/50 bg-background p-2.5 shadow-sm">{mod.icon}</div>
                  )}
                  {isInstalled ? (
                    <Badge variant="outline" className="border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/15 text-xs text-emerald-700 dark:text-emerald-400">
                      <Check size={12} className="mr-0.5" /> Instalado
                    </Badge>
                  ) : (mod.id === "esign" && !esign.configured) || (mod.id === "gdrive" && !gdrive.configured) ? (
                    <Badge variant="outline" className="border-border/60 text-xs text-muted-foreground">
                      No configurado
                    </Badge>
                  ) : mod.badge ? (
                    <Badge variant="outline" className="border-[#2f6bff]/30 bg-[#2f6bff]/10 text-xs text-[#2f6bff]">
                      {mod.badge}
                    </Badge>
                  ) : !mod.available ? (
                    <Badge variant="outline" className="border-border/60 text-xs text-muted-foreground">
                      Próximamente
                    </Badge>
                  ) : null}
                </div>
                <div className="flex-1 px-6 pb-5">
                  <h3 className="mb-2 text-xl font-semibold tracking-tight">{mod.title}</h3>
                  <p className="text-sm text-muted-foreground">{mod.description}</p>
                  {mod.features && (
                    <ul className="mt-3 space-y-1 text-[13px] text-muted-foreground">
                      {mod.features.map((f) => (
                        <li key={f} className="flex items-center gap-1.5">
                          <Check size={13} className="text-[#2f6bff]" /> {f}
                        </li>
                      ))}
                    </ul>
                  )}
                  {mod.pricing && (
                    <div className="mt-4 rounded-lg border border-border/60 bg-muted/20 px-3 py-2.5">
                      <p className="text-[12px] font-semibold text-foreground">{mod.pricing.title}</p>
                      <ul className="mt-1.5 space-y-1 text-[12.5px]">
                        {mod.pricing.rows.map((r) => (
                          <li key={r.label} className="flex items-center justify-between gap-2">
                            <span className="text-muted-foreground">{r.label}</span>
                            <span className="font-medium tabular-nums">{r.price}</span>
                          </li>
                        ))}
                      </ul>
                      <p className="mt-1.5 text-[11px] text-muted-foreground">IVA no incluido.</p>
                    </div>
                  )}
                </div>
                <div className="mt-auto flex items-center justify-between gap-2 border-t border-border/40 bg-muted/10 px-6 py-4">
                  <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{mod.category}</div>
                  {!mod.available ? (
                    <Button variant="outline" size="sm" disabled>
                      Próximamente
                    </Button>
                  ) : mod.id === "cf7" ? (
                    isAdmin ? (
                      <Link
                        href={`/${tenantSlug}/settings/modules/cf7`}
                        className={cn(
                          "inline-flex h-7 items-center gap-1 rounded-md px-2.5 text-[0.8rem] font-medium",
                          isInstalled ? "border border-border/60 hover:bg-muted" : "bg-[#2f6bff] text-white hover:bg-[#1a55e8]"
                        )}
                      >
                        {isInstalled ? "Gestionar" : "Configurar"} <ArrowRight size={13} />
                      </Link>
                    ) : (
                      <span className="text-xs text-muted-foreground">{isInstalled ? "Activo en este espacio" : "Solo administradores pueden instalarlo"}</span>
                    )
                  ) : mod.id === "docs" ? (
                    <Link
                      href={`/${tenantSlug}/settings/modules/docs`}
                      className="inline-flex h-7 items-center gap-1 rounded-md border border-border/60 px-2.5 text-[0.8rem] font-medium hover:bg-muted"
                    >
                      Espacio y precios <ArrowRight size={13} />
                    </Link>
                  ) : mod.id === "gdrive" ? (
                    <Link
                      href={`/${tenantSlug}/settings/modules/gdrive`}
                      className={cn(
                        "inline-flex h-7 items-center gap-1 rounded-md px-2.5 text-[0.8rem] font-medium",
                        isInstalled ? "border border-border/60 hover:bg-muted" : "bg-[#2f6bff] text-white hover:bg-[#1a55e8]"
                      )}
                    >
                      {isInstalled ? "Conectar / gestionar" : gdrive.configured && isAdmin ? "Ver e instalar" : "Ver detalles"} <ArrowRight size={13} />
                    </Link>
                  ) : mod.id === "chatgpt" || mod.id === "claude" || mod.id === "gemini" ? (
                    <Link
                      href={`/${tenantSlug}/settings/modules/${mod.id}`}
                      className={cn(
                        "inline-flex h-7 items-center gap-1 rounded-md px-2.5 text-[0.8rem] font-medium",
                        isInstalled ? "border border-border/60 hover:bg-muted" : "bg-[#2f6bff] text-white hover:bg-[#1a55e8]"
                      )}
                    >
                      {isInstalled ? "Conectar / gestionar" : isAdmin ? "Ver e instalar" : "Ver detalles"} <ArrowRight size={13} />
                    </Link>
                  ) : mod.id === "esign" ? (
                    !esign.configured ? (
                      <Button variant="outline" size="sm" disabled>
                        No disponible
                      </Button>
                    ) : isAdmin ? (
                      <Link
                        href={esignSettings}
                        className={cn(
                          "inline-flex h-7 items-center gap-1 rounded-md px-2.5 text-[0.8rem] font-medium",
                          isInstalled ? "border border-border/60 hover:bg-muted" : "bg-[#2f6bff] text-white hover:bg-[#1a55e8]"
                        )}
                      >
                        {isInstalled ? "Gestionar" : "Activar"} <ArrowRight size={13} />
                      </Link>
                    ) : (
                      <span className="text-xs text-muted-foreground">{isInstalled ? "Disponible en los presupuestos" : "Solo administradores pueden activarlo"}</span>
                    )
                  ) : isInstalled ? (
                    <div className="flex items-center gap-2">
                      {isAdmin && (
                        <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-red-600 dark:hover:text-red-400" disabled={busy === mod.id} onClick={() => toggle(mod)}>
                          Desinstalar
                        </Button>
                      )}
                      <Link
                        href={`/${tenantSlug}/billing`}
                        className="inline-flex h-7 items-center gap-1 rounded-md bg-[#2f6bff] px-2.5 text-[0.8rem] font-medium text-white hover:bg-[#1a55e8]"
                      >
                        Abrir <ArrowRight size={13} />
                      </Link>
                    </div>
                  ) : isAdmin ? (
                    <Button size="sm" className="gap-1 bg-[#2f6bff] text-white shadow-sm hover:bg-[#1a55e8]" disabled={busy === mod.id} onClick={() => toggle(mod)}>
                      {busy === mod.id ? "Instalando…" : "Instalar"} <Plus size={14} />
                    </Button>
                  ) : (
                    <span className="text-xs text-muted-foreground">Solo administradores pueden instalar</span>
                  )}
                </div>
              </div>
            );
          })
        ) : (
          <div className="col-span-full flex flex-col items-center justify-center rounded-xl border border-dashed border-border/60 bg-muted/20 p-12 text-center">
            <Search className="mb-4 h-10 w-10 text-muted-foreground/50" />
            <h3 className="text-lg font-medium">No se encontraron módulos</h3>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              No hemos encontrado ningún módulo que coincida con «{searchTerm}» en la categoría {activeCategory}.
            </p>
            <Button
              variant="outline"
              className="mt-6"
              onClick={() => {
                setSearchTerm("");
                setActiveCategory("Todos");
              }}
            >
              Limpiar filtros
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
