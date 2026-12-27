import type { NextConfig } from "next";
import { LANG_COOKIE, defaultLang, languages } from "./src/lib/i18n/config";

const dev = process.env.NODE_ENV !== "production";

// Browser security rules. If you add a new outside service (a chat widget, a map…), add its address here.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""} https://www.googletagmanager.com https://challenges.cloudflare.com`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://*.supabase.co https://images.pexels.com https://www.googletagmanager.com https://*.google-analytics.com",
  "font-src 'self' data:",
  "media-src 'self' blob: https://*.supabase.co",
  "connect-src 'self' https://api.postcodes.io https://*.supabase.co https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com https://challenges.cloudflare.com",
  "frame-src 'self' https://challenges.cloudflare.com",
  // The admin editor shows the site in a preview frame, so the site may frame itself (never others).
  "frame-ancestors 'self'",
  "form-action 'self' https://checkout.stripe.com https://billing.stripe.com",
  "base-uri 'self'",
  "object-src 'none'",
  ...(dev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
];

// Every public page address without a language in front: not the admin, the app (/connect), APIs, files or billing links.
const codes = languages.map((l) => l.code);
const page = `/:path((?!(?:${codes.join("|")}|admin|connect|api|_next)(?:/|$)|billing/.|.*\\.).+)`;
const others = codes.filter((c) => c !== defaultLang).join("|");

// The reports are PDFs drawn with these files, read from the disk.
const pdfFiles = ["./src/lib/app/fonts/*.ttf", "./public/brand/ac-logo-v2-light.png"];

const nextConfig: NextConfig = {
  // Lets phones and other computers on your home/office Wi-Fi open the dev site
  // (npm run dev -- -H 0.0.0.0, then http://192.168.x.x:3000). Development only.
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "172.*.*.*", "*.local"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      { protocol: "https", hostname: "*.supabase.co", pathname: "/storage/v1/object/public/**" },
      { protocol: "https", hostname: "images.pexels.com" },
    ],
  },
  experimental: {
    // Room for one resized photo per upload from the admin media library.
    serverActions: { bodySizeLimit: "4mb" },
  },
  poweredByHeader: false,
  serverExternalPackages: ["pdfkit"],
  outputFileTracingIncludes: { "/connect/org/download": pdfFiles, "/api/admin/report": pdfFiles, "/api/cron/*": pdfFiles, "/admin/automations": pdfFiles },
  async redirects() {
    // Someone who chose another language gets it again when they come back or follow an English link.
    const has = [{ type: "cookie" as const, key: LANG_COOKIE, value: `(?<lang>${others})` }];
    return [
      { source: "/", has, destination: "/:lang", permanent: false },
      { source: page, has, destination: "/:lang/:path", permanent: false },
      // English has no language in its address.
      { source: `/${defaultLang}`, destination: "/", permanent: true },
      { source: `/${defaultLang}/:path*`, destination: "/:path*", permanent: true },
    ];
  },
  async rewrites() {
    return [
      { source: "/", destination: `/${defaultLang}` },
      { source: page, destination: `/${defaultLang}/:path` },
    ];
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // The app asks where a visitor's phone is once, when they arrive at a visit. Nothing else on the site can.
      { source: "/connect/:path*", headers: [{ key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self), payment=(), usb=()" }] },
      { source: "/admin/:path*", headers: [{ key: "Cache-Control", value: "no-store" }, { key: "X-Robots-Tag", value: "noindex, nofollow" }] },
    ];
  },
};

export default nextConfig;
