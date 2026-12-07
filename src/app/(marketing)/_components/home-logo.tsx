"use client";

import { usePathname } from "next/navigation";
import { NotiLogo } from "@/features/auth/components/auth-ui";

/** Header logo: on the landing it scrolls back to the top instead of re-navigating. */
export function HomeLogo() {
  const pathname = usePathname();

  return (
    <NotiLogo
      onClick={(e) => {
        if (pathname !== "/") return;
        e.preventDefault();
        const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
        if (window.location.hash) history.replaceState(null, "", "/");
      }}
    />
  );
}
