"use client";

import { useEffect, useId, useRef, useState, type MouseEvent } from "react";
import { LANG_COOKIE, language, languages, localePath, type Lang } from "@/lib/i18n/config";
import { Flag } from "./forms/Flags";
import { Icon } from "./Icon";
import { useLang, useSitePath, useT } from "./Language";
import { cx } from "./ui";

/** Remembered for a year, so the site opens in this language next time. */
function remember(code: Lang) {
  document.cookie = `${LANG_COOKIE}=${code}; path=/; max-age=31536000; samesite=lax`;
}

/** Flag and language code in the top menu, with a list of the other languages. */
export function LanguageSelect({ className = "" }: { className?: string }) {
  const lang = useLang();
  const t = useT();
  const path = useSitePath();
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const listId = useId();
  const current = language(lang);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function choose(e: MouseEvent<HTMLAnchorElement>, code: Lang) {
    remember(code);
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    // Keep the rest of the address, such as the chosen plan or the section being read.
    e.preventDefault();
    window.location.assign(localePath(path, code) + window.location.search + window.location.hash);
  }

  return (
    <div
      ref={wrap}
      className={cx("relative", className)}
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={`${t("Choose your language")}: ${current.name}`}
        onClick={() => setOpen((o) => !o)}
        className="inline-flex h-11 items-center gap-1.5 rounded-full bg-white/12 px-3 text-[13px] font-semibold text-white transition hover:bg-white/20"
      >
        <Flag code={current.flag} className="h-[14px] w-[21px] shrink-0" />
        {current.code.toUpperCase()}
        <Icon name="chevronDown" size={14} className={cx("text-lime-400 transition-transform", open && "rotate-180")} />
      </button>
      <ul
        id={listId}
        className={cx(
          "absolute end-0 top-[calc(100%+10px)] w-[210px] rounded-[1.4rem] border border-white/10 bg-navy-900/95 p-2 shadow-2xl backdrop-blur-xl transition-all duration-200",
          open ? "visible translate-y-0 opacity-100" : "invisible -translate-y-1 opacity-0",
        )}
      >
        {languages.map((l) => (
          <li key={l.code}>
            <a
              href={localePath(path, l.code)}
              hrefLang={l.code}
              lang={l.code}
              aria-current={l.code === lang ? "true" : undefined}
              onClick={(e) => choose(e, l.code)}
              className={cx("flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-[14.5px] font-medium text-white transition hover:bg-white/10", l.code === lang && "bg-white/10")}
            >
              <Flag code={l.flag} className="h-[15px] w-[22px] shrink-0" />
              <span className="flex-1">{l.name}</span>
              {l.code === lang ? <Icon name="tick" size={16} className="text-lime-400" /> : <span className="text-[12px] text-white/55">{l.code.toUpperCase()}</span>}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
