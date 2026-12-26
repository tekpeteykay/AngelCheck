"use client";

import { use, useMemo, useState, useTransition, type ReactNode } from "react";
import { setLanguage } from "@/app/connect/actions";
import { countries } from "@/lib/countries";
import { appWords } from "@/lib/i18n/app";
import { dateLocale, language, languages, type Lang } from "@/lib/i18n/config";
import { Flag } from "../forms/Flags";
import { LanguageProvider, useLang, useT } from "../Language";
import { cx } from "../ui";
import { AppIcon } from "./AppIcon";
import { Sheet, Spinner, useToast } from "./client";

/** Country names come from the phone itself, so they don't need translating by hand. */
function countryWords(lang: Lang) {
  if (lang === "en") return {};
  const names = new Intl.DisplayNames(dateLocale(lang), { type: "region" });
  return Object.fromEntries(countries.filter((c) => c.code !== "OTHER").map((c) => [c.name, names.of(c.code) ?? c.name]));
}

/** Gives the app's screens their language. The words are loaded as a file, so they aren't sent again each time a screen refreshes. */
export function AppLanguage({ lang, children }: { lang: Lang; children: ReactNode }) {
  const words = use(appWords(lang));
  const dictionary = useMemo(() => ({ ...countryWords(lang), ...words }), [lang, words]);
  return <LanguageProvider lang={lang} dictionary={dictionary}>{children}</LanguageProvider>;
}

function LanguageList({ open, close }: { open: boolean; close: () => void }) {
  const lang = useLang();
  const t = useT();
  const toast = useToast();
  const [busy, start] = useTransition();
  const [picked, setPicked] = useState<Lang | null>(null);
  const choose = (code: Lang) => {
    if (code === lang) return close();
    setPicked(code);
    start(async () => {
      try {
        // Fetched first, so the screen changes in one go.
        await Promise.all([appWords(code), setLanguage(code)]);
        close();
      } catch {
        toast(t("We couldn’t reach AngelCheck. Please check your signal and try again."), true);
      }
    });
  };
  return (
    <Sheet open={open} close={close} title={t("Choose your language")}>
      <ul className="space-y-2">
        {languages.map((l) => (
          <li key={l.code}>
            <button type="button" lang={l.code} aria-current={l.code === lang ? "true" : undefined} disabled={busy} onClick={() => choose(l.code)} className={cx("tap flex min-h-14 w-full items-center gap-3.5 rounded-[1.4rem] px-4 text-start text-[16.5px] font-semibold", l.code === lang ? "bg-pick text-white" : "bg-card text-fg ring-1 ring-fg/10 dark:ring-fg/20")}>
              <Flag code={l.flag} className="h-[18px] w-[27px] shrink-0" />
              <span className="flex-1">{l.name}</span>
              {busy && picked === l.code ? <Spinner /> : l.code === lang ? <AppIcon name="tick" size={20} className="text-lime-400" /> : null}
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

/** Flag and code at the top of the screens people see before they sign in. */
export function LanguagePill({ className }: { className?: string }) {
  const now = language(useLang());
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" data-guide="language" aria-haspopup="dialog" aria-label={`${t("Choose your language")}: ${now.name}`} onClick={() => setOpen(true)} className={cx("tap inline-flex h-11 shrink-0 items-center gap-2 rounded-full px-3.5 text-[14px] font-semibold", className)}>
        <Flag code={now.flag} className="h-[15px] w-[22px] shrink-0" />
        {now.code.toUpperCase()}
        <AppIcon name="chevronDown" size={15} />
      </button>
      <LanguageList open={open} close={() => setOpen(false)} />
    </>
  );
}

/** Under You > Settings. */
export function LanguageRow() {
  const now = language(useLang());
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" data-guide="language" aria-haspopup="dialog" onClick={() => setOpen(true)} className="leaf tap flex min-h-16 w-full items-center gap-3.5 p-3 text-start">
        <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-well text-accent"><AppIcon name="globe" size={21} /></span>
        <span className="min-w-0 flex-1">
          <span className="block font-display text-[16px] font-semibold text-fg">{t("Language")}</span>
          <span className="block text-[14px] leading-snug text-fg/65">{t("For the app, notifications and emails")}</span>
        </span>
        <span className="inline-flex items-center gap-2 text-[14.5px] font-semibold text-fg"><Flag code={now.flag} className="h-[15px] w-[22px] shrink-0" />{now.name}</span>
      </button>
      <LanguageList open={open} close={() => setOpen(false)} />
    </>
  );
}
