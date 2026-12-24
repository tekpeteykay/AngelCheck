import "server-only";
import type { Lang } from "./config";
import type { Dictionary } from "./translate";

/**
 * Each language file has two lists, both keyed by the English text:
 * "ui" for words written in the code (also sent to the browser), "content" for text that comes from the CMS and plans.
 */
type LanguageFile = { ui: Dictionary; content: Dictionary };

const load: Record<Exclude<Lang, "en">, () => Promise<{ default: LanguageFile }>> = {
  fr: () => import("./fr.json"),
  es: () => import("./es.json"),
  de: () => import("./de.json"),
  pt: () => import("./pt.json"),
  ar: () => import("./ar.json"),
  zh: () => import("./zh.json"),
};

export async function dictionary(lang: Lang): Promise<LanguageFile> {
  return lang === "en" ? { ui: {}, content: {} } : (await load[lang]()).default;
}
