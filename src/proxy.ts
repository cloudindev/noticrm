import { NextResponse } from "next/server";
import NextAuth from "next-auth";
import { authConfig } from "@/lib/auth.config";

const { auth } = NextAuth(authConfig);

export default auth((req) => {
  const { pathname } = req.nextUrl;
  const url = req.nextUrl.clone();

  // Bypass logic for public static paths and auth routes
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api/") ||
    pathname.startsWith("/.well-known/") ||
    pathname.startsWith("/login") ||
    pathname.startsWith("/register") ||
    pathname.startsWith("/forgot-password") ||
    pathname === "/reset-password" ||
    pathname === "/invite" ||
    pathname === "/terms" ||
    pathname === "/privacy" ||
    pathname === "/ayuda" ||
    pathname === "/contacto" ||
    pathname === "/funcionalidades" ||
    pathname === "/crm-con-ia" ||
    pathname === "/facturacion" ||
    pathname === "/firma-electronica" ||
    pathname.startsWith("/ayuda/") ||
    pathname === "/sitemap.xml" ||
    pathname === "/robots.txt" ||
    pathname.startsWith("/opengraph-image") ||
    pathname.startsWith("/icon.svg") ||
    pathname.startsWith("/fonts/") ||
    pathname === "/"
  ) {
    return NextResponse.next();
  }

  // Auth is provided by the wrapper
  const isAuthenticated = !!req.auth;

  if (!isAuthenticated) {
    // Send the user back where they were going after signing in.
    const login = new URL("/login", req.nextUrl.origin);
    if (pathname !== "/app") login.searchParams.set("callbackUrl", `${pathname}${req.nextUrl.search}`);
    return NextResponse.redirect(login);
  }

  // "/app" is a generic entry point: /onboarding resolves the user's workspaces
  // from the database and redirects to the right home (or shows the wizard).
  if (pathname === "/app") {
    url.pathname = "/onboarding";
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
});

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
