import type { MetadataRoute } from "next";
import { getCms } from "@/lib/cms";
import { languages, localePath } from "@/lib/i18n/config";

// Built from the CMS, so services and legal pages added in /admin are listed for Google too.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000")).replace(/\/$/, "");
  const { c, edited } = await getCms();
  const fixed = ["", "/about", "/how-it-works", "/services", "/welfare-checks", "/plans", "/international-families", "/organisations", "/technology", "/trust-and-safeguarding", "/careers", "/faqs", "/stay-safe", "/contact", "/arrange-a-visit", "/book"];
  const services = c.shared.services.map((s) => s.href.split(/[?#]/)[0]).filter((h) => h.startsWith("/services/"));
  const legal = c.legal.pages.items.filter((p) => p.slug).map((p) => `/legal/${p.slug}`);
  const latest = Object.values(edited).sort().pop();
  const lastModified = latest ? new Date(latest) : new Date();
  return [...new Set([...fixed, ...services, ...legal])].map((p) => ({ url: `${base}${p}`, lastModified, changeFrequency: "monthly", priority: p === "" ? 1 : 0.7, alternates: { languages: Object.fromEntries(languages.map((l) => [l.code, `${base}${localePath(p || "/", l.code).replace(/^\/$/, "")}`])) } }));
}
