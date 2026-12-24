// Visits happen in the UK, so every date and time in the app is UK time, wherever the family is.

const ZONE = "Europe/London";

/** The time now, in milliseconds. */
export const nowMs = () => Date.now();

type When = string | Date;
const d = (v: When) => (typeof v === "string" ? new Date(v) : v);
const fmt = (o: Intl.DateTimeFormatOptions) => {
  const f = new Intl.DateTimeFormat("en-GB", { timeZone: ZONE, ...o });
  return (v: When) => f.format(d(v));
};

export const clock = fmt({ hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
export const longDay = fmt({ weekday: "long", day: "numeric", month: "long" });
export const shortDay = fmt({ weekday: "short", day: "numeric", month: "short" });
export const monthYear = fmt({ month: "long", year: "numeric" });
const isoParts = new Intl.DateTimeFormat("en-CA", { timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit" });

/** "2026-12-24", the UK date of a moment. */
export const dayKey = (v: When = new Date()) => isoParts.format(d(v));

/** Moves a "2026-12-24" date by whole days. */
export function addDays(key: string, n: number) {
  const x = new Date(`${key}T12:00:00Z`);
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
}

/** 1 = Monday … 7 = Sunday. */
export const weekday = (key: string) => new Date(`${key}T12:00:00Z`).getUTCDay() || 7;
export const dayNames = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/** The moment when UK clocks show this date and time. */
export function ukTime(key: string, time: string): Date {
  const guess = new Date(`${key}T${time}:00Z`);
  const shown = (x: Date) => Date.parse(`${dayKey(x)}T${clock(x)}:00Z`);
  const first = new Date(guess.getTime() - (shown(guess) - guess.getTime()));
  return new Date(first.getTime() - (shown(first) - guess.getTime()));
}

export function friendlyDay(v: When, from: When = new Date()) {
  const k = dayKey(v);
  const t = dayKey(from);
  if (k === t) return "Today";
  if (k === addDays(t, 1)) return "Tomorrow";
  if (k === addDays(t, -1)) return "Yesterday";
  return shortDay(v);
}
export const friendlyTime = (v: When) => `${friendlyDay(v)}, ${clock(v)}`;

export function ago(v: When) {
  const m = Math.round((Date.now() - d(v).getTime()) / 60000);
  if (m < 1) return "Just now";
  if (m < 60) return `${m} min ago`;
  if (m < 60 * 12) return `${Math.round(m / 60)} hr ago`;
  return friendlyTime(v);
}

export function greeting() {
  const h = Number(clock(new Date()).slice(0, 2));
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}
