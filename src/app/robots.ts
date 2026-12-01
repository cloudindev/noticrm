import type { MetadataRoute } from "next";

const SITE_URL = "https://www.noticrm.com";

/** Sections of every workspace (the app lives at /{tenantSlug}/...). */
const WORKSPACE_SECTIONS = ["home", "companies", "people", "leads", "tasks", "emails", "reports", "billing", "marketplace", "settings"];

/*
 * Public pages stay crawlable; the authenticated app, auth flows with tokens and the
 * API are excluded. Workspace URLs start with a dynamic slug, hence the wildcards.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/api/",
        "/app",
        "/onboarding",
        "/invite",
        "/reset-password",
        "/signout",
        ...WORKSPACE_SECTIONS.map((s) => `/*/${s}`),
      ],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
