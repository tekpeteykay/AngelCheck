"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Role } from "@/lib/app/store";
import { cx } from "../ui";
import { AppIcon, type AppIconName } from "./AppIcon";

type Tab = { href: string; label: string; icon: AppIconName; also?: string[]; main?: boolean };
const tabs: Record<Role, Tab[]> = {
  client: [
    { href: "/connect", label: "Home", icon: "home", also: ["/connect/family"] },
    { href: "/connect/visits", label: "Visits", icon: "diary" },
    { href: "/connect/book", label: "Book", icon: "plus", main: true },
    { href: "/connect/messages", label: "Messages", icon: "chat" },
    { href: "/connect/you", label: "You", icon: "person" },
  ],
  staff: [
    { href: "/connect", label: "Today", icon: "home" },
    { href: "/connect/available", label: "Available", icon: "door" },
    { href: "/connect/visits", label: "Diary", icon: "diary" },
    { href: "/connect/messages", label: "Messages", icon: "chat" },
    { href: "/connect/you", label: "You", icon: "person" },
  ],
  office: [
    { href: "/connect", label: "Today", icon: "home" },
    { href: "/connect/visits", label: "Visits", icon: "diary" },
    { href: "/connect/team", label: "People", icon: "people", also: ["/connect/visitors", "/connect/family", "/connect/clients"] },
    { href: "/connect/messages", label: "Messages", icon: "chat" },
    { href: "/connect/you", label: "You", icon: "person" },
  ],
};

export function BottomNav({ role, unread }: { role: Role; unread: number }) {
  const path = usePathname();
  // A chat, and the booking steps, need the whole screen for typing and their own button.
  if (/^\/connect\/messages\/./.test(path) || path === "/connect/book") return null;
  const isOn = (t: Tab) => path === t.href || (t.href !== "/connect" && path.startsWith(`${t.href}/`)) || t.also?.some((a) => path.startsWith(a));
  return (
    <>
      <div className="cx-nav-fade" />
      <nav aria-label="Main menu" className="cx-nav glass">
        {tabs[role].map((t) => {
          const on = isOn(t);
          if (t.main)
            return (
              <Link key={t.href} href={t.href} aria-label="Book a visit" className="tap mx-auto inline-flex h-[3.6rem] w-[3.6rem] items-center justify-center rounded-full bg-lime-500 text-navy-900 shadow-[0_10px_24px_-8px_rgba(120,160,0,0.8)]">
                <AppIcon name={t.icon} size={27} />
              </Link>
            );
          return (
            <Link key={t.href} href={t.href} aria-current={on ? "page" : undefined} className={cx("tap relative flex h-full flex-col items-center justify-center gap-1 text-[11.5px] font-semibold", on ? "text-fg" : "text-fg/60")}>
              <span className={cx("relative inline-flex h-8 w-12 items-center justify-center rounded-full transition-colors duration-300", on && "bg-pick text-lime-400")}>
                <AppIcon name={t.icon} size={22} />
                {t.icon === "chat" && unread ? <span className="absolute -right-0.5 -top-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-white dark:border-rim bg-[#c22f35] px-1 text-[11px] font-bold text-white">{unread > 9 ? "9+" : unread}</span> : null}
              </span>
              {t.label}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
