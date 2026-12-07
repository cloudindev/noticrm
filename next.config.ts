import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";
const isPreview = process.env.VERCEL_ENV === "preview";

/**
 * Content Security Policy.
 *
 * Pragmatic (no nonce): Next.js streams inline bootstrap scripts (self.__next_f.push) and
 * next-themes injects one, so script-src needs 'unsafe-inline' unless a per-request nonce is
 * added in src/proxy.ts (which would also force every page, marketing included, to render
 * dynamically). Everything else is locked down: no third-party scripts, no plugins, no <base>
 * hijacking, forms only post to this origin, XHR/fetch only to this origin (+ the Clearbit
 * company autocomplete), and the app can't be framed by other sites (clickjacking).
 *
 * img-src allows any https: company logos are arbitrary URLs (Google favicons, icon.horse,
 * the S3 public endpoint, user-entered logo/cover URLs).
 * Stripe Embedded Checkout (NotiCRM's subscription and DocuFirma's plan/packs, shown in a modal)
 * needs Stripe.js and its iframes: js.stripe.com / *.js.stripe.com (script + frames),
 * checkout.stripe.com (embedded checkout frame + API), hooks.stripe.com (3DS / redirect-based
 * methods) and api.stripe.com + merchant-ui-api.stripe.com (Stripe.js XHR), per
 * https://docs.stripe.com/security/guide#content-security-policy. Stripe's hosted pages, the
 * customer portal and DocuFirma remain top-level navigations, which CSP does not restrict.
 */
const stripeScript = "https://js.stripe.com https://*.js.stripe.com";
const stripeFrames = "https://js.stripe.com https://*.js.stripe.com https://checkout.stripe.com https://hooks.stripe.com";
const stripeConnect = "https://api.stripe.com https://checkout.stripe.com https://merchant-ui-api.stripe.com";
// Google Drive module: the Google Picker (apis.google.com loader, picker iframes on docs.google.com).
const googleScript = "https://apis.google.com";
const googleFrames = "https://docs.google.com https://drive.google.com https://content.googleapis.com https://accounts.google.com";
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' ${stripeScript} ${googleScript}${isDev ? " 'unsafe-eval'" : ""}${isPreview ? " https://vercel.live" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  `connect-src 'self' https://autocomplete.clearbit.com ${stripeConnect}${isDev ? " ws: wss:" : ""}${isPreview ? " https://vercel.live wss://ws-us3.pusher.com" : ""}`,
  "media-src 'self' data: blob:",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  `frame-src 'self' ${stripeFrames} ${googleFrames}${isPreview ? " https://vercel.live" : ""}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  {
    key: "Permissions-Policy",
    value:
      'camera=(), microphone=(), geolocation=(), payment=(self "https://js.stripe.com" "https://checkout.stripe.com"), usb=(), serial=(), bluetooth=(), hid=(), browsing-topics=()',
  },
  // Popups we open (print view, DocuFirma signing page) keep working; cross-origin openers can't reach us.
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  // Browsers ignore HSTS over plain HTTP, but keep localhost clean anyway.
  ...(isDev ? [] : [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }]),
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  experimental: {
    serverActions: {
      // Opportunity documents are uploaded through a Server Action (max 4 MB per file, checked
      // there; Vercel itself caps request bodies at 4.5 MB). The default limit is 1 MB.
      bodySizeLimit: "5mb",
    },
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      {
        // CSP for HTML documents only. Excluded: API routes (JSON/files) and the PDF route
        // (/{tenant}/billing/{id}/pdf), so browsers' built-in PDF viewers aren't affected by
        // object-src/sandbox rules on the PDF response itself.
        source: "/:path((?!api/|_next/static/|_next/image|.*/pdf$).*)",
        headers: [{ key: "Content-Security-Policy", value: csp }],
      },
    ];
  },
};

export default nextConfig;
