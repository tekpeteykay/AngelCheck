// Visits happen in the UK, so every date and time in the app is UK time, wherever the family is.

import { dateLocale, type Lang } from "../i18n/config";
import { inEnglish, type T } from "../i18n/translate";

const ZONE = "Europe/London";

/** The time now, in milliseconds. */
export const nowMs = () => Date.now();

type When = string | Date;
const d = (v: When) => (typeof v === "string" ? new Date(v) : v);

const clockTime = new Intl.DateTimeFormat("en-GB", { timeZone: ZONE, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
/** "14:30", the same in every language. */
export const clock = (v: When) => clockTime.format(d(v));

/** A date in the reader's language. Without a `t` it is English, for the office. */
const fmt = (o: Intl.DateTimeFormatOptions) => {
  const made = new Map<Lang, Intl.DateTimeFormat>();
  return (v: When, t: T = inEnglish) => {
    if (!made.has(t.lang)) made.set(t.lang, new Intl.DateTimeFormat(dateLocale(t.lang), { timeZone: ZONE, ...o }));
    return made.get(t.lang)!.format(d(v));
  };
};
export const longDay = fmt({ weekday: "long", day: "numeric", month: "long" });
export const shortDay = fmt({ weekday: "short", day: "numeric", month: "short" });
/** "3 Jan" */
export const dayMonth = fmt({ day: "numeric", month: "short" });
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

/** Moves a "2026-12-24" date by whole months. The 31st becomes the last day of a shorter month. */
export function addMonths(key: string, n: number) {
  const [y, m, day] = key.split("-").map(Number);
  const last = new Date(Date.UTC(y, m + n, 0, 12)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + n, Math.min(day, last), 12)).toISOString().slice(0, 10);
}
/** Whole days from today until a date. Negative once it has passed. */
export const daysUntil = (key: string) => Math.round((Date.parse(key) - Date.parse(dayKey())) / 86400_000);

/** 1 = Monday … 7 = Sunday. */
export const weekday = (key: string) => new Date(`${key}T12:00:00Z`).getUTCDay() || 7;
export const dayNames = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const longName = fmt({ weekday: "long" });
const shortName = fmt({ weekday: "short" });
/** The name of a day, 1 = Monday … 7 = Sunday. */
export const dayName = (n: number, t: T, short = false) => (short ? shortName : longName)(`2024-01-0${n}T12:00:00Z`, t);
/** "Monday, Wednesday and Friday" */
export const listOf = (items: string[], t: T) => new Intl.ListFormat(dateLocale(t.lang), { type: "conjunction" }).format(items);

/** The moment when UK clocks show this date and time. */
export function ukTime(key: string, time: string): Date {
  const guess = new Date(`${key}T${time}:00Z`);
  const shown = (x: Date) => Date.parse(`${dayKey(x)}T${clock(x)}:00Z`);
  const first = new Date(guess.getTime() - (shown(guess) - guess.getTime()));
  return new Date(first.getTime() - (shown(first) - guess.getTime()));
}

export function friendlyDay(v: When, t: T = inEnglish) {
  const k = dayKey(v);
  const today = dayKey();
  if (k === today) return t("Today");
  if (k === addDays(today, 1)) return t("Tomorrow");
  if (k === addDays(today, -1)) return t("Yesterday");
  return shortDay(v, t);
}
export const friendlyTime = (v: When, t: T = inEnglish) => t("{day}, {time}", { day: friendlyDay(v, t), time: clock(v) });

export function ago(v: When, t: T = inEnglish) {
  const m = Math.round((Date.now() - d(v).getTime()) / 60000);
  if (m < 1) return t("Just now");
  if (m < 60) return t("{n} min ago", { n: m });
  if (m < 60 * 12) return t("{n} hr ago", { n: Math.round(m / 60) });
  return friendlyTime(v, t);
}

export type DayPart = "night" | "morning" | "afternoon" | "evening";
export function dayPart(): DayPart {
  const h = Number(clock(new Date()).slice(0, 2));
  return h < 5 ? "night" : h < 12 ? "morning" : h < 18 ? "afternoon" : "evening";
}

export function greeting(t: T = inEnglish) {
  const part = dayPart();
  return part === "night" || part === "morning" ? t("Good morning") : part === "afternoon" ? t("Good afternoon") : t("Good evening");
}
