import React from "react";
import Link from "next/link";
import { NotiLogo } from "@/features/auth/components/auth-ui";
import { HomeLogo } from "./_components/home-logo";
import { cn } from "@/lib/utils";
import { MobileNav } from "./_components/mobile-nav";
import { Container, primaryLink, textLink } from "./_components/ui";

// Landing sections are linked as "/#…" so they also work from other pages (e.g. /ayuda).
const NAV = [
  { href: "/funcionalidades", label: "Funcionalidades" },
  { href: "/crm-con-ia", label: "IA" },
  { href: "/facturacion", label: "Facturación" },
  { href: "/firma-electronica", label: "Firma electrónica" },
  { href: "/#precios", label: "Precios" },
  { href: "/ayuda", label: "Ayuda" },
];

const FOOTER_PRODUCT = [
  { href: "/funcionalidades", label: "Funcionalidades" },
  { href: "/crm-con-ia", label: "CRM con IA" },
  { href: "/facturacion", label: "Facturación" },
  { href: "/firma-electronica", label: "Firma electrónica" },
  { href: "/#modulos", label: "Módulos" },
  { href: "/#precios", label: "Precios" },
];

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  const year = new Date().getFullYear();

  return (
    <div className="flex min-h-svh flex-col bg-background">
      <a
        href="#contenido"
        className="sr-only z-[60] rounded-md bg-foreground px-3 py-2 text-[13px] font-medium text-background focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Saltar al contenido
      </a>

      <header className="sticky top-0 z-50 border-b border-border/80 bg-background/85 backdrop-blur-md supports-[backdrop-filter]:bg-background/75">
        <Container className="relative flex h-14 items-center gap-6 lg:gap-10">
          <HomeLogo />
          <nav aria-label="Principal" className="hidden md:block">
            <ul className="flex items-center gap-0.5">
              {NAV.map((l) => (
                <li key={l.href}>
                  <a
                    href={l.href}
                    className={cn(textLink, "rounded-md px-2.5 py-1.5 text-[14px] font-medium text-foreground/80 hover:bg-muted/70 lg:px-3")}
                  >
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <Link
              href="/login"
              className={cn(textLink, "hidden rounded-md px-3 py-1.5 text-[14px] font-medium text-foreground/80 hover:bg-muted/70 md:inline-flex")}
            >
              Iniciar sesión
            </Link>
            <Link href="/register" className={cn(primaryLink, "h-9 px-3.5 text-[13.5px]")}>
              Empieza gratis
            </Link>
            <MobileNav links={NAV} />
          </div>
        </Container>
      </header>

      <main id="contenido" className="flex-1">
        {children}
      </main>

      <footer className="border-t border-border bg-[#f7f8fa] dark:bg-muted/20">
        <Container className="grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div className="max-w-[300px]">
            <NotiLogo />
            <p className="mt-3 text-[13.5px] leading-relaxed text-muted-foreground">
              El CRM más sencillo con IA, ventas, presupuestos, facturas y firma electrónica en un solo lugar.
            </p>
          </div>
          <nav aria-label="Producto">
            <h2 className="text-[13px] font-semibold text-foreground">Producto</h2>
            <ul className="mt-3 space-y-2 text-[13.5px] text-muted-foreground">
              {FOOTER_PRODUCT.map((l) => (
                <li key={l.href}>
                  <a href={l.href} className={textLink}>
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <nav aria-label="Cuenta">
            <h2 className="text-[13px] font-semibold text-foreground">Cuenta</h2>
            <ul className="mt-3 space-y-2 text-[13.5px] text-muted-foreground">
              <li>
                <Link href="/register" className={textLink}>
                  Crear cuenta
                </Link>
              </li>
              <li>
                <Link href="/login" className={textLink}>
                  Iniciar sesión
                </Link>
              </li>
            </ul>
          </nav>
          <div>
            <h2 className="text-[13px] font-semibold text-foreground">Contacto y legal</h2>
            <ul className="mt-3 space-y-2 text-[13.5px] text-muted-foreground">
              <li>
                <Link href="/ayuda" className={textLink}>
                  Centro de ayuda
                </Link>
              </li>
              <li>
                <Link href="/contacto" className={textLink}>
                  Contacto
                </Link>
              </li>
              <li>
                <Link href="/terms" className={textLink}>
                  Términos del servicio
                </Link>
              </li>
              <li>
                <Link href="/privacy" className={textLink}>
                  Política de privacidad
                </Link>
              </li>
            </ul>
          </div>
        </Container>
        <div className="border-t border-border">
          <Container className="flex flex-col gap-2 py-5 text-[12.5px] text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
            <span>© {year} NotiCRM. Todos los derechos reservados.</span>
            <span>Datos alojados en la Unión Europea</span>
          </Container>
        </div>
      </footer>
    </div>
  );
}
