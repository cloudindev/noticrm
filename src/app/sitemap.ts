import type { MetadataRoute } from "next";
import { articleHref, categoryHref, getArticles, getCategories } from "@/features/help/registry";

const SITE_URL = "https://www.noticrm.com";

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  return [
    { url: SITE_URL, lastModified, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/register`, lastModified, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE_URL}/login`, lastModified, changeFrequency: "yearly", priority: 0.5 },
    { url: `${SITE_URL}/terms`, lastModified, changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE_URL}/privacy`, lastModified, changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE_URL}/ayuda`, lastModified, changeFrequency: "weekly", priority: 0.7 },
    { url: `${SITE_URL}/contacto`, lastModified, changeFrequency: "yearly", priority: 0.5 },
    { url: `${SITE_URL}/funcionalidades`, lastModified, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE_URL}/crm-con-ia`, lastModified, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE_URL}/facturacion`, lastModified, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE_URL}/firma-electronica`, lastModified, changeFrequency: "monthly", priority: 0.8 },
    ...getCategories().map((c) => ({ url: `${SITE_URL}${categoryHref(c)}`, lastModified, changeFrequency: "monthly" as const, priority: 0.5 })),
    ...getArticles().map((a) => ({ url: `${SITE_URL}${articleHref(a)}`, lastModified, changeFrequency: "monthly" as const, priority: 0.6 })),
  ];
}
