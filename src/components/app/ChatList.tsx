"use client";

import { useState } from "react";
import Link from "next/link";
import { markChat } from "@/app/connect/actions";
import type { Thread } from "@/lib/app/visits";
import { useT } from "../Language";
import { cx } from "../ui";
import { useAct } from "./client";
import { Avatar } from "./kit";
import { Peek, useHold } from "./Peek";
import { SwipeGroup, SwipeRow } from "./SwipeRow";

/** The chats. Swiping one marks it as read, or as unread to come back to. Holding one shows the newest messages without marking them as read. */
export function ChatList({ list, family, current }: { list: (Thread & { when: string })[]; family: boolean; /** The chat open beside the list, on a computer. */ current?: string }) {
  const t = useT();
  const { act } = useAct();
  const [held, setHeld] = useState<{ id: string; from: DOMRect } | null>(null);
  const chat = list.find((x) => x.person.id === held?.id);
  const name = (x: Thread) => (family ? t("{name}’s chat", { name: x.person.first }) : x.person.name);
  const mark = (x: Thread) => act(() => markChat(x.person.id, !x.unread));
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
                <span className="flex items-baseline justify-between gap-2"><span className="truncate font-display text-[17px] font-semibold text-fg">{name(x)}</span>{x.last ? <span className="shrink-0 text-[13px] text-fg/55">{x.when}</span> : null}</span>
                <span className="mt-0.5 flex items-center justify-between gap-3"><span dir="auto" className={`min-w-0 flex-1 truncate text-[15px] rtl:text-right ${x.unread ? "font-semibold text-fg" : "text-fg/65"}`}>{x.last ? (x.last.mine ? t("You: {message}", { message: x.last.text }) : x.last.text) : t("Say hello to your visitor and our team")}</span>{x.unread ? <span className="inline-flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full bg-lime-500 px-1.5 text-[13px] font-bold text-navy-900">{x.unread}</span> : null}</span>
              </span>
            </>
          );
          const hold = (from: DOMRect) => setHeld((was) => was ?? { id: x.person.id, from });
          if (!x.heard) return <HoldLink key={x.person.id} href={href} className={look} hold={x.last ? hold : undefined}>{inside}</HoldLink>;
          return (
            <SwipeRow key={x.person.id} guide="chat" href={href} className={look} onHold={hold} actions={[{ label: x.unread ? t("Mark as read") : t("Mark as unread"), icon: x.unread ? "read" : "unread", tone: "blue", run: (close) => { close(); mark(x); } }]}>
              {inside}
            </SwipeRow>
          );
        })}
      </SwipeGroup>
      {held && chat ? (
        <Peek
          from={held.from}
          label={name(chat)}
          close={() => setHeld(null)}
          actions={[{ label: t("Open the chat"), icon: "chat", href: `/connect/messages/${chat.person.id}` }, ...(chat.heard ? [{ label: chat.unread ? t("Mark as read") : t("Mark as unread"), icon: chat.unread ? "read" : "unread", run: () => mark(chat) } as const] : [])]}
        >
          <div className="mb-4 flex items-center gap-3"><Avatar who={chat.person} size={46} /><h2 className="min-w-0 flex-1 truncate text-[19px] font-semibold">{name(chat)}</h2><span className="text-[13px] text-fg/65">{chat.when}</span></div>
          <div className="space-y-1.5">{chat.recent.map((m) => <p key={m.id} dir="auto" className={cx("w-fit max-w-[88%] whitespace-pre-line break-words rounded-[1.3rem] px-4 py-2.5 text-[16px] leading-snug", m.mine ? "ms-auto rounded-ee-md bg-pick text-white" : "rounded-es-md bg-card text-fg")}>{m.text}</p>)}</div>
        </Peek>
      ) : null}
    </div>
  );
}

/** A chat nobody has answered yet has nothing to swipe for, but can still be held. */
function HoldLink({ hold, ...rest }: { hold?: (from: DOMRect) => void } & React.ComponentProps<typeof Link>) {
  return <Link data-guide="chat" {...rest} {...useHold(hold)} />;
}
