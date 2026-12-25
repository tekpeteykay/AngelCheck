// The languages visitors can choose in the top menu. English lives at /about, the others at /fr/about.
// To add one: add it here, then add src/lib/i18n/<code>.json and list it in dictionaries.ts.

export const languages = [
  { code: "en", flag: "GB", name: "English", locale: "en-GB", stripe: "en-GB" },
  { code: "fr", flag: "FR", name: "Français", locale: "fr-FR", stripe: "fr" },
  { code: "es", flag: "ES", name: "Español", locale: "es-ES", stripe: "es" },
  { code: "de", flag: "DE", name: "Deutsch", locale: "de-DE", stripe: "de" },
  { code: "pt", flag: "PT", name: "Português", locale: "pt-PT", stripe: "pt" },
  { code: "ar", flag: "SA", name: "العربية", locale: "ar", stripe: "auto" }, // Stripe's page has no Arabic
  { code: "zh", flag: "CN", name: "中文", locale: "zh-CN", stripe: "zh" },
] as const;

export type Lang = (typeof languages)[number]["code"];
export const defaultLang: Lang = "en";
/** Remembers the visitor's choice. Read by the redirects in next.config.ts. */
export const LANG_COOKIE = "ac_lang";

export function isLang(v: unknown): v is Lang {
  return languages.some((l) => l.code === v);
}

export function language(code: Lang) {
  return languages.find((l) => l.code === code)!;
}

/** For dates and lists. Arabic keeps the digits used everywhere else in the app and site. */
export const dateLocale = (code: Lang) => (code === "ar" ? "ar-u-nu-latn" : language(code).locale);

export const isRtl = (code: Lang) => code === "ar";

const PREFIX = new RegExp(`^/(${languages.map((l) => l.code).join("|")})(?=[/?#]|$)`);

/** "/fr/about" → "/about". English pages are built as /en/… inside the app, so that goes too. */
export function stripLang(path: string) {
  const p = path.replace(PREFIX, "");
  return p.startsWith("/") ? p : `/${p}`;
}

/** A page's address in a language: "/about" → "/fr/about". Other links are left as they are. */
export function localePath(href: string, lang: Lang) {
  if (!href.startsWith("/") || href.startsWith("//") || /^\/(api|admin|connect)(\/|$)|^\/billing\/./.test(href)) return href;
  const path = stripLang(href);
  return lang === defaultLang ? path : `/${lang}${path.replace(/^\/(?=[?#]|$)/, "")}`;
}
