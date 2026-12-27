"use client";

import { useEffect, useRef, useState } from "react";
import { markRead, sendMessage } from "@/app/connect/actions";
import type { Mini } from "@/lib/app/visits";
import { cx } from "../ui";
import { AppIcon } from "./AppIcon";
import { Spinner, useAct } from "./client";
import { Avatar } from "./kit";
import { useT } from "../Language";

export type Bubble = { id: string; text: string; mine: boolean; /** Theirs: someone on the other side has seen it. */ read?: boolean; day: string; time: string; who: Mini | null; role: string };

export function Chat({ personId, bubbles, ideas }: { personId: string; bubbles: Bubble[]; ideas: string[] }) {
  const t = useT();
  const [text, setText] = useState("");
  const { busy, act } = useAct();
  const end = useRef<HTMLDivElement>(null);
  const last = bubbles.at(-1)?.id;
  // What was already here when the chat was opened stays still. Only what happens after that moves.
  const [old] = useState(() => ({ here: new Set(bubbles.map((b) => b.id)), read: new Set(bubbles.filter((b) => b.read).map((b) => b.id)) }));
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
    void markRead(personId).catch(() => {});
  }, [last, personId]);
  const send = (words: string) => { if (words.trim() && !busy) act(() => sendMessage(personId, words), () => setText("")); };
  return (
    <>
      <div className="no-scrollbar flex-1 overflow-y-auto px-[1.15rem] pb-3">
        {!bubbles.length ? <p className="mx-auto mt-16 max-w-[17rem] text-center text-[16px] leading-relaxed text-fg/70">{t("Say hello. Everyone looking after this person can read what you write here.")}</p> : null}
        {bubbles.map((b, i) => {
          const before = bubbles[i - 1];
          const same = before && before.day === b.day && before.who?.id === b.who?.id;
          return (
            <div key={b.id}>
              {before?.day !== b.day ? <p className="my-4 text-center text-[13px] font-medium text-fg/60">{b.day}</p> : null}
              <div className={cx("flex items-end gap-2", b.mine && "flex-row-reverse", !old.here.has(b.id) && "cx-float", same ? "mt-1" : "mt-4")}>
                {!b.mine ? (b.who && !same ? <Avatar who={b.who} size={32} className="self-start" /> : <span className="w-8 shrink-0" />) : null}
                <div className="max-w-[78%]">
                  {!b.mine && !same ? <p className="mb-1 px-1 text-[13px] text-fg/65"><strong className="font-semibold text-fg">{b.who?.first ?? t("Someone who left")}</strong> · {b.role}</p> : null}
                  <div className={cx("rounded-[1.4rem] px-4 py-2.5 text-[16px] leading-snug", b.mine ? "rounded-ee-md bg-pick text-white" : "glass rounded-es-md text-fg")}>
                    <p dir="auto" className="whitespace-pre-line break-words select-text">{b.text}</p>
                    <p className={cx("mt-0.5 text-end text-[11.5px]", b.mine ? "text-white/65 dark:text-white/85" : "text-fg/55")}>{b.time}{b.mine ? <Ticks read={!!b.read} draw={!old.read.has(b.id)} /> : null}</p>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
        <div ref={end} className="h-1" />
      </div>
      <div className="px-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
        {!text ? <div data-guide="ideas" className="no-scrollbar -mx-3 mb-2.5 flex gap-2 overflow-x-auto px-3">{ideas.map((idea) => <button key={idea} type="button" disabled={busy} onClick={() => setText(idea)} className="glass tap min-h-11 shrink-0 rounded-full px-4 text-[14.5px] font-medium text-fg">{idea}</button>)}</div> : null}
        <form data-guide="write" className="glass flex items-end gap-2 rounded-[1.8rem] p-1.5" onSubmit={(e) => { e.preventDefault(); send(text); }}>
          <textarea dir="auto" aria-label={t("Your message")} rows={1} value={text} maxLength={1500} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && window.matchMedia("(hover: hover) and (pointer: fine)").matches) { e.preventDefault(); send(text); } }} placeholder={t("Write a message")} className="max-h-32 min-h-12 flex-1 resize-none bg-transparent px-4 py-3 leading-snug text-fg outline-none [field-sizing:content] placeholder:text-fg/50" />
          <button type="submit" aria-label={t("Send")} disabled={busy || !text.trim()} className="tap inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-lime-500 text-navy-900 disabled:opacity-50">{busy ? <Spinner /> : <AppIcon name="send" size={22} className="icon-directional" />}</button>
        </form>
      </div>
    </>
  );
}

/** One tick once a message is sent. The second draws itself in lime when someone on the other side has read it. */
function Ticks({ read, draw }: { read: boolean; draw: boolean }) {
  const t = useT();
  return (
    <svg role="img" aria-label={read ? t("Read") : t("Sent")} viewBox="0 0 20 12" width={18} height={11} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={cx("ms-1 inline-block align-[-0.06em] transition-colors duration-500", read && "text-lime-400")}>
      <path d="m1.5 6.6 3.3 3.4L11.6 2" />
      {read ? <path d="m9.3 9.1.9.9L17.8 2" pathLength={1} className={draw ? "cx-read" : undefined} /> : null}
    </svg>
  );
}
