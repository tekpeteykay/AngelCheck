"use client";

import Link from "next/link";
import { startTransition, useOptimistic, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import type { Role } from "@/lib/app/store";
import { cx } from "../ui";
import { AppIcon, type AppIconName } from "./AppIcon";
import { useT } from "../Language";
import { say } from "@/lib/i18n/translate";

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

export function BottomNav({ role, unread }: { role: Role; unread: number }) {
  const t = useT();
  const path = usePathname();
  const router = useRouter();
  // The menu answers a tap at once, without waiting for the next screen. When that has opened (or sent them elsewhere), the address decides again.
  const [showing, show] = useOptimistic(path);
  const go = (to: string) => (e: { preventDefault: () => void }) => {
    e.preventDefault();
    startTransition(() => {
      show(to);
      router.push(to);
    });
  };
  const isOn = (tab: Tab, at: string) => at === tab.href || (tab.href !== "/connect" && !tab.exact && at.startsWith(`${tab.href}/`)) || !!tab.also?.some((a) => at.startsWith(a));
  const list = tabs[role];
  const at = list.findIndex((tab) => !tab.main && isOn(tab, showing));
  // Where the pill rests. On a screen that isn't in the menu it fades out where it was, rather than sliding off somewhere.
  const [pill, setPill] = useState({ spot: Math.max(at, 0), moves: 0 });
  if (at >= 0 && at !== pill.spot) setPill({ spot: at, moves: pill.moves + 1 });
  // A chat, and the booking steps, need the whole screen for typing and their own button.
  if (/^\/connect\/messages\/./.test(path) || path === "/connect/book") return null;
  return (
    <>
      <div className="cx-nav-fade" />
      <nav data-floor aria-label={t("Main menu")} className="cx-nav glass" style={{ "--tabs": list.length, "--spot": pill.spot } as React.CSSProperties}>
        <span aria-hidden className={cx("cx-nav-pill", at < 0 && "opacity-0")}>
          {/* A new key plays the stretch again on every move. */}
          <span key={pill.moves} className={cx("h-8 w-12 rounded-full bg-pick", pill.moves > 0 && "cx-nav-stretch")} />
          {/* Takes the room of a label, so the pill lines up with the icons. */}
          <span className="invisible">.</span>
        </span>
        {list.map((tab, i) => {
          const on = i === at;
          if (tab.main)
            return (
              <Link key={tab.href} href={tab.href} data-guide={role === "org" ? "refer" : "book"} onNavigate={go(tab.href)} aria-label={role === "org" ? "Refer someone" : t("Book a visit")} className="tap relative mx-auto inline-flex h-[3.6rem] w-[3.6rem] items-center justify-center rounded-full bg-lime-500 text-navy-900 shadow-[0_10px_24px_-8px_rgba(120,160,0,0.8)]">
                <AppIcon name={tab.icon} size={27} />
              </Link>
            );
          return (
            <Link key={tab.href} href={tab.href} data-guide={tab.href.split("/").slice(2).at(-1)} onNavigate={go(tab.href)} aria-current={isOn(tab, path) ? "page" : undefined} className={cx("tap relative flex h-full flex-col items-center justify-center gap-1 text-[11.5px] font-semibold transition-[color,transform] duration-300", on ? "text-fg" : "text-fg/60")}>
              <span className={cx("relative inline-flex h-8 w-12 items-center justify-center rounded-full transition-colors duration-300", on && "text-lime-400")}>
                <AppIcon name={tab.icon} size={22} />
                {tab.icon === "chat" && unread ? <span className="absolute -end-0.5 -top-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-white dark:border-rim bg-[#c22f35] px-1 text-[11px] font-bold text-white">{unread > 9 ? "9+" : unread}</span> : null}
              </span>
              {t(tab.label)}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
