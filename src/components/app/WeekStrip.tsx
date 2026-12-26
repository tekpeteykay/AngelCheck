"use client";

import Link from "next/link";
import { Children, useState, type ReactNode } from "react";
import { addDays, dayKey, dayName, longDay, monthYear, weekday } from "@/lib/app/time";
import { cx } from "../ui";
import { AppIcon } from "./AppIcon";
import { useT } from "../Language";
import { inside } from "@/lib/i18n/translate";

type Mark = { id: string; at: string; off?: boolean };

/** Seven days on a lime mist, with a dot under each day that has a visit. */
export function DayPicker({ value, onChange, marks = [], min }: { value: string; onChange: (d: string) => void; marks?: string[]; min?: string }) {
  const t = useT();
  const today = dayKey();
  const [start, setStart] = useState(() => addDays(value, 1 - weekday(value)));
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const canBack = !min || addDays(start, -1) >= min;
  const arrow = "tap inline-flex h-11 w-11 items-center justify-center rounded-full bg-card/65 disabled:opacity-35";
  return (
    <div data-guide="day" className="mist-lime rounded-[1.6rem] p-3 text-fg">
      <div className="mb-2 flex items-center justify-between">
        <button type="button" aria-label={t("Week before")} disabled={!canBack} onClick={() => setStart(addDays(start, -7))} className={arrow}><AppIcon name="chevronLeft" size={19} className="icon-directional" /></button>
        <p className="font-display text-[16.5px] font-semibold">{monthYear(`${days[3]}T12:00:00Z`, t)}</p>
        <button type="button" aria-label={t("Week after")} onClick={() => setStart(addDays(start, 7))} className={arrow}><AppIcon name="chevronRight" size={19} className="icon-directional" /></button>
      </div>
      <div className="grid grid-cols-7">
        {days.map((d, i) => {
          const on = d === value;
          const gone = !!min && d < min;
          return (
            <button key={d} type="button" disabled={gone} aria-pressed={on} aria-label={marks.includes(d) ? t("{day}, has a visit", { day: longDay(`${d}T12:00:00Z`, t) }) : longDay(`${d}T12:00:00Z`, t)} onClick={() => onChange(d)} className={cx("tap mx-auto flex w-full max-w-12 flex-col items-center rounded-full py-2.5 transition-colors", on ? "bg-white dark:bg-pick shadow-[0_10px_20px_-12px_rgba(8,21,64,0.6)]" : gone && "opacity-35")}>
              <span className="text-[12.5px] text-fg/70 rtl:text-[11px]">{dayName(i + 1, t, true)}</span>
              <span className={cx("mt-0.5 font-display text-[19px] font-semibold tabular-nums", d === today && !on && "underline decoration-2 underline-offset-4")}>{Number(d.slice(8))}</span>
              <span className={cx("mt-1 h-1.5 w-1.5 rounded-full", marks.includes(d) ? "bg-accent" : "bg-transparent")} />
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** The week, with that day's visits underneath. Children are the visit rows, in the same order as `visits`. */
export function WeekStrip({ visits, children, empty, bookLink }: { visits: Mark[]; children: ReactNode; empty: string; bookLink?: boolean }) {
  const t = useT();
  const shown = visits.filter((v) => !v.off);
  const today = dayKey();
  const [day, setDay] = useState(today);
  const rows = Children.toArray(children).filter((_, i) => shown[i] && dayKey(shown[i].at) === day);
  return (
    <div className="tray space-y-2">
      <DayPicker value={day} onChange={setDay} marks={shown.map((v) => dayKey(v.at))} />
      {rows.length ? rows : (
        <div className="leaf flex items-center justify-between gap-3 p-4">
          <p className="text-[15px] text-fg/70">{day === today ? t("Nothing on today.") : empty}</p>
          {bookLink && day > today ? <Link href={`/connect/book?day=${day}`} className="btn btn-sm btn-navy">{t("Book {day}", { day: day === addDays(today, 1) ? inside(t("Tomorrow"), t) : dayName(weekday(day), t, true) })}</Link> : null}
        </div>
      )}
    </div>
  );
}
