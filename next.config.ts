import type { NextConfig } from "next";
import withSerwistInit from "@serwist/next";

const withSerwist = withSerwistInit({
  swSrc: "src/app/sw/sw.ts",
  swDest: "public/sw.js",
  disable: process.env.NODE_ENV !== "production",
});

// Enforced since 2026-12-05: report-only was clean across /, /plan, /mapa,
// event, venue, login and legal pages. `unsafe-inline` is still needed for
// Next's bootstrap scripts; `unsafe-eval` is not, so it stays out.
const csp = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "frame-src 'none'",
  "form-action 'self'",
  "script-src 'self' 'unsafe-inline' https://va.vercel-scripts.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self' https://vitals.vercel-insights.com https://*.vercel-insights.com",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "media-src 'self' https:",
].join("; ");

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(self), payment=(), usb=()",
  },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  { key: "Content-Security-Policy", value: csp },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  turbopack: {},
  // Next streams metadata after <head> for normal user agents, which leaves
  // <title>/<meta description> in <body>. Googlebot is not in Next's default
  // html-limited list, so event and venue descriptions could be ignored.
  // Blocking the metadata render puts them in <head> for every request; the
  // pages are dynamic anyway, so this costs one query before the shell flushes.
  htmlLimitedBots: /.*/,
  images: {
    deviceSizes: [320, 420, 768, 1024, 1440],
    imageSizes: [64, 96, 128, 192, 256],
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      { protocol: "https", hostname: "image.tmdb.org" },
      { protocol: "https", hostname: "pik.poznan.pl" },
      { protocol: "https", hostname: "mnp.art.pl" },
    ],
  },
  async headers() {
    const privatePages = [
      "/profil",
      "/lista",
      "/settings",
      "/settings/:path*",
      "/onboarding",
      "/onboarding/:path*",
      "/user/:path*",
    ];

    return [
      { source: "/(.*)", headers: securityHeaders },
      // Keep authenticated screens out of the index even if a link leaks.
      // These routes stay crawlable on purpose: a robots.txt disallow would
      // prevent Google from ever seeing the noindex directive.
      ...privatePages.map((source) => ({
        source,
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      })),
    ];
  },
};

export default withSerwist(nextConfig);
