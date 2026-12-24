"use client";

import { useEffect, useRef, useState } from "react";
import { markRead, sendMessage } from "@/app/connect/actions";
import type { Mini } from "@/lib/app/visits";
import { cx } from "../ui";
import { AppIcon } from "./AppIcon";
import { Spinner, useAct } from "./client";
import { Avatar } from "./kit";

export type Bubble = { id: string; text: string; mine: boolean; day: string; time: string; who: Mini | null; role: string };

export function Chat({ personId, bubbles, ideas }: { personId: string; bubbles: Bubble[]; ideas: string[] }) {
  const [text, setText] = useState("");
  const { busy, act } = useAct();
  const end = useRef<HTMLDivElement>(null);
  const last = bubbles.at(-1)?.id;
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
    void markRead(personId).catch(() => {});
  }, [last, personId]);
  const send = (t: string) => { if (t.trim() && !busy) act(() => sendMessage(personId, t), () => setText("")); };
  return (
    <>
      <div className="no-scrollbar flex-1 overflow-y-auto px-[1.15rem] pb-3">
        {!bubbles.length ? <p className="mx-auto mt-16 max-w-[17rem] text-center text-[16px] leading-relaxed text-navy-900/70">Say hello. Everyone looking after this person can read what you write here.</p> : null}
        {bubbles.map((b, i) => {
          const before = bubbles[i - 1];
          const same = before && before.day === b.day && before.who?.id === b.who?.id;
          return (
            <div key={b.id}>
              {before?.day !== b.day ? <p className="my-4 text-center text-[13px] font-medium text-navy-900/60">{b.day}</p> : null}
              <div className={cx("flex items-end gap-2", b.mine && "flex-row-reverse", same ? "mt-1" : "mt-4")}>
                {!b.mine ? (b.who && !same ? <Avatar who={b.who} size={32} className="self-start" /> : <span className="w-8 shrink-0" />) : null}
                <div className="max-w-[78%]">
                  {!b.mine && !same ? <p className="mb-1 px-1 text-[13px] text-navy-900/65"><strong className="font-semibold text-navy-900">{b.who?.first ?? "Someone who left"}</strong> · {b.role}</p> : null}
                  <div className={cx("rounded-[1.4rem] px-4 py-2.5 text-[16px] leading-snug", b.mine ? "rounded-br-md bg-navy-800 text-white" : "glass rounded-bl-md text-navy-900")}>
                    <p className="whitespace-pre-line break-words select-text">{b.text}</p>
                    <p className={cx("mt-0.5 text-right text-[11.5px]", b.mine ? "text-white/65" : "text-navy-900/55")}>{b.time}</p>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
        <div ref={end} className="h-1" />
      </div>
      <div className="px-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
        {!text ? <div className="no-scrollbar -mx-3 mb-2.5 flex gap-2 overflow-x-auto px-3">{ideas.map((t) => <button key={t} type="button" disabled={busy} onClick={() => setText(t)} className="glass tap min-h-11 shrink-0 rounded-full px-4 text-[14.5px] font-medium text-navy-900">{t}</button>)}</div> : null}
        <form className="glass flex items-end gap-2 rounded-[1.8rem] p-1.5" onSubmit={(e) => { e.preventDefault(); send(text); }}>
          <textarea aria-label="Your message" rows={1} value={text} maxLength={1500} onChange={(e) => setText(e.target.value)} placeholder="Write a message" className="max-h-32 min-h-12 flex-1 resize-none bg-transparent px-4 py-3 leading-snug text-navy-900 outline-none [field-sizing:content] placeholder:text-navy-900/50" />
          <button type="submit" aria-label="Send" disabled={busy || !text.trim()} className="tap inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-lime-500 text-navy-900 disabled:opacity-50">{busy ? <Spinner /> : <AppIcon name="send" size={22} />}</button>
        </form>
      </div>
    </>
  );
}
