import { lang as langParam } from "next/root-params";
import { cache } from "react";
import * as cms from "@/lib/cms";
import type { Content } from "@/lib/cms/defaults";
import { countries } from "@/lib/countries";
import { getPlan, getPlans } from "@/lib/db";
import type { Plan } from "@/lib/pricing";
import { publicPricing as englishPricing } from "@/lib/public-data";
import { defaultLang, isLang, languages, localePath, type Lang } from "./config";
import { dictionary } from "./dictionaries";
import { makeT, translateDeep, type Dictionary, type T } from "./translate";

// What the public pages use to get their content, in the language of the page being shown.
// The admin area, emails and API routes use @/lib/cms directly, which is always English.

export async function getLang(): Promise<Lang> {
  const v = await langParam();
  return isLang(v) ? v : defaultLang;
}

export const getT = cache(async (): Promise<T> => {
  const lang = await getLang();
  const { ui, content } = await dictionary(lang);
  return makeT({ ...ui, ...content }, lang);
});

/** Choices in the forms are sent to the team as they are written, so the form translates only what is shown. */
const wordLists = (o: Content["forms"]["options"]) => ({
  organisationTypes: o.organisationTypes,
  lastContact: o.lastContact,
  availability: o.availability,
  experience: o.experience,
  driving: o.driving,
});

export const getCms = cache(async (): Promise<cms.Cms> => {
  const english = await cms.getCms();
  if ((await getLang()) === defaultLang) return english;
  const c = translateDeep(english.c, await getT());
  c.forms.options = { ...c.forms.options, ...wordLists(english.c.forms.options) };
  return { ...english, c };
});

export async function getContent(): Promise<Content> {
  return (await getCms()).c;
}

/** The translations the browser needs: fixed interface text, form choices, thank-you messages and country names. */
export async function clientDictionary(): Promise<Dictionary> {
  const lang = await getLang();
  if (lang === defaultLang) return {};
  const [{ ui, content }, { forms }] = await Promise.all([dictionary(lang), cms.getContent()]);
  const out: Dictionary = { ...ui };
  for (const s of [...Object.values(forms.thanks), ...Object.values(wordLists(forms.options)).flat()]) if (content[s]) out[s] = content[s];
  const names = new Intl.DisplayNames([lang], { type: "region" });
  for (const c of countries) if (c.code !== "OTHER") out[c.name] = names.of(c.code) ?? c.name;
  return out;
}

const localPlan = (p: Plan, t: T): Plan => ({ ...p, name: t(p.name), summary: t(p.summary), allowance: t(p.allowance), features: p.features.map((f) => t(f)) });

export async function sitePlans() {
  const [plans, t] = await Promise.all([getPlans(), getT()]);
  return plans.map((p) => localPlan(p, t));
}

export async function sitePlan(id: string) {
  const [plan, t] = await Promise.all([getPlan(id), getT()]);
  return plan && localPlan(plan, t);
}

export async function publicPricing() {
  const [{ plans, founded }, t] = await Promise.all([englishPricing(), getT()]);
  return { plans: plans.map((p) => localPlan(p, t)), founded };
}

/** Tells search engines about the same page in the other languages. */
export async function alternates(path: string) {
  return {
    canonical: localePath(path, await getLang()),
    languages: { ...Object.fromEntries(languages.map((l) => [l.code, localePath(path, l.code)])), "x-default": path },
  };
}

const paths: Partial<Record<keyof Content, string>> = {
  home: "/",
  about: "/about",
  howItWorks: "/how-it-works",
  trust: "/trust-and-safeguarding",
  technology: "/technology",
  services: "/services",
  welfare: "/welfare-checks",
  international: "/international-families",
  organisations: "/organisations",
  careers: "/careers",
  faqs: "/faqs",
  staySafe: "/stay-safe",
  contact: "/contact",
  arrange: "/arrange-a-visit",
  plans: "/plans",
  book: "/book",
};

/** Page title and description in the page's language. */
export async function pageMeta(page: keyof Content) {
  const [meta, t, lang] = await Promise.all([cms.pageMeta(page), getT(), getLang()]);
  const { settings } = await getContent();
  const title = meta.title && t(meta.title);
  const description = t(meta.description);
  const path = paths[page];
  return {
    title,
    description,
    ...(path ? { alternates: await alternates(path) } : {}),
    openGraph: {
      ...meta.openGraph,
      locale: languages.find((l) => l.code === lang)!.locale.replace("-", "_"),
      title: title ? `${title} | ${settings.seo.titleSuffix || settings.brand.name}` : settings.seo.siteTitle,
      description,
    },
  };
}
