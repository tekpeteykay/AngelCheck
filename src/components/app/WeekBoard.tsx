"use client";

import Link from "next/link";
import { useState } from "react";
import type { VisitView } from "@/lib/app/visits";
import { addDays, clock, dayKey, dayMonth, dayNames, longDay, weekday } from "@/lib/app/time";
import { minutesLabel, statusLabel, type VisitStatus } from "@/lib/app/words";
import { cx } from "../ui";
import { AppIcon } from "./AppIcon";

const look: Record<VisitStatus, string> = {
  requested: "bg-warn text-warn-fg",
  confirmed: "bg-ok text-ok-fg",
  on_way: "bg-pick text-white",
  arrived: "bg-pick text-white",
  finished: "bg-well-2 text-fg",
  no_answer: "bg-bad-soft text-bad",
  cancelled: "bg-fg/5 text-fg/70",
};
const noon = (day: string) => `${day}T12:00:00Z`;

/** The office's whole week side by side, on a computer. On a phone, WeekStrip shows one day at a time. */
export function WeekBoard({ visits }: { visits: VisitView[] }) {
  const today = dayKey();
  const monday = addDays(today, 1 - weekday(today));
  const [start, setStart] = useState(monday);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const arrow = "tap inline-flex h-11 w-11 items-center justify-center rounded-full bg-card/70 text-fg";
  const week = visits.map((v) => ({ v, day: dayKey(v.starts_at) })).filter((x) => x.day >= days[0] && x.day <= days[6]).sort((a, b) => a.v.starts_at.localeCompare(b.v.starts_at));
  const nobody = week.filter((x) => x.v.status === "requested").length;
  return (
    <section className="tray !p-4" aria-label="The week">
      <div className="mb-4 flex items-center gap-2">
        <h2 className="flex-1 px-1 text-[20px] font-semibold text-fg">{dayMonth(noon(days[0]))} to {dayMonth(noon(days[6]))}<span className="ms-3 text-[14.5px] font-normal text-fg/65">{week.length} {week.length === 1 ? "visit" : "visits"}{nobody ? `, ${nobody} without a visitor` : ""}</span></h2>
        {start !== monday ? <button type="button" onClick={() => setStart(monday)} className="btn btn-sm btn-line">This week</button> : null}
        <button type="button" aria-label="Week before" onClick={() => setStart(addDays(start, -7))} className={arrow}><AppIcon name="chevronLeft" size={19} /></button>
        <button type="button" aria-label="Week after" onClick={() => setStart(addDays(start, 7))} className={arrow}><AppIcon name="chevronRight" size={19} /></button>
      </div>
      <ol className="grid grid-cols-7 gap-2">
        {days.map((day, i) => (
          <li key={day} aria-label={longDay(noon(day))} className={cx("min-h-56 min-w-0 rounded-[1.3rem] p-1.5", day === today ? "bg-card" : "bg-card/45")}>
            <p className={cx("mb-2 flex items-center justify-between rounded-full px-2.5 py-1 text-[13.5px] font-semibold", day === today ? "bg-pick text-white" : "text-fg/75")}><span>{dayNames[i].slice(0, 3)}</span><span className="text-[15px] tabular-nums">{Number(day.slice(8))}</span></p>
            <ul className="space-y-1.5">
              {week.filter((x) => x.day === day).map(({ v }) => {
                const late = v.late && v.status === "confirmed";
                return (
                  <li key={v.id}>
                    <Link href={`/connect/visits/${v.id}`} data-guide="visit" title={`${clock(v.starts_at)}, ${v.person.name}, ${minutesLabel(v.minutes)}. ${v.staff?.name ?? "No visitor yet"}. ${late ? "Running late" : statusLabel[v.status]}.`} className={cx("tap block rounded-[1rem] px-2.5 py-2 text-[13.5px] leading-tight hover:brightness-95 dark:hover:brightness-115", late ? "bg-warn text-warn-fg" : look[v.status])}>
                      <span className="flex items-center gap-1 font-bold tabular-nums">{clock(v.starts_at)}{v.status === "finished" ? <AppIcon name="tick" size={13} /> : v.status === "no_answer" ? <AppIcon name="alert" size={13} /> : v.status === "on_way" || v.status === "arrived" ? <span className="live-dot ms-1" /> : null}</span>
                      <span className="mt-0.5 block truncate text-[14px] font-semibold">{v.person.name}</span>
                      <span className="block truncate opacity-85">{v.staff?.first ?? "No visitor"}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </li>
        ))}
      </ol>
      <ul aria-hidden className="mt-3.5 flex flex-wrap gap-x-5 gap-y-1 px-1 text-[13.5px] text-fg/70">
        {([["requested", "Needs a visitor"], ["confirmed", "Confirmed"], ["arrived", "Happening now"], ["finished", "Finished"], ["no_answer", "No answer"]] as const).map(([s, words]) => <li key={s} className="flex items-center gap-2"><span className={cx("h-3.5 w-3.5 rounded-full ring-1 ring-fg/15", look[s])} />{words}</li>)}
      </ul>
    </section>
  );
}
