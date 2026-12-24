"use client";

import Link from "@/components/Link";
import { useEffect, useRef, useState } from "react";
import type { Content } from "@/lib/cms/defaults";
import type { SearchEntry } from "@/lib/search-index";
import type { CoverageArea } from "@/lib/coverage";
import { Rich } from "./Rich";
import { Icon } from "./Icon";
import { useSitePath, useT } from "./Language";
import { LanguageSelect } from "./LanguageSelect";
import { Logo } from "./Logo";
import { SearchOverlay } from "./SearchOverlay";
import { cx } from "./ui";

export function Header({ header, searchIndex, areas, logo }: { header: Content["settings"]["header"]; searchIndex: SearchEntry[]; areas: CoverageArea[]; logo?: string }) {
  const nav = header.nav.filter((g) => g.label);
  const pathname = useSitePath();
  const t = useT();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [mobile, setMobile] = useState(false);
  const [mobileGroup, setMobileGroup] = useState<string | null>(null);
  const [search, setSearch] = useState(false);
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 30);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // close menus on route change
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(null);
    setMobile(false);
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(null);
        setMobile(false);
      }
      const el = e.target as HTMLElement | null;
      const typing = el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable);
      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !typing)) {
        e.preventDefault();
        setSearch(true);
      }
    };
    const onClick = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) setOpen(null);
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, []);

  useEffect(() => {
    document.documentElement.style.overflow = mobile ? "hidden" : "";
  }, [mobile]);

  const isActive = (href?: string, items?: { href: string }[]) => {
    if (href) return href === "/" ? pathname === "/" : pathname.startsWith(href);
    return items?.some((i) => pathname.startsWith(i.href.split("#")[0].split("?")[0]) && i.href !== "/");
  };

  return (
    <>
      <header className="pointer-events-none fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:px-5 sm:pt-4">
        <div
          className={cx(
            "pointer-events-auto mx-auto flex h-[62px] max-w-[1320px] lg:h-[78px] items-center justify-between gap-4 rounded-full ps-5 pe-2 transition-all duration-500 sm:ps-7 lg:ps-5 xl:ps-8 lg:pe-3",
            scrolled ? "bg-navy-900/88 shadow-[0_10px_40px_-12px_rgba(5,13,43,0.55)] backdrop-blur-xl" : "bg-transparent",
          )}
        >
          <Logo variant="dark" animated src={logo} priority className="h-10 shrink-0 sm:h-12 lg:h-10 xl:h-12" />

          <nav ref={navRef} aria-label={t("Main menu")} className="hidden items-center gap-0.5 lg:flex xl:gap-1">
            {nav.map((g) =>
              g.items.length ? (
                <div key={g.label} className="relative">
                  <button
                    type="button"
                    aria-expanded={open === g.label}
                    aria-haspopup="true"
                    onClick={() => setOpen(open === g.label ? null : g.label)}
                    onMouseEnter={() => setOpen(g.label)}
                    className={cx(
                      "flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-2 text-[13px] font-medium xl:px-2.5 xl:text-[13.5px] min-[1400px]:px-3.5 text-white/90 transition hover:text-white",
                      isActive(undefined, g.items) && "text-white",
                    )}
                  >
                    {g.label}
                    <Icon name="chevronDown" size={15} className={cx("text-lime-400 transition-transform", open === g.label && "rotate-180")} />
                  </button>
                  <div
                    onMouseLeave={() => setOpen(null)}
                    className={cx(
                      "absolute left-1/2 top-full w-[320px] -translate-x-1/2 pt-3 transition-all duration-200",
                      open === g.label ? "visible translate-y-0 opacity-100" : "invisible -translate-y-1 opacity-0",
                    )}
                  >
                    <ul className="rounded-[1.4rem] border border-white/10 bg-navy-900/95 p-2 shadow-2xl backdrop-blur-xl">
                      {g.items.map((i) => (
                        <li key={i.href}>
                          <Link
                            href={i.href}
                            className="group flex items-center justify-between gap-3 rounded-2xl px-4 py-3 transition hover:bg-white/8"
                          >
                            <span>
                              <span className="block text-[14px] font-semibold text-white">{i.label}</span>
                              {i.desc ? <span className="block text-[12.5px] text-white/55">{i.desc}</span> : null}
                            </span>
                            <Icon name="arrowUpRight" size={16} className="text-lime-400 opacity-0 transition group-hover:opacity-100" />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              ) : g.highlight ? (
                <Link
                  key={g.label}
                  href={g.href || "/"}
                  className={cx(
                    "ms-1 whitespace-nowrap rounded-full px-3 py-2 text-[13px] font-semibold xl:px-4 xl:text-[13.5px] transition",
                    isActive(g.href) ? "bg-lime-500 text-navy-900" : "bg-white/85 text-navy-900 hover:bg-white",
                  )}
                >
                  {g.label}
                </Link>
              ) : (
                <Link
                  key={g.label}
                  href={g.href || "/"}
                  className={cx(
                    "whitespace-nowrap rounded-full px-2 py-2 text-[13px] font-medium text-white/90 xl:px-2.5 xl:text-[13.5px] min-[1400px]:px-3.5 transition hover:text-white",
                    isActive(g.href) && "text-lime-400",
                  )}
                >
                  {g.label}
                </Link>
              ),
            )}
          </nav>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <LanguageSelect />
            <button
              type="button"
              onClick={() => setSearch(true)}
              aria-label={t("Search the site")}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/85 text-navy-900 transition hover:bg-white"
            >
              <Icon name="search" size={19} />
            </button>
            {header.button.text ? (
              <Link
                href={header.button.href || "/"}
                className="hidden h-11 items-center whitespace-nowrap rounded-full bg-lime-500 px-4 text-[13px] xl:px-5 xl:text-[13.5px] font-semibold text-navy-900 transition hover:bg-lime-400 sm:inline-flex lg:hidden xl:inline-flex"
              >
                {header.button.text}
              </Link>
            ) : null}
            <button
              type="button"
              onClick={() => setMobile(true)}
              aria-label={t("Open menu")}
              aria-expanded={mobile}
              className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-lime-500 text-navy-900 lg:hidden"
            >
              <Icon name="menu" size={20} />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile drawer */}
      <div
        className={cx("fixed inset-0 z-[60] lg:hidden", mobile ? "visible" : "invisible")}
        aria-hidden={!mobile}
      >
        <div
          className={cx("absolute inset-0 bg-navy-950/60 backdrop-blur-sm transition-opacity", mobile ? "opacity-100" : "opacity-0")}
          onClick={() => setMobile(false)}
        />
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t("Main menu")}
          className={cx(
            "arc-deco absolute inset-y-2 end-2 flex w-[min(420px,calc(100%-1rem))] flex-col overflow-y-auto rounded-[1.75rem] bg-navy-900 p-5 text-white transition-transform duration-500",
            mobile ? "translate-x-0" : "translate-x-[110%] rtl:-translate-x-[110%]",
          )}
        >
          <div className="flex items-center justify-between">
            <Logo variant="dark" animated src={logo} className="h-9" />
            <button
              type="button"
              onClick={() => setMobile(false)}
              aria-label={t("Close menu")}
              className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-white/10"
            >
              <Icon name="close" size={20} />
            </button>
          </div>
          <ul className="mt-8 space-y-1">
            {nav.map((g) =>
              g.items.length ? (
                <li key={g.label}>
                  <button
                    type="button"
                    aria-expanded={mobileGroup === g.label}
                    onClick={() => setMobileGroup(mobileGroup === g.label ? null : g.label)}
                    className="flex w-full items-center justify-between rounded-2xl px-4 py-3.5 text-start font-display text-[19px]"
                  >
                    {g.label}
                    <Icon name="chevronDown" size={18} className={cx("text-lime-400 transition-transform", mobileGroup === g.label && "rotate-180")} />
                  </button>
                  <div className={cx("grid transition-all duration-300", mobileGroup === g.label ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
                    <ul className="overflow-hidden ps-4">
                      {g.items.map((i) => (
                        <li key={i.href}>
                          <Link href={i.href} className="block rounded-xl px-4 py-2.5 text-[15px] text-white/75 hover:text-white">
                            {i.label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                </li>
              ) : (
                <li key={g.label}>
                  <Link href={g.href || "/"} className="block rounded-2xl px-4 py-3.5 font-display text-[19px]">
                    {g.label}
                  </Link>
                </li>
              ),
            )}
            {header.mobileLinks.filter((l) => l.text).map((l, n) => (
              <li key={`extra-${n}`}>
                <Link href={l.href || "/"} className="block rounded-2xl px-4 py-3.5 font-display text-[19px]">
                  {l.text}
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-auto space-y-3 pt-8">
            {[header.button, ...header.mobileButtons].map((b, n) =>
              b.text ? (
                <Link
                  key={n}
                  href={b.href || "/"}
                  className={cx(
                    "flex items-center justify-center rounded-full py-3.5 font-semibold",
                    n === 0 ? "bg-lime-500 text-navy-900" : n % 2 === 1 ? "bg-white text-navy-900" : "border border-white/20",
                  )}
                >
                  {b.text}
                </Link>
              ) : null,
            )}
            {header.mobileNote ? (
              <p className="px-2 pt-2 text-center text-[12.5px] text-white/55">
                <Rich text={header.mobileNote} linkClassName="font-semibold text-lime-400" />
              </p>
            ) : null}
          </div>
        </div>
      </div>

      <SearchOverlay key={search ? "open" : "closed"} open={search} onClose={() => setSearch(false)} index={searchIndex} areas={areas} placeholder={header.searchPlaceholder} suggestions={header.searchSuggestions} />
    </>
  );
}
