"use client";

import { useState } from "react";
import { readNotices, tidyNotice } from "@/app/connect/actions";
import { useT } from "../Language";
import { AppIcon } from "./AppIcon";
import { Btn, useAct } from "./client";
import { SwipeGroup, SwipeRow, type SwipeAction } from "./SwipeRow";

export type NoticeRow = { id: string; title: string; body: string; url: string; icon: string; fresh: boolean; when: string };

/** Notifications that can be swiped away. `canArchive` is false until the database has a place for it (migration 0015). */
export function NoticeList({ list, archived, canArchive }: { list: NoticeRow[]; archived: boolean; canArchive: boolean }) {
  const t = useT();
  const { act } = useAct();
  const all = useAct();
  const [gone, setGone] = useState<string[]>([]);
  // The row closes up at once, and comes back if it didn't work.
  const tidy = (id: string, how: Parameters<typeof tidyNotice>[1]) => (close: () => void) => {
    const back = () => { setGone((x) => x.filter((y) => y !== id)); close(); };
    setGone((x) => [...x, id]);
    act(async () => {
      try {
        const r = await tidyNotice(id, how);
        if (!r.ok) back();
        return r;
      } catch (e) {
        back();
        throw e;
      }
    });
  };
  const actions = (id: string): SwipeAction[] => [
    ...(archived ? [{ label: t("Put back"), icon: "putBack", tone: "blue", run: tidy(id, "back") } as const] : canArchive ? [{ label: t("Archive"), icon: "archive", tone: "blue", run: tidy(id, "archive") } as const] : []),
    { label: t("Delete"), icon: "bin", tone: "red", run: tidy(id, "delete") },
  ];
  return (
    <>
      {list.some((n) => n.fresh) ? <div className="mb-3 flex justify-end"><Btn sm tone="line" icon="tick" busy={all.busy} onClick={() => all.act(() => readNotices())}>{t("Mark all as read")}</Btn></div> : null}
      <div className="tray !py-[0.3rem]">
        <SwipeGroup>
          {list.map((n) => (
            <div key={n.id} className="cx-fold" data-gone={gone.includes(n.id) || undefined} inert={gone.includes(n.id)}>
              <div>
                <SwipeRow href={n.url} guide="notice" onTap={() => { if (n.fresh) void readNotices(n.id).catch(() => {}); }} actions={actions(n.id)} className="leaf tap flex items-start gap-3.5 p-4">
                  <span className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${n.icon === "alert" ? "bg-bad-soft text-bad" : n.fresh ? "bg-lime-500 text-navy-900" : "bg-well text-accent"}`}><AppIcon name={n.icon} size={21} /></span>
                  <span className="min-w-0 flex-1">
                    <span dir="auto" className="block font-display text-[16px] rtl:text-right font-semibold leading-snug text-fg">{n.title}</span>
                    <span dir="auto" className="mt-0.5 block text-[14.5px] rtl:text-right leading-snug text-fg/70">{n.body}</span>
                    <span className="mt-1 block text-[13px] text-fg/55">{n.when}</span>
                  </span>
                  {n.fresh ? <span role="img" aria-label={t("New")} className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-accent" /> : null}
                </SwipeRow>
              </div>
            </div>
          ))}
        </SwipeGroup>
      </div>
    </>
  );
}
