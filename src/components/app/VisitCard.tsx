"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type CSSProperties, type MouseEvent, type ReactNode } from "react";
import type { VisitView } from "@/lib/app/visits";
import { clock, dayKey, friendlyTime } from "@/lib/app/time";
import { liveStatuses, minutesLabel, moodLabel } from "@/lib/app/words";
import { listed } from "@/lib/i18n/translate";
import { useT } from "../Language";
import { AppIcon } from "./AppIcon";
import { ChangeVisit } from "./ClientVisit";
import { Avatar, Status, StepBars } from "./kit";
import { closeCard, openCard, sawScreen } from "./opening";
import { Peek, useHold, type PeekAction } from "./Peek";
import { SwipeRow } from "./SwipeRow";

const page = (v: VisitView) => `/connect/visits/${v.id}`;

/** Holding a visit shows it at a glance, with shortcuts. `panel` is where changing or cancelling it happens, also for a swipe. */
function useVisit(v: VisitView) {
  const t = useT();
  const [from, setFrom] = useState<DOMRect | null>(null);
  const [panel, setPanel] = useState<{ open: "move" | "cancel"; close?: () => void } | null>(null);
  const actions: PeekAction[] = [
    { label: t("Open the visit"), icon: "diary", href: page(v) },
    { label: t("Send a message"), icon: "chat", href: `/connect/messages/${v.person.id}` },
    ...(v.change ? ([{ label: t("Change time"), icon: "clock", run: () => setPanel({ open: "move" }) }, { label: t("Cancel visit"), icon: "bin", red: true, run: () => setPanel({ open: "cancel" }) }] as const) : []),
  ];
  const done = v.tasks.filter((x) => x.done_at).length;
  const live = liveStatuses.includes(v.status);
  const extra = (
    <>
      {from ? (
        <Peek from={from} label={v.title} actions={actions} close={() => setFrom(null)}>
          <div className="flex items-start justify-between gap-3">
            <span className="flex -space-x-3"><Avatar who={v.person} size={54} className="ring-[3px] ring-sheet" />{v.staff ? <Avatar who={v.staff} size={54} className="ring-[3px] ring-sheet" /> : null}</span>
            <Status status={v.status} late={v.late} />
          </div>
          <h2 className="mt-4 text-[22px] font-semibold leading-tight">{v.title}</h2>
          <p className="mt-1 text-[16px] text-fg/75">{listed([friendlyTime(v.starts_at, t), minutesLabel(v.minutes, t)], t)}</p>
          {v.expected ? <p className="mt-1 text-[16px] font-semibold">{t("Expected at about {time}", { time: clock(v.expected) })}</p> : null}
          <p className="mt-1 text-[16px] text-fg/75">{v.staff ? t("with {name}", { name: v.staff.name }) : t("No visitor yet")}</p>
          {v.status !== "cancelled" && v.status !== "no_answer" ? <div className="mt-4"><StepBars status={v.status} /></div> : null}
          {v.update ? (
            <p dir="auto" className="mt-4 line-clamp-4 text-[15.5px] leading-relaxed"><strong className="font-semibold">{moodLabel(v.update.mood, t)}.</strong> {v.update.note}</p>
          ) : v.tasks.length ? (
            <ul className="mt-4 space-y-1.5 text-[15px]">
              {live ? <li className="font-semibold">{t("{n} of {total} things done", { n: done, total: v.tasks.length })}</li> : null}
              {v.tasks.slice(0, 4).map((x, i) => <li key={i} className="flex items-center gap-2.5"><AppIcon name="tick" size={16} className={x.done_at ? "shrink-0 text-accent" : "shrink-0 text-fg/30"} />{t(x.label)}</li>)}
            </ul>
          ) : null}
        </Peek>
      ) : null}
      {panel ? <ChangeVisit id={v.id} date={dayKey(v.starts_at)} time={clock(v.starts_at)} office={v.change === "office"} name={v.person.first} payment={v.payment} open={panel.open} close={() => { panel.close?.(); setPanel(null); }} /> : null}
    </>
  );
  return { peek: (at: DOMRect) => setFrom((x) => x ?? at), setPanel, extra };
}

/** Whether a click will open the page here, and not in another tab. */
const here = (e: MouseEvent) => !e.defaultPrevented && !e.metaKey && !e.ctrlKey && !e.shiftKey && e.button === 0;

/** A visit as a card that opens into its page, and that can be held for a quick look. */
export function VisitCard({ v, className, style, guide, children }: { v: VisitView; className?: string; style?: CSSProperties; guide?: string; children: ReactNode }) {
  const { peek, extra } = useVisit(v);
  return (
    <>
      <Link href={page(v)} data-card={v.id} data-guide={guide} className={className} style={style} {...useHold(peek)} onClick={(e) => { if (here(e)) void openCard(e.currentTarget, v.id, v.cover); }}>{children}</Link>
      {extra}
    </>
  );
}

/** One visit in a list. Holding it gives a quick look, and while it can still be moved or cancelled, swiping it uncovers a button for each. */
export function VisitRow({ v, show = "person", href, guide = "visit" }: { v: VisitView; show?: "person" | "both"; href?: string; guide?: string }) {
  const t = useT();
  const { peek, setPanel, extra } = useVisit(v);
  const face = show === "person" && v.staff ? v.staff : v.person;
  const look = "leaf tap flex items-center gap-3.5 p-3.5";
  const inside = (
    <>
      <Avatar who={face} size={50} />
      <span className="min-w-0 flex-1">
        <span className="block break-words font-display text-[16.5px] font-semibold leading-snug text-fg">{show === "both" ? v.person.name : v.title}</span>
        <span className="mt-0.5 block text-[14px] leading-snug text-fg/65">
          {friendlyTime(v.starts_at, t)}
          {show === "both" ? ` · ${v.staff ? v.staff.first : t("No visitor yet")}` : v.staff ? ` · ${v.staff.first}` : ""}
        </span>
        <span className="mt-2 flex flex-wrap gap-1.5">
          <Status status={v.status} late={v.late} />
          {v.payment === "due" ? <span className="inline-flex h-8 items-center rounded-full bg-warn px-3 text-[13px] font-semibold text-warn-fg">{t("To pay")}</span> : null}
        </span>
      </span>
      <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-well text-fg">
        <AppIcon name="chevronRight" size={18} className="icon-directional" />
      </span>
    </>
  );
  const open = (el: HTMLElement) => { if (!href) void openCard(el, v.id, v.cover); };
  const hold = useHold(v.change ? undefined : peek);
  if (!v.change) return <><Link href={href ?? page(v)} data-card={v.id} data-guide={guide} className={look} {...hold} onClick={(e) => { if (here(e)) open(e.currentTarget); }}>{inside}</Link>{extra}</>;
  return (
    <>
      <SwipeRow
        href={href ?? page(v)}
        guide={guide}
        card={v.id}
        className={look}
        onTap={open}
        onHold={peek}
        actions={[
          { label: t("Change time"), icon: "clock", tone: "blue", run: (close) => setPanel({ open: "move", close }) },
          { label: t("Cancel visit"), icon: "close", tone: "red", run: (close) => setPanel({ open: "cancel", close }) },
        ]}
      >
        {inside}
      </SwipeRow>
      {extra}
    </>
  );
}

/** The back button on a visit's page. It returns to the very card that was tapped, so nobody loses their place. */
export function BackToCard({ id, href }: { id: string; href: string }) {
  const t = useT();
  const router = useRouter();
  return (
    <Link href={href} aria-label={t("Back")} onClick={(e) => { if (here(e) && closeCard(id, () => router.back(), () => router.refresh())) e.preventDefault(); }} className="glass-chip tap inline-flex h-11 w-11 items-center justify-center rounded-full">
      <AppIcon name="chevronLeft" size={22} className="icon-directional" />
    </Link>
  );
}

/** Keeps note of the last screens, for BackToCard. Once in the app's frame. */
export function ScreenTrail() {
  const path = usePathname();
  useEffect(() => sawScreen(path), [path]);
  return null;
}
