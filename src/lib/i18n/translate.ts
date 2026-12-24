import { fill } from "../cms/merge";

/** English text → the same text in another language. English itself needs no dictionary. */
export type Dictionary = Record<string, string>;
export type T = (english: string, vars?: Record<string, string | number>) => string;

/** Text with no translation yet (for example, just edited in the CMS) stays in English. */
export function makeT(dict: Dictionary): T {
  return (english, vars) => {
    const text = Object.hasOwn(dict, english) ? dict[english] : english;
    return vars ? fill(text, vars) : text;
  };
}

/** Translates every piece of text inside CMS content. Links, image paths and settings have no translation, so they pass through. */
export function translateDeep<V>(value: V, t: T): V {
  if (typeof value === "string") return t(value) as V;
  if (Array.isArray(value)) return value.map((v) => translateDeep(v, t)) as V;
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, translateDeep(v, t)])) as V;
  return value;
}
