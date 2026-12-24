import "server-only";
import crypto from "crypto";
import { unstable_cache } from "next/cache";
import { draftMode } from "next/headers";
import { listCmsDrafts, listCmsRows } from "../db";
import { defaults, type Content } from "./defaults";
import { mergeValue } from "./merge";

export type Cms = { c: Content; hidden: Record<string, boolean>; edited: Record<string, string> };

async function load(withDrafts = false): Promise<Cms> {
  const rows = await listCmsRows();
  if (withDrafts) {
    // Preview: unpublished drafts sit on top of what is live.
    for (const d of await listCmsDrafts()) {
      const i = rows.findIndex((r) => r.key === d.key);
      const row = { key: d.key, value: d.value, hidden: d.hidden, updated_by: d.saved_by, updated_at: d.saved_at };
      if (i >= 0) rows[i] = row;
      else rows.push(row);
    }
  }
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

// Publishing in the CMS refreshes this at once. The 5-minute limit also picks up changes made directly in the database.
// The key changes whenever the default content changes, so a new release never serves old cached content.
const version = crypto.createHash("sha1").update(JSON.stringify(defaults)).digest("hex").slice(0, 12);
const cached = unstable_cache(() => load(false), ["angelcheck-cms-v2", version], { tags: ["cms"], revalidate: 300 });

/** Only what is published, even while previewing drafts (the editor compares against this). */
export async function getLiveCms(): Promise<Cms> {
  try {
    return await cached();
  } catch {
    return load(false);
  }
}

/** True while an admin is previewing unpublished drafts. */
export async function previewingDrafts() {
  try {
    return (await draftMode()).isEnabled;
  } catch {
    return false; // outside a request (build time)
  }
}

/** All website content (defaults + published edits, plus drafts while previewing). Cached until the CMS publishes. */
export async function getCms(): Promise<Cms> {
  if (await previewingDrafts()) return load(true);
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
