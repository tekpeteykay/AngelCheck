"use client";

import Link from "next/link";
import { startTransition, useEffect, useOptimistic, useRef, useState, type PointerEvent } from "react";
import { usePathname, useRouter } from "next/navigation";
import type { Role } from "@/lib/app/store";
import { cx } from "../ui";
import { AppIcon, type AppIconName } from "./AppIcon";
import { VISIT_ADDED } from "./DoneMark";
import { buzz } from "./buzz";
import { simpleEffects } from "./Effects";
import { useT } from "../Language";
import { say } from "@/lib/i18n/translate";
import { createGlass, warmGlass, type Glass } from "./glass";

type Tab = { href: string; label: string; icon: AppIconName; also?: string[]; main?: boolean; /** Only this very address, not the ones under it. */ exact?: boolean };
const tabs: Record<Role, Tab[]> = {
  client: [
    { href: "/connect", label: say("Home"), icon: "home", also: ["/connect/family"] },
    { href: "/connect/visits", label: say("Visits"), icon: "diary" },
    { href: "/connect/book", label: say("Book"), icon: "plus", main: true },
    { href: "/connect/messages", label: say("Messages"), icon: "chat" },
    { href: "/connect/you", label: say("You"), icon: "person" },
  ],
  staff: [
    { href: "/connect", label: say("Today"), icon: "home" },
    { href: "/connect/available", label: say("Available"), icon: "door" },
    { href: "/connect/visits", label: say("Diary"), icon: "diary" },
    { href: "/connect/messages", label: say("Messages"), icon: "chat" },
    { href: "/connect/you", label: say("You"), icon: "person" },
  ],
  office: [
    { href: "/connect", label: say("Today"), icon: "home" },
    { href: "/connect/visits", label: say("Visits"), icon: "diary" },
    { href: "/connect/team", label: "People", icon: "people", also: ["/connect/visitors", "/connect/family", "/connect/clients", "/connect/orgs", "/connect/referrals"] },
    { href: "/connect/messages", label: say("Messages"), icon: "chat" },
    { href: "/connect/you", label: say("You"), icon: "person" },
  ],
  // Organisations only see English, so these words aren't translated.
  org: [
    { href: "/connect/org", label: "Overview", icon: "home", exact: true },
    { href: "/connect/org/people", label: "People", icon: "people" },
    { href: "/connect/org/refer", label: "Refer", icon: "plus", main: true },
    { href: "/connect/org/statement", label: "Bills", icon: "card" },
    { href: "/connect/org/you", label: "You", icon: "person" },
  ],
};

export function BottomNav(props: { role: Role; unread: number }) {
  const path = usePathname();
  // A chat, and the booking steps, need the whole screen for typing and their own button. The menu starts afresh after them.
  if (/^\/connect\/messages\/./.test(path) || path === "/connect/book") return null;
  return <Bar {...props} path={path} />;
}

function Bar({ role, unread, path }: { role: Role; unread: number; path: string }) {
  const t = useT();
  const router = useRouter();
  // The menu answers a tap at once, without waiting for the next screen. When that has opened (or sent them elsewhere), the address decides again.
  const [showing, show] = useOptimistic(path);
  const open = (to: string) =>
    startTransition(() => {
      show(to);
      router.push(to);
    });
  const isOn = (tab: Tab, at: string) => at === tab.href || (tab.href !== "/connect" && !tab.exact && at.startsWith(`${tab.href}/`)) || !!tab.also?.some((a) => at.startsWith(a));
  const list = tabs[role];
  const at = list.findIndex((tab) => !tab.main && isOn(tab, showing));
  // Where the pill rests. On a screen that isn't in the menu it fades out where it was, rather than sliding off somewhere.
  const [pill, setPill] = useState({ spot: Math.max(at, 0), moves: 0 });
  if (at >= 0 && at !== pill.spot) setPill({ spot: at, moves: pill.moves + 1 });

  // The calendar bounces when a visit has been added. A new key plays it again.
  const [bounce, setBounce] = useState(0);
  useEffect(() => {
    const added = () => setBounce((n) => n + 1);
    window.addEventListener(VISIT_ADDED, added);
    return () => window.removeEventListener(VISIT_ADDED, added);
  }, []);

  // Holding the menu lifts a piece of glass off it, which follows the finger and opens whatever it is let go on. A tap sends
  // the glass across by itself (glass.ts). Between times there is only the plain pill.
  const nav = useRef<HTMLElement>(null), host = useRef<HTMLSpanElement>(null), slot = useRef<HTMLSpanElement>(null);
  const glass = useRef<Glass | null>(null);
  const press = useRef<{ id: number; x: number; over: number; timer: ReturnType<typeof setTimeout>; lifted: boolean; drawn: boolean } | null>(null);
  const noClick = useRef(false);
  const letGo = () => {
    if (press.current) clearTimeout(press.current.timer);
    press.current = null;
  };
  useEffect(() => () => { letGo(); glass.current?.stop(); }, []);
  // Once the screen has settled, so the first tap finds the glass ready.
  useEffect(() => {
    const timer = setTimeout(() => { if (!simpleEffects()) warmGlass(); }, 1200);
    return () => clearTimeout(timer);
  }, []);
  /** Null for people who asked for less movement, and with simple effects; they get the plain pill. */
  const getGlass = () => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || simpleEffects()) return null;
    return (glass.current ??= createGlass(nav.current!, host.current!, slot.current!));
  };
  const go = (i: number) => (e: { preventDefault: () => void }) => {
    e.preventDefault();
    const tab = list[i];
    // The menu's own pill waits where the glass will land, already still.
    if (getGlass()?.glide(at < 0 ? -1 : pill.spot, i, !!tab.main) && !tab.main) setPill({ spot: i, moves: 0 });
    open(tab.href);
  };
  /** The item under the finger, and the finger's place counted in items, for phones that show the plain pill instead. */
  const under = (x: number) => {
    const mids = [...nav.current!.querySelectorAll("a")].map((a) => { const r = a.getBoundingClientRect(); return r.left + r.width / 2; });
    const near = mids.reduce((best, m, i) => (Math.abs(m - x) < Math.abs(mids[best] - x) ? i : best), 0);
    const spot = ((x - mids[0]) / (mids[mids.length - 1] - mids[0])) * (mids.length - 1);
    return { near, spot: Math.max(0, Math.min(mids.length - 1, spot)) };
  };
  const slide = (x: number) => {
    const p = press.current!, { near, spot } = under(x);
    if (p.drawn) glass.current!.move(x);
    else {
      nav.current!.style.setProperty("--spot", String(spot));
      nav.current!.querySelectorAll("a").forEach((a, i) => a.toggleAttribute("data-under", i === near));
    }
    if (near !== p.over) buzz(8);
    p.over = near;
  };
  const down = (e: PointerEvent) => {
    if (e.button !== 0 || !e.isPrimary) return;
    letGo();
    noClick.current = false;
    const id = e.pointerId;
    const timer = setTimeout(() => {
      const p = press.current, bar = nav.current;
      if (!p || !bar) return;
      p.lifted = noClick.current = true;
      try { bar.setPointerCapture(id); } catch {} // already let go
      p.over = under(p.x).near;
      p.drawn = !!getGlass()?.lift(at < 0 ? -1 : pill.spot, p.x);
      if (!p.drawn) bar.setAttribute("data-slide", "");
      buzz(8);
      slide(p.x);
    }, 220);
    press.current = { id, x: e.clientX, over: -1, timer, lifted: false, drawn: false };
  };
  const moved = (e: PointerEvent) => {
    const p = press.current;
    if (p?.id !== e.pointerId) return;
    p.x = e.clientX;
    if (p.lifted) slide(p.x);
  };
  const up = (e: PointerEvent, cancelled = false) => {
    const p = press.current;
    if (p?.id !== e.pointerId) return;
    letGo();
    if (!p.lifted) return;
    const to = cancelled ? at : p.over, tab = list[to];
    const lands = !!tab && !tab.main;
    if (lands) setPill({ spot: to, moves: 0 });
    nav.current!.style.setProperty("--spot", String(lands ? to : pill.spot));
    nav.current!.removeAttribute("data-slide");
    if (p.drawn) glass.current!.drop(to < 0 ? p.over : to, !lands);
    if (tab && !cancelled && path !== tab.href) open(tab.href);
  };

  return (
    <>
      <div className="cx-nav-fade" />
      <nav
        ref={nav}
        data-floor
        aria-label={t("Main menu")}
        className="cx-nav glass text-fg/60"
        style={{ "--tabs": list.length, "--spot": pill.spot } as React.CSSProperties}
        onPointerDown={down}
        onPointerMove={moved}
        onPointerUp={(e) => up(e)}
        onPointerCancel={(e) => up(e, true)}
        onLostPointerCapture={(e) => up(e, true)}
        onDragStart={(e) => e.preventDefault()}
        onContextMenu={(e) => { if (press.current) e.preventDefault(); }}
        onClickCapture={(e) => {
          // The click that follows a hold isn't a tap.
          if (!noClick.current) return;
          noClick.current = false;
          e.preventDefault();
          e.stopPropagation();
        }}
      >
        <span ref={slot} aria-hidden className={cx("cx-nav-pill", at < 0 && "opacity-0")}>
          {/* A new key plays the stretch again on every move. */}
          <span key={pill.moves} className={cx("h-8 w-12 rounded-full bg-pick text-lime-400", pill.moves > 0 && "cx-nav-stretch")} />
          {/* Takes the room of a label, so the pill lines up with the icons. */}
          <span className="invisible">.</span>
        </span>
        {list.map((tab, i) => {
          const on = i === at;
          if (tab.main)
            return (
              <Link key={tab.href} draggable={false} href={tab.href} data-guide={role === "org" ? "refer" : "book"} onNavigate={go(i)} aria-label={role === "org" ? "Refer someone" : t("Book a visit")} className="tap relative mx-auto inline-flex h-[3.6rem] w-[3.6rem] items-center justify-center rounded-full bg-lime-500 text-navy-900 shadow-[0_10px_24px_-8px_rgba(120,160,0,0.8)]">
                <AppIcon name={tab.icon} size={27} />
              </Link>
            );
          return (
            <Link key={tab.href} draggable={false} href={tab.href} data-guide={tab.href.split("/").slice(2).at(-1)} onNavigate={go(i)} aria-current={isOn(tab, path) ? "page" : undefined} className={cx("tap relative flex h-full flex-col items-center justify-center gap-1 text-[11.5px] font-semibold transition-[color,transform] duration-300", on && "text-fg")}>
              <span className={cx("relative inline-flex h-8 w-12 items-center justify-center rounded-full transition-colors duration-300", on && "text-lime-400")}>
                {tab.icon === "diary" && bounce ? <span key={bounce} className="cx-bounce inline-flex"><AppIcon name="diary" size={22} /></span> : <AppIcon name={tab.icon} size={22} />}
                {tab.icon === "chat" && unread ? <span className="absolute -end-0.5 -top-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-white dark:border-rim bg-[#c22f35] px-1 text-[11px] font-bold text-white">{unread > 9 ? "9+" : unread}</span> : null}
              </span>
              {t(tab.label)}
            </Link>
          );
        })}
        <span ref={host} aria-hidden className="cx-nav-glass text-fg" />
      </nav>
    </>
  );
}
