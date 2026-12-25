"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Role } from "@/lib/app/store";
import { cx } from "../ui";
import { AppIcon, type AppIconName } from "./AppIcon";
import { useT } from "../Language";
import { say } from "@/lib/i18n/translate";

type Tab = { href: string; label: string; icon: AppIconName; also?: string[]; main?: boolean };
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
    { href: "/connect/team", label: "People", icon: "people", also: ["/connect/visitors", "/connect/family", "/connect/clients"] },
    { href: "/connect/messages", label: say("Messages"), icon: "chat" },
    { href: "/connect/you", label: say("You"), icon: "person" },
  ],
};

export function BottomNav({ role, unread }: { role: Role; unread: number }) {
  const t = useT();
  const path = usePathname();
  // A chat, and the booking steps, need the whole screen for typing and their own button.
  if (/^\/connect\/messages\/./.test(path) || path === "/connect/book") return null;
  const isOn = (tab: Tab) => path === tab.href || (tab.href !== "/connect" && path.startsWith(`${tab.href}/`)) || tab.also?.some((a) => path.startsWith(a));
  return (
    <>
      <div className="cx-nav-fade" />
      <nav aria-label={t("Main menu")} className="cx-nav glass">
        {tabs[role].map((tab) => {
          const on = isOn(tab);
          if (tab.main)
            return (
              <Link key={tab.href} href={tab.href} aria-label={t("Book a visit")} className="tap mx-auto inline-flex h-[3.6rem] w-[3.6rem] items-center justify-center rounded-full bg-lime-500 text-navy-900 shadow-[0_10px_24px_-8px_rgba(120,160,0,0.8)]">
                <AppIcon name={tab.icon} size={27} />
              </Link>
            );
          return (
            <Link key={tab.href} href={tab.href} aria-current={on ? "page" : undefined} className={cx("tap relative flex h-full flex-col items-center justify-center gap-1 text-[11.5px] font-semibold", on ? "text-fg" : "text-fg/60")}>
              <span className={cx("relative inline-flex h-8 w-12 items-center justify-center rounded-full transition-colors duration-300", on && "bg-pick text-lime-400")}>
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
