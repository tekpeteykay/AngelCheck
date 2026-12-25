"use client";

import { usePathname } from "next/navigation";
import { createContext, useContext, useMemo, type ReactNode } from "react";
import { defaultLang, stripLang, type Lang } from "@/lib/i18n/config";
import { inEnglish, makeT, type Dictionary, type T } from "@/lib/i18n/translate";

const Ctx = createContext<{ lang: Lang; t: T }>({ lang: defaultLang, t: inEnglish });

/** Gives client components the page's language. Outside it (the admin area) everything is English. */
export function LanguageProvider({ lang, dictionary, children }: { lang: Lang; dictionary: Dictionary; children: ReactNode }) {
  const value = useMemo(() => ({ lang, t: makeT(dictionary, lang) }), [lang, dictionary]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useLang = () => useContext(Ctx).lang;
export const useT = () => useContext(Ctx).t;

/** The page's address without its language: "/about" on both /about and /fr/about. */
export function useSitePath() {
  return stripLang(usePathname() || "/");
}
