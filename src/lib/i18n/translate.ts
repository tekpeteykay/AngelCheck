import { fill } from "../cms/merge";
import type { Lang } from "./config";

/** English text → the same text in another language. English itself needs no dictionary. */
export type Dictionary = Record<string, string>;
export type Vars = Record<string, string | number>;
/** Turns English text into the reader's language. `lang` says which one that is, for dates and lists. */
export type T = ((english: string, vars?: Vars) => string) & { readonly lang: Lang };

/** French drops a letter before a vowel: "de Amara" is written "d’Amara". */
const elide = (text: string, vars: Vars) => text.replace(/\b([dD]|[qQ]u)e (?=\{(\w+)\})/g, (whole, start, k) => (/^[aeiouyâàäéèêëîïôöûü]/i.test(String(vars[k] ?? "")) ? `${start}’` : whole));

/** Text with no translation yet (for example, just edited in the CMS) stays in English. */
export function makeT(dict: Dictionary, lang: Lang): T {
  const t = (english: string, vars?: Vars) => {
    const text = Object.hasOwn(dict, english) ? dict[english] : english;
    return vars ? fill(lang === "fr" ? elide(text, vars) : text, vars) : text;
  };
  return Object.assign(t, { lang });
}

/** For places that are always in English, such as the office's screens. */
export const inEnglish = makeT({}, "en");

/** Marks English words in a list that are translated later, where they are shown. `npm run check:words` looks for it. */
export const say = (english: string) => english;

/** Translates every piece of text inside CMS content. Links, image paths and settings have no translation, so they pass through. */
export function translateDeep<V>(value: V, t: T): V {
  if (typeof value === "string") return t(value) as V;
  if (Array.isArray(value)) return value.map((v) => translateDeep(v, t)) as V;
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, translateDeep(v, t)])) as V;
  return value;
}

/** For a phrase used inside a longer sentence: "Tomorrow" becomes "tomorrow". German keeps its capitals. */
export const inside = (text: string, t: T) => (t.lang === "de" ? text : text.charAt(0).toLocaleLowerCase(t.lang) + text.slice(1));

/** Short facts side by side: "14:30, 1 hour, Dudley". */
export const listed = (parts: string[], t: T) => parts.filter(Boolean).join(t.lang === "ar" ? "، " : t.lang === "zh" ? "，" : ", ");
