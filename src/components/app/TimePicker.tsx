"use client";

import { cx } from "../ui";

const parts: [string, string[]][] = [
  ["Morning", ["09:00", "09:30", "10:00", "10:30", "11:00", "11:30"]],
  ["Afternoon", ["12:00", "13:00", "14:00", "14:30", "15:00", "16:00"]],
  ["Evening", ["17:00", "17:30", "18:00", "18:30"]],
];

export function TimePicker({ value, onChange }: { value: string; onChange: (t: string) => void }) {
  const known = parts.some(([, t]) => t.includes(value));
  return (
    <div className="space-y-4">
      {parts.map(([name, times], i) => (
        <div key={name}>
          <p className="mb-2 px-1 text-[14.5px] font-semibold text-navy-900">{name}</p>
          <div className="grid grid-cols-3 gap-2">
            {(!known && value && i === 0 ? [value, ...times] : times).map((t) => (
              <button key={t} type="button" aria-pressed={t === value} onClick={() => onChange(t)} className={cx("tap min-h-12 rounded-2xl text-[16px] font-semibold tabular-nums transition-colors", t === value ? "bg-navy-800 text-white" : "bg-white text-navy-900 ring-1 ring-navy-900/10")}>{t}</button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
