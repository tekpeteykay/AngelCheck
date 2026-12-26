"use client";

import Link from "next/link";
import { markChat } from "@/app/connect/actions";
import type { Thread } from "@/lib/app/visits";
import { useT } from "../Language";
import { cx } from "../ui";
import { useAct } from "./client";
import { Avatar } from "./kit";
import { SwipeGroup, SwipeRow } from "./SwipeRow";

/** The chats. Swiping one marks it as read, or as unread to come back to. */
export function ChatList({ list, family, current }: { list: (Thread & { when: string })[]; family: boolean; /** The chat open beside the list, on a computer. */ current?: string }) {
  const t = useT();
  const { act } = useAct();
  return (
    <div className="cx-in tray space-y-2">
      <SwipeGroup>
        {list.map((x) => {
          const href = `/connect/messages/${x.person.id}`;
          const look = cx("leaf tap flex items-center gap-3.5 p-3.5", x.person.id === current && "shadow-[inset_0_0_0_2px_var(--color-accent)]");
          const inside = (
            <>
              <Avatar who={x.person} size={56} />
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-2"><span className="truncate font-display text-[17px] font-semibold text-fg">{family ? t("{name}’s chat", { name: x.person.first }) : x.person.name}</span>{x.last ? <span className="shrink-0 text-[13px] text-fg/55">{x.when}</span> : null}</span>
                <span className="mt-0.5 flex items-center justify-between gap-3"><span dir="auto" className={`min-w-0 flex-1 truncate text-[15px] rtl:text-right ${x.unread ? "font-semibold text-fg" : "text-fg/65"}`}>{x.last ? (x.last.mine ? t("You: {message}", { message: x.last.text }) : x.last.text) : t("Say hello to your visitor and our team")}</span>{x.unread ? <span className="inline-flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full bg-lime-500 px-1.5 text-[13px] font-bold text-navy-900">{x.unread}</span> : null}</span>
              </span>
            </>
          );
          if (!x.heard) return <Link key={x.person.id} data-guide="chat" href={href} className={look}>{inside}</Link>;
          return (
            <SwipeRow key={x.person.id} guide="chat" href={href} className={look} actions={[{ label: x.unread ? t("Mark as read") : t("Mark as unread"), icon: x.unread ? "read" : "unread", tone: "blue", run: (close) => { close(); act(() => markChat(x.person.id, !x.unread)); } }]}>
              {inside}
            </SwipeRow>
          );
        })}
      </SwipeGroup>
    </div>
  );
}
