import "server-only";
import crypto from "crypto";
import { unstable_cache } from "next/cache";
import { listCmsRows } from "../db";
import { defaults, type Content } from "./defaults";
import { mergeValue } from "./merge";

export type Cms = { c: Content; hidden: Record<string, boolean>; edited: Record<string, string> };

async function load(): Promise<Cms> {
  const rows = await listCmsRows();
  const c = structuredClone(defaults) as Content;
  const hidden: Record<string, boolean> = {};
  const edited: Record<string, string> = {};
  for (const r of rows) {
    const [page, section] = r.key.split(".");
    const pageObj = (c as Record<string, Record<string, unknown>>)[page];
    if (!pageObj || !(section in pageObj)) continue;
    pageObj[section] = mergeValue((defaults as Record<string, Record<string, unknown>>)[page][section], r.value);
    if (r.hidden) hidden[r.key] = true;
    edited[r.key] = r.updated_at;
  }
  return { c, hidden, edited };
}

// The key changes whenever the default content changes, so a new release never serves old cached content.
const version = crypto.createHash("sha1").update(JSON.stringify(defaults)).digest("hex").slice(0, 12);
const cached = unstable_cache(load, ["angelcheck-cms", version], { tags: ["cms"] });

/** All website content (defaults + saved edits). Cached until the CMS saves. */
export async function getCms(): Promise<Cms> {
  try {
    return await cached();
  } catch {
    return load();
  }
}

export async function getContent(): Promise<Content> {
  return (await getCms()).c;
}

/** Is a section switched on? */
export function visible(cms: Cms, key: string) {
  return !cms.hidden[key];
}

/** Page <title> and description from the CMS, falling back to the given values. */
export async function pageMeta(page: keyof Content, fallback?: { title?: string; description?: string }) {
  const c = await getContent();
  const meta = (c[page] as { meta?: { title: string; description: string; shareImage?: string } }).meta;
  const title = meta?.title || fallback?.title || undefined;
  const description = meta?.description || fallback?.description || c.settings.seo.description;
  const image = meta?.shareImage || c.settings.seo.shareImage;
  return {
    title,
    description,
    // Shown when the page is shared on social media or in messages.
    openGraph: {
      type: "website" as const,
      siteName: c.settings.brand.name,
      locale: "en_GB",
      title: title ? `${title} | ${c.settings.seo.titleSuffix || c.settings.brand.name}` : c.settings.seo.siteTitle,
      description,
      images: image ? [{ url: image, alt: c.settings.brand.name }] : undefined,
    },
  };
}
