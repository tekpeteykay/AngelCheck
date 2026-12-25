import type { Lang } from "../config";
import type { Dictionary } from "../translate";

// The app's own words, one file for each language, keyed by the English text. `npm run check:words` finds any that are missing.
const load: Record<Exclude<Lang, "en">, () => Promise<{ default: Dictionary }>> = {
  fr: () => import("./fr.json"),
  es: () => import("./es.json"),
  de: () => import("./de.json"),
  pt: () => import("./pt.json"),
  ar: () => import("./ar.json"),
  zh: () => import("./zh.json"),
};

const kept = new Map<Lang, Promise<Dictionary>>();
/** Loaded once for each language and then kept, so asking again gives the same promise. */
export function appWords(lang: Lang): Promise<Dictionary> {
  if (!kept.has(lang)) {
    const words = lang === "en" ? Promise.resolve({}) : load[lang]().then((m) => m.default);
    // A phone that lost its signal can try again.
    words.catch(() => kept.delete(lang));
    kept.set(lang, words);
  }
  return kept.get(lang)!;
}
