"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { startTransition, useOptimistic } from "react";
import type { Mini } from "@/lib/app/visits";
import { AnimatedLogo } from "../AnimatedLogo";
import { cx } from "../ui";
import { AppIcon, type AppIconName } from "./AppIcon";
import { Avatar } from "./kit";

type Item = { href: string; label: string; icon: AppIconName; also?: string[]; guide?: string; count?: "unread" | "follow" | "news" };
const items: Item[] = [
  { href: "/connect", label: "Today", icon: "home" },
  { href: "/connect/visits", label: "Visits", icon: "diary" },
  { href: "/connect/team", label: "People", icon: "people", also: ["/connect/visitors", "/connect/family", "/connect/clients"], guide: "team" },
  { href: "/connect/messages", label: "Messages", icon: "chat", count: "unread" },
  { href: "/connect/follow-ups", label: "Follow-ups", icon: "shieldLeaf", count: "follow" },
  { href: "/connect/orgs", label: "Organisations", icon: "globe", also: ["/connect/referrals"] },
  { href: "/connect/notices", label: "Notifications", icon: "bell", count: "news" },
  { href: "/connect/cameras", label: "Body cameras", icon: "camera" },
];

/** The office's menu on a computer, down the side. On a phone, BottomNav takes its place. */
export function SideNav({ me, counts }: { me: Mini; counts: Record<"unread" | "follow" | "news", number> }) {
  const path = usePathname();
  const router = useRouter();
  // Answers a click at once, like the bottom menu.
  const [showing, show] = useOptimistic(path);
  const go = (to: string) => (e: { preventDefault: () => void }) => {
    e.preventDefault();
    startTransition(() => {
      show(to);
      router.push(to);
    });
  };
  const isOn = (item: Item, at: string) => at === item.href || (item.href !== "/connect" && at.startsWith(`${item.href}/`)) || !!item.also?.some((a) => at.startsWith(a));
  return (
    <nav aria-label="Main menu" className="cx-side no-scrollbar">
      <Link href="/connect" onNavigate={go("/connect")} aria-label="AngelCheck Connect, Today" className="mb-6 block px-2"><AnimatedLogo className="h-12 w-auto" /></Link>
      <Link href="/connect/book" onNavigate={go("/connect/book")} className="btn btn-lime mb-5 w-full"><AppIcon name="plus" size={20} /> Book a visit</Link>
      <ul className="space-y-1">
        {items.map((item) => {
          const on = isOn(item, showing);
          const n = item.count ? counts[item.count] : 0;
          return (
            <li key={item.href}>
              <Link href={item.href} data-guide={item.guide} onNavigate={go(item.href)} aria-current={isOn(item, path) ? "page" : undefined} className={cx("flex min-h-12 items-center gap-3.5 rounded-full px-4 text-[16px] font-semibold transition-colors", on ? "bg-white/14 text-white" : "text-white/75 hover:bg-white/8 hover:text-white")}>
                <AppIcon name={item.icon} size={22} className={cx("shrink-0", on && "text-lime-400")} />
                <span className="flex-1">{item.label}</span>
                {n ? <span className={cx("inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-[13px] font-bold tabular-nums", item.count === "follow" ? "bg-[#c22f35] text-white" : "bg-lime-500 text-navy-900")}>{n > 99 ? "99+" : n}</span> : null}
              </Link>
            </li>
          );
        })}
      </ul>
      <Link href="/connect/you" onNavigate={go("/connect/you")} aria-current={path === "/connect/you" ? "page" : undefined} className={cx("mt-auto flex items-center gap-3 rounded-[1.4rem] p-2.5 transition-colors", showing === "/connect/you" ? "bg-white/14" : "hover:bg-white/8")}>
        <Avatar who={me} size={42} className="ring-2 ring-white/40" />
        <span className="min-w-0"><span className="block truncate text-[15.5px] font-semibold">{me.name}</span><span className="block text-[13.5px] text-white/70">You and settings</span></span>
      </Link>
    </nav>
  );
}
