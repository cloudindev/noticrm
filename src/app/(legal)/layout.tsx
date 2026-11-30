import React from "react";
import Link from "next/link";
import { NotiLogo } from "@/features/auth/components/auth-ui";

export default function LegalLayout({ children }: { children: React.ReactNode }) {
  const year = new Date().getFullYear();
  const navLink =
    "rounded-md px-2.5 py-1.5 text-[13px] font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/40";

  return (
    <div className="flex min-h-svh flex-col bg-background">
      <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 w-full max-w-[1080px] items-center justify-between px-5 sm:px-8">
          <NotiLogo />
          <nav className="flex items-center gap-1">
            <Link href="/login" className={navLink}>
              Iniciar sesión
            </Link>
            <Link
              href="/register"
              className="ml-1 hidden rounded-lg bg-[#2f6bff] px-3 py-1.5 text-[13px] font-medium text-white outline-none hover:bg-[#1f5af0] focus-visible:ring-3 focus-visible:ring-[#2f6bff]/30 sm:inline-flex"
            >
              Prueba gratis
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-border">
        <div className="mx-auto flex w-full max-w-[1080px] flex-col-reverse items-center gap-2 px-5 py-6 text-[12px] text-muted-foreground sm:flex-row sm:justify-between sm:px-8">
          <span>© {year} NotiCRM</span>
          <nav aria-label="Legal" className="flex items-center gap-4">
            <Link href="/terms" className="hover:text-foreground">
              Términos de servicio
            </Link>
            <Link href="/privacy" className="hover:text-foreground">
              Política de privacidad
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
