"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft, Search, User, Mail, CreditCard, Building, Users, Sparkles, Blocks, PenLine, Webhook, Shapes, MessageCircle, HardDrive, FolderOpen, FileText } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** Lowercase without accents, so "suscripcion" finds "Suscripción". */
const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

type NavLink = { href: string; label: string; icon: React.ElementType; keywords: string };

export function SettingsSidebar({
  tenantSlug,
  isAdmin = false,
  modules = { esign: false, cf7: false, chatgpt: false, claude: false, gemini: false, gdrive: false },
}: {
  tenantSlug: string;
  isAdmin?: boolean;
  /** Active modules: only those get a settings link. */
  modules?: { esign: boolean; cf7: boolean; chatgpt: boolean; claude: boolean; gemini: boolean; gdrive: boolean };
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [searchQuery, setSearchQuery] = React.useState("");
  const mobileNavRef = React.useRef<HTMLElement>(null);

  // Mobile tabs overflow horizontally: keep the current page's tab visible.
  React.useEffect(() => {
    const nav = mobileNavRef.current;
    const active = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!nav || !active) return;
    const navBox = nav.getBoundingClientRect();
    const box = active.getBoundingClientRect();
    nav.scrollLeft += box.left - navBox.left - (navBox.width - box.width) / 2;
  }, [pathname]);
  const base = `/${tenantSlug}/settings`;

  const groups: { title: string; links: NavLink[] }[] = [
    {
      title: "Personal",
      links: [
        { href: `${base}/profile`, label: "Perfil", icon: User, keywords: "perfil nombre email foto avatar contraseña password" },
        { href: `${base}/emails`, label: "Cuentas de email", icon: Mail, keywords: "cuentas email correo gmail outlook sincronizar buzón" },
      ],
    },
    {
      title: "Espacio de trabajo",
      links: [
        { href: `${base}/general`, label: "General", icon: Building, keywords: "general nombre logo exportar datos csv eliminar espacio zona de peligro" },
        { href: `${base}/members`, label: "Miembros", icon: Users, keywords: "miembros roles permisos invitar equipo usuarios" },
        { href: `${base}/company-types`, label: "Tipos de empresa", icon: Shapes, keywords: "tipos de empresa categorías subcategorías subtipos clientes proveedores marcas clasificar etiquetas" },
        { href: `${base}/ai`, label: "Inteligencia artificial", icon: Sparkles, keywords: "inteligencia artificial ia ai api key claude chatgpt gemini modelo" },
        { href: `${base}/billing`, label: "Suscripción", icon: CreditCard, keywords: "suscripción plan planes precio prueba pago tarjeta stripe usuarios asientos facturas cancelar activar upgrade" },
        { href: `${base}/invoices`, label: "Facturas", icon: FileText, keywords: "facturas recibos pagos suscripción descargar pdf iva cloudin" },
      ],
    },
    {
      title: "Módulos",
      links: [
        ...(isAdmin ? [{ href: `${base}/modules`, label: "Módulos instalados", icon: Blocks, keywords: "módulos marketplace instalar facturación firma" }] : []),
        { href: `${base}/modules/docs`, label: "Gestor documental", icon: FolderOpen, keywords: "gestor documental documentos archivos espacio almacenamiento gb ampliar pack cuota límite" },
        ...(isAdmin && modules.esign
          ? [{ href: `${base}/modules/docufirma`, label: "Firma electrónica", icon: PenLine, keywords: "firma electrónica docufirma firmar presupuestos sms plan pro packs" }]
          : []),
        ...(isAdmin && modules.cf7
          ? [{ href: `${base}/modules/cf7`, label: "Formularios CF7", icon: Webhook, keywords: "formularios web wordpress contact form 7 cf7 webhook leads prospectos origen web" }]
          : []),
        ...(modules.chatgpt ? [{ href: `${base}/modules/chatgpt`, label: "ChatGPT", icon: MessageCircle, keywords: "chatgpt openai conectar app mcp integración asistente" }] : []),
        ...(modules.claude ? [{ href: `${base}/modules/claude`, label: "Claude", icon: MessageCircle, keywords: "claude anthropic conector conectar app mcp integración asistente" }] : []),
        ...(modules.gemini ? [{ href: `${base}/modules/gemini`, label: "Gemini", icon: MessageCircle, keywords: "gemini google cli conectar app mcp integración asistente" }] : []),
        ...(modules.gdrive ? [{ href: `${base}/modules/gdrive`, label: "Google Drive", icon: HardDrive, keywords: "google drive archivos carpetas documentos conectar" }] : []),
      ],
    },
  ];

  const q = fold(searchQuery.trim());
  const filtered = groups
    .map((g) => ({ ...g, links: q ? g.links.filter((l) => fold(`${l.label} ${l.keywords}`).includes(q)) : g.links }))
    .filter((g) => g.links.length > 0);
  const allLinks = groups.flatMap((g) => g.links);

  const backLink = (
    <Link
      href={`/${tenantSlug}/home`}
      className="flex items-center gap-2 rounded-md px-2 py-1 -mx-2 text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
    >
      <ArrowLeft size={15} />
      Volver
    </Link>
  );

  return (
    <>
      {/* Mobile: back link + horizontal tabs */}
      <div className="md:hidden shrink-0 border-b border-border/40 bg-[#fafafa] dark:bg-[#0a0a0a]">
        <div className="flex h-12 items-center justify-between px-4">
          {backLink}
          <span className="text-sm font-semibold">Ajustes</span>
        </div>
        <nav ref={mobileNavRef} aria-label="Ajustes" className="flex gap-1 overflow-x-auto px-3 pb-2 [scrollbar-width:none]">
          {allLinks.map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "whitespace-nowrap rounded-md px-2.5 py-1 text-[13px] transition-colors",
                  active ? "bg-black/5 dark:bg-white/10 font-medium text-foreground" : "text-muted-foreground"
                )}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Desktop sidebar */}
      <aside className="hidden md:flex w-[260px] lg:w-[280px] h-full border-r border-border/40 bg-[#fafafa] dark:bg-[#0a0a0a] flex-col shrink-0">
        <div className="flex h-14 items-center justify-between px-4 border-b border-border/40 shrink-0">
          {backLink}
          <span className="text-xs font-semibold text-muted-foreground">Ajustes</span>
        </div>

        <div className="p-4 shrink-0">
          <div className="relative">
            <Search className="absolute left-2.5 top-2 h-4 w-4 text-muted-foreground" />
            <Input
              type="search"
              placeholder="Buscar ajustes..."
              aria-label="Buscar ajustes"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                // Enter opens the first match; Escape clears the search.
                if (e.key === "Enter" && q && filtered[0]) router.push(filtered[0].links[0].href);
                if (e.key === "Escape") setSearchQuery("");
              }}
              className="w-full bg-background pl-8 shadow-none h-8 text-xs border-border/60 rounded-md focus-visible:ring-1"
            />
          </div>
        </div>

        <div className="flex-1 overflow-auto py-2">
          {filtered.map((g, gi) => (
            <div key={g.title} className="px-4 mb-6">
              <h3 id={`settings-group-${gi}`} className="mb-2 text-xs font-semibold text-muted-foreground">{g.title}</h3>
              <nav aria-labelledby={`settings-group-${gi}`} className="flex flex-col gap-0.5">
                {g.links.map((link) => {
                  const active = pathname === link.href;
                  const Icon = link.icon;
                  return (
                    <Link
                      key={link.href}
                      href={link.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex items-center gap-2.5 rounded-md px-3 py-1.5 text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[#2f6bff]/40",
                        active
                          ? "bg-black/5 dark:bg-white/10 font-medium text-foreground"
                          : "text-muted-foreground hover:bg-black/5 dark:hover:bg-white/10 hover:text-foreground"
                      )}
                    >
                      <Icon size={15} className={active ? "text-foreground" : "text-muted-foreground"} />
                      {link.label}
                    </Link>
                  );
                })}
              </nav>
            </div>
          ))}

          {q && filtered.length === 0 && (
            <div role="status" className="px-4 text-center mt-4 text-sm text-muted-foreground">No se encontraron ajustes para «{searchQuery.trim()}»</div>
          )}
        </div>
      </aside>
    </>
  );
}
