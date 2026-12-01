"use client";

import { usePathname } from "next/navigation";
import { ThemeProvider as NextThemesProvider, useTheme } from "next-themes";
import { Toaster } from "sonner";

const APP_SECTIONS = /^\/[^/]+\/(home|tasks|emails|companies|people|leads|reports|billing|settings|marketplace)(\/|$)/;

/** Dark mode is only for the signed-in app; landing, auth, onboarding and printable documents stay light. */
export function themeAllowed(pathname: string) {
  return APP_SECTIONS.test(pathname) && !/\/print(\/|$)|\/pdf(\/|$)/.test(pathname);
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? "/";
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="light"
      enableSystem
      disableTransitionOnChange
      storageKey="noticrm-theme"
      forcedTheme={themeAllowed(pathname) ? undefined : "light"}
    >
      {children}
      <ThemedToaster />
    </NextThemesProvider>
  );
}

function ThemedToaster() {
  const { resolvedTheme } = useTheme();
  return <Toaster theme={resolvedTheme === "dark" ? "dark" : "light"} />;
}
