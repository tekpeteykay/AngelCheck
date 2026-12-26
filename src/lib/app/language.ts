import "server-only";
import { cache } from "react";
import { appWords } from "../i18n/app";
import { defaultLang, type Lang } from "../i18n/config";
import { dictionary } from "../i18n/dictionaries";
import { inEnglish, makeT, type T } from "../i18n/translate";
import type { AppUser } from "./store";

/**
 * Which language someone gets their messages in: the one they chose, or the one their phone last showed.
 * The office and organisations are always in English.
 */
export const langOf = (u: Pick<AppUser, "role" | "prefs">): Lang => (u.role === "office" || u.role === "org" ? defaultLang : (u.prefs.lang ?? u.prefs.shown ?? defaultLang));

/** The app's words in a language. Plan names and prices come from the website's own translations. */
export const tFor = cache(async (lang: Lang): Promise<T> => {
  if (lang === defaultLang) return inEnglish;
  const [{ content }, words] = await Promise.all([dictionary(lang), appWords(lang)]);
  return makeT({ ...content, ...words }, lang);
});
