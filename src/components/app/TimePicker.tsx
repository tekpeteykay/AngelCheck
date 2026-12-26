"use client";

import { cx } from "../ui";
import { useT } from "../Language";
import { say } from "@/lib/i18n/translate";

const parts: [string, string[]][] = [
  [say("Morning"), ["09:00", "09:30", "10:00", "10:30", "11:00", "11:30"]],
  [say("Afternoon"), ["12:00", "13:00", "14:00", "14:30", "15:00", "16:00"]],
  [say("Evening"), ["17:00", "17:30", "18:00", "18:30"]],
];

export function TimePicker({ value, onChange }: { value: string; onChange: (time: string) => void }) {
  const t = useT();
  const known = parts.some(([, times]) => times.includes(value));
  return (
    <div data-guide="time" className="space-y-4">
      {parts.map(([name, times], i) => (
        <div key={name}>
          <p className="mb-2 px-1 text-[14.5px] font-semibold text-fg">{t(name)}</p>
          <div className="grid grid-cols-3 gap-2">
            {(!known && value && i === 0 ? [value, ...times] : times).map((time) => (
              <button key={time} type="button" aria-pressed={time === value} onClick={() => onChange(time)} className={cx("tap min-h-12 rounded-2xl text-[16px] font-semibold tabular-nums transition-colors", time === value ? "bg-pick text-white" : "bg-card text-fg ring-1 ring-fg/10 dark:ring-fg/20")}>{time}</button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
