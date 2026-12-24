"use client";

import Link from "@/components/Link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { searchSite, type SearchEntry } from "@/lib/search-index";
import { checkCoverage, type CoverageArea } from "@/lib/coverage";
import { localePath } from "@/lib/i18n/config";
import { Icon } from "./Icon";
import { useLang, useT } from "./Language";
import { Rich } from "./Rich";
import { cx } from "./ui";

export function SearchOverlay({
  open,
  onClose,
  index,
  areas,
  placeholder,
  suggestions,
}: {
  open: boolean;
  onClose: () => void;
  index: SearchEntry[];
  areas: CoverageArea[];
  placeholder: string;
  suggestions: string[];
}) {
  const t = useT();
  const lang = useLang();
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();

  const results = useMemo(() => searchSite(index, q), [index, q]);
  const coverage = useMemo(() => {
    const r = q.trim().length >= 2 ? checkCoverage(q, areas) : null;
    return r && r.status !== "invalid" ? r : null;
  }, [q, areas]);

  useEffect(() => {
    if (open) {
      setTimeout(() => input.current?.focus(), 30);
      document.documentElement.style.overflow = "hidden";
    } else {
      document.documentElement.style.overflow = "";
    }
  }, [open]);


  const go = (r: SearchEntry) => {
    onClose();
    router.push(localePath(r.href, lang));
  };

  const grouped = results.reduce<Record<string, SearchEntry[]>>((acc, r) => {
    (acc[r.group] ||= []).push(r);
    return acc;
  }, {});
  let idx = -1;

  return (
    <div className={cx("fixed inset-0 z-[70]", open ? "visible" : "invisible")} aria-hidden={!open}>
      <div className={cx("absolute inset-0 bg-navy-950/70 backdrop-blur-md transition-opacity", open ? "opacity-100" : "opacity-0")} onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("Search the site")}
        className={cx(
          "relative mx-auto mt-[max(4vh,1rem)] w-[calc(100%-1.5rem)] max-w-2xl overflow-hidden rounded-[1.75rem] bg-mist shadow-2xl transition-all duration-300",
          open ? "translate-y-0 opacity-100" : "-translate-y-4 opacity-0",
        )}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (results[active]) go(results[active]);
          }}
          className="flex items-center gap-3 border-b border-navy-800/10 bg-white px-5 py-3"
        >
          <Icon name="search" size={22} className="text-navy-700" />
          <label htmlFor="site-search" className="sr-only">
            {t("Search")}
          </label>
          <input
            ref={input}
            id="site-search"
            type="search"
            autoComplete="off"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setActive(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActive((a) => Math.min(a + 1, results.length - 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActive((a) => Math.max(a - 1, 0));
              } else if (e.key === "Escape") onClose();
            }}
            placeholder={placeholder}
            className="h-12 w-full bg-transparent text-navy-900 placeholder:text-navy-900/40 focus:outline-none"
          />
          <button type="button" onClick={onClose} className="rounded-full bg-mist px-3 py-1.5 text-[12px] font-semibold text-navy-800" aria-label={t("Close search")}>
            Esc
          </button>
        </form>

        <div className="max-h-[65vh] overflow-y-auto p-3">
          {coverage ? (
            <Link
              href={`/contact?area=${encodeURIComponent(q.trim())}#coverage`}
              onClick={onClose}
              className={cx(
                "mb-2 flex items-center gap-3 rounded-2xl p-4",
                coverage.status === "covered" ? "bg-lime-500 text-navy-900" : "bg-navy-800 text-white",
              )}
            >
              <Icon name="pin" />
              <span className="text-[14.5px]">
                <Rich
                  text={
                    coverage.status === "covered"
                      ? t("**{district}** is in our planned {area} coverage. Check availability", { district: coverage.district, area: coverage.area })
                      : t("**{district}** isn’t in our planned launch areas yet. Register your interest", { district: coverage.district })
                  }
                />
              </span>
            </Link>
          ) : null}

          {!q ? (
            <div className="p-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-navy-700/70">{t("Popular searches")}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {suggestions.map((s) => (
                  <button key={s} type="button" onClick={() => {
                      setQ(s);
                      setActive(0);
                    }} className="rounded-full bg-white px-4 py-2 text-[14px] text-navy-900 hover:bg-lime-300">
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : results.length === 0 && !coverage ? (
            <div className="p-6 text-center text-navy-900/70">
              <p>{t("No results for “{query}”.", { query: q })}</p>
              <Link href="/contact" onClick={onClose} className="mt-3 inline-block font-semibold text-navy-800 underline underline-offset-4">
                {t("Ask our team instead")}
              </Link>
            </div>
          ) : (
            Object.entries(grouped).map(([group, list]) => (
              <div key={group} className="mb-2">
                <p className="px-3 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-navy-700/70">{t(group)}</p>
                <ul>
                  {list.map((r) => {
                    idx++;
                    const i = idx;
                    return (
                      <li key={r.href + r.title}>
                        <Link
                          href={r.href}
                          onClick={onClose}
                          onMouseEnter={() => setActive(i)}
                          className={cx(
                            "flex items-center justify-between gap-4 rounded-2xl px-4 py-3 transition",
                            active === i ? "bg-white shadow-sm" : "hover:bg-white/60",
                          )}
                        >
                          <span className="min-w-0">
                            <span className="block truncate text-[15px] font-semibold text-navy-900">{r.title}</span>
                            <span className="block truncate text-[13px] text-navy-900/70">{r.excerpt}</span>
                          </span>
                          <Icon name="arrowUpRight" size={17} className="shrink-0 text-navy-700" />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
