import type { MetadataRoute } from "next";
import { legalPages } from "@/lib/legal";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000")).replace(/\/$/, "");
  const paths = [
    "",
    "/about",
    "/how-it-works",
    "/services",
    "/services/regular-wellbeing-visits",
    "/services/companionship",
    "/services/independent-living",
    "/welfare-checks",
    "/plans",
    "/international-families",
    "/organisations",
    "/technology",
    "/trust-and-safeguarding",
    "/careers",
    "/faqs",
    "/contact",
    "/arrange-a-visit",
    "/book",
    ...legalPages.map((p) => `/legal/${p.slug}`),
  ];
  return paths.map((p) => ({ url: `${base}${p}`, lastModified: new Date(), changeFrequency: "monthly", priority: p === "" ? 1 : 0.7 }));
}
