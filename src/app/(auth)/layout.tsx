import React from "react";
import Link from "next/link";
import { NotiLogo } from "@/features/auth/components/auth-ui";
import { AuthShowcase } from "@/features/auth/components/auth-showcase";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  const year = new Date().getFullYear();

  return (
    <div className="grid min-h-svh bg-background lg:grid-cols-[minmax(460px,1fr)_minmax(0,1.08fr)]">
      {/* Form column */}
      <div className="flex min-h-svh flex-col px-5 py-5 sm:px-10 sm:py-7">
        <header className="flex items-center">
          <NotiLogo />
        </header>

        <main className="flex flex-1 items-start justify-center pt-12 pb-10 sm:items-center sm:py-12">
          <div className="w-full max-w-[380px]">{children}</div>
        </main>

        <footer className="flex flex-col-reverse items-center gap-2 text-[12px] text-muted-foreground sm:flex-row sm:justify-between">
          <span>© {year} NotiCRM</span>
          <nav aria-label="Legal" className="flex items-center gap-4">
            <Link href="/terms" className="outline-none hover:text-foreground focus-visible:text-foreground focus-visible:underline">
              Términos
            </Link>
            <Link href="/privacy" className="outline-none hover:text-foreground focus-visible:text-foreground focus-visible:underline">
              Privacidad
            </Link>
          </nav>
        </footer>
      </div>

      {/* Product panel */}
      <aside className="sticky top-0 hidden h-svh border-l border-border bg-[#f7f8fa] lg:block dark:bg-muted/20">
        <AuthShowcase />
      </aside>
    </div>
  );
}
