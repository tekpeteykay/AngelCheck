import { addDays, dayKey, dayMonth, ukTime, weekday } from "./time";
import type { Org, OrgSettings, Visit } from "./store";
import type { VisitStatus } from "./words";

// The numbers an organisation sees, worked out from its visits. Nothing here reads the database,
// so the pages, the PDFs, the spreadsheets and the demo all come from the same sums.

/** One visit, with only what an organisation may know. Someone who keeps their visits private has no name or mood here. */
export type OrgVisit = { id: string; ref: string; starts_at: string; minutes: number; actual: number | null; status: VisitStatus; onTime: boolean | null; mood: string | null; price: number | null; referral: string | null; name: string; ownRef: string };
export type Outcome = "done" | "ahead" | "none" | "cancelled";

/** `at` is the moment the report is made. A visit nobody has marked as finished stays "ahead" for the rest of its day. */
export const outcomeOf = (v: Pick<OrgVisit, "status">): Outcome => (v.status === "finished" ? "done" : v.status === "no_answer" ? "none" : v.status === "cancelled" ? "cancelled" : "ahead");
export const outcomeLabel: Record<Outcome, string> = { done: "Completed", ahead: "Still to come", none: "No answer", cancelled: "Cancelled" };

export function toOrgVisit(v: Visit, who: { referral: string; name: string; ownRef: string; mood: boolean } | null, rates: OrgSettings["rates"]): OrgVisit {
  const [came, left] = [v.times.arrived, v.times.finished].map((x) => (x ? Date.parse(x) : NaN));
  return {
    id: v.id,
    ref: v.ref,
    starts_at: v.starts_at,
    minutes: v.minutes,
    actual: v.status === "finished" && left >= came ? Math.round((left - came) / 60_000) : null,
    status: v.status,
    onTime: Number.isNaN(came) ? null : came <= Date.parse(v.starts_at) + 15 * 60_000,
    // The office reads each update first, so a mood shows once the update has been shared.
    mood: who?.mood && v.update_ok_at && v.update ? v.update.mood : null,
    price: v.org_price ?? rates[v.minutes] ?? null,
    referral: who?.referral ?? null,
    name: who?.name ?? "",
    ownRef: who?.ownRef ?? "",
  };
}

// ---------- the period on screen ----------
export type Range = { key: string; from: string; to: string; label: string };
export const monthStart = (key: string, back = 0) => {
  const [y, m] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 - back, 1, 12)).toISOString().slice(0, 10);
};
const isDay = (s: unknown): s is string => typeof s === "string" && /^20\d\d-\d\d-\d\d$/.test(s) && !Number.isNaN(Date.parse(s));
export const dayYear = (key: string) => `${dayMonth(`${key}T12:00:00Z`)} ${key.slice(0, 4)}`;
export const spanLabel = (from: string, to: string) => (from === to ? dayYear(from) : `${from.slice(0, 4) === to.slice(0, 4) ? dayMonth(`${from}T12:00:00Z`) : dayYear(from)} to ${dayYear(to)}`);

export const rangeChoices = [
  { key: "month", label: "This month" },
  { key: "last", label: "Last month" },
  { key: "quarter", label: "3 months" },
  { key: "year", label: "12 months" },
];
/** From the page's address. Both days are included. Dates of their own cover up to 2 years. */
export function readRange(q: Record<string, string | string[] | undefined>, today = dayKey()): Range {
  if (isDay(q.from) && isDay(q.to) && q.from <= q.to) {
    const from = [q.from, addDays(q.to, -731)].sort().at(-1)!;
    return { key: "own", from, to: q.to, label: spanLabel(from, q.to) };
  }
  const first = monthStart(today);
  const end = addDays(monthStart(today, -1), -1);
  const pick: Record<string, [string, string]> = { month: [first, end], last: [monthStart(today, 1), addDays(first, -1)], quarter: [monthStart(today, 2), end], year: [monthStart(today, 11), end] };
  const key = typeof q.p === "string" && q.p in pick ? q.p : "quarter";
  const [from, to] = pick[key];
  return { key, from, to, label: spanLabel(from, to) };
}
/** The moments a range starts and ends, in UK time. */
export const edges = (r: Pick<Range, "from" | "to">) => ({ from: ukTime(r.from, "00:00").getTime(), to: ukTime(addDays(r.to, 1), "00:00").getTime() });

// ---------- sums ----------
const share = (n: number, of: number) => (of ? Math.round((n / of) * 100) : null);
export const moodOrder = ["great", "good", "okay", "low"];

export type Bucket = { from: string; label: string; done: number; ahead: number; none: number; cancelled: number; minutes: number; well: number | null; felt: number };
export type OrgReport = {
  people: number;
  booked: number;
  done: number;
  ahead: number;
  none: number;
  cancelled: number;
  /** Of the visits we went to: the ones completed. Cancelled ones and ones still to come aren't counted. */
  completion: number | null;
  onTime: number | null;
  minutes: number;
  cost: number;
  /** Visits with no price set, so the cost leaves them out. */
  unpriced: number;
  moods: { id: string; n: number }[];
  buckets: Bucket[];
  by: "day" | "week" | "month";
};

export const minutesOf = (v: OrgVisit) => (outcomeOf(v) === "done" ? (v.actual ?? v.minutes) : 0);
export const priceOf = (v: OrgVisit, s: Pick<OrgSettings, "charge_no_answer">) => (outcomeOf(v) === "done" || (outcomeOf(v) === "none" && s.charge_no_answer) ? v.price : 0);

export function reportOf(list: OrgVisit[], r: Pick<Range, "from" | "to">, settings: Pick<OrgSettings, "charge_no_answer">, people: number, daily = false): OrgReport {
  const days = Math.round((Date.parse(r.to) - Date.parse(r.from)) / 86400_000) + 1;
  const by = daily ? "day" : days <= 100 ? "week" : "month";
  const start = (key: string) => (by === "day" ? key : by === "month" ? monthStart(key) : addDays(key, 1 - weekday(key)));
  const buckets: (Bucket & { good: number })[] = [];
  for (let k = start(r.from); k <= r.to; k = by === "month" ? monthStart(k, -1) : addDays(k, by === "day" ? 1 : 7)) buckets.push({ from: k, label: by === "month" ? new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "UTC" }).format(new Date(`${k}T12:00:00Z`)) : dayMonth(`${k}T12:00:00Z`), done: 0, ahead: 0, none: 0, cancelled: 0, minutes: 0, well: null, felt: 0, good: 0 });
  const n = { done: 0, ahead: 0, none: 0, cancelled: 0 };
  let [minutes, cost, unpriced, late, timed] = [0, 0, 0, 0, 0];
  const moods = new Map(moodOrder.map((m) => [m, 0]));
  for (const v of list) {
    const o = outcomeOf(v);
    n[o]++;
    minutes += minutesOf(v);
    const price = priceOf(v, settings);
    if (price === null) unpriced++;
    cost += price ?? 0;
    if (o === "done" && v.onTime !== null) {
      timed++;
      if (!v.onTime) late++;
    }
    const b = buckets.find((x) => x.from === start(dayKey(v.starts_at)));
    if (b) {
      b[o]++;
      b.minutes += minutesOf(v);
    }
    if (o === "done" && v.mood && moods.has(v.mood)) {
      moods.set(v.mood, moods.get(v.mood)! + 1);
      if (b) {
        b.felt++;
        if (v.mood === "great" || v.mood === "good") b.good++;
      }
    }
  }
  return {
    people, booked: list.length, ...n, completion: share(n.done, n.done + n.none), onTime: share(timed - late, timed), minutes, cost, unpriced,
    moods: moodOrder.map((id) => ({ id, n: moods.get(id)! })),
    buckets: buckets.map(({ good, ...b }) => ({ ...b, well: share(good, b.felt) })),
    by,
  };
}

// ---------- bills ----------
export type Period = { from: string; to: string; label: string };
/**
 * Every bill's days, newest first, from the first visit up to today. Bills already paid keep the days they
 * had, even if the organisation has since changed how often it pays.
 */
export function periodsOf(org: Pick<Org, "settings" | "paid">, first: string, today = dayKey()): Period[] {
  const paid = org.paid.map(({ from, to }) => ({ from, to, label: spanLabel(from, to) }));
  const rest = plannedPeriods(org.settings, first, today).filter((p) => !paid.some((x) => x.from === p.from));
  return [...paid, ...rest].sort((a, b) => b.from.localeCompare(a.from));
}
function plannedPeriods(s: Pick<OrgSettings, "billing" | "billing_from">, first: string, today: string): Period[] {
  const out: Period[] = [];
  const add = (from: string, to: string) => out.unshift({ from, to, label: spanLabel(from, to) });
  if (s.billing === "month") {
    for (let k = monthStart(first); k <= today; k = monthStart(k, -1)) add(k, addDays(monthStart(k, -1), -1));
    return out;
  }
  const step = { week: 7, "2weeks": 14, "4weeks": 28 }[s.billing];
  const gap = Math.floor((Date.parse(first) - Date.parse(s.billing_from)) / 86400_000 / step) * step;
  for (let k = addDays(s.billing_from, gap); k <= today; k = addDays(k, step)) add(k, addDays(k, step - 1));
  return out;
}

export type BillLine = { id: string; at: string; name: string; ownRef: string; ref: string; minutes: number; outcome: Outcome; price: number | null };
export type Bill = { period: Period; lines: BillLine[]; /** Visits of people who keep them private, added together. */ quiet: { minutes: number; outcome: Outcome; n: number; price: number | null }[]; total: number; unpriced: number; visits: number; paid: Org["paid"][number] | null; /** The period hasn't finished, or has visits still to come. */ open: boolean };
/** A visit is only ever on one bill: days inside a bill that has been paid are left off any other. */
export function billOf(list: OrgVisit[], period: Period, org: Pick<Org, "settings" | "paid">, today = dayKey()): Bill {
  const settled = (day: string) => org.paid.some((p) => p.from !== period.from && day >= p.from && day <= p.to);
  const mine = list.filter((v) => !settled(dayKey(v.starts_at)) && ["done", ...(org.settings.charge_no_answer ? ["none"] : [])].includes(outcomeOf(v)) && dayKey(v.starts_at) >= period.from && dayKey(v.starts_at) <= period.to);
  const quiet: Bill["quiet"] = [];
  for (const v of mine.filter((x) => !x.referral)) {
    const same = quiet.find((q) => q.minutes === v.minutes && q.outcome === outcomeOf(v) && q.price === v.price);
    if (same) same.n++;
    else quiet.push({ minutes: v.minutes, outcome: outcomeOf(v), n: 1, price: v.price });
  }
  return {
    period,
    lines: mine.filter((v) => v.referral).map((v) => ({ id: v.id, at: v.starts_at, name: v.name, ownRef: v.ownRef, ref: v.ref, minutes: v.minutes, outcome: outcomeOf(v), price: v.price })).sort((a, b) => a.at.localeCompare(b.at)),
    quiet: quiet.sort((a, b) => a.minutes - b.minutes),
    total: mine.reduce((n, v) => n + (v.price ?? 0), 0),
    unpriced: mine.filter((v) => v.price === null).length,
    visits: mine.length,
    paid: org.paid.find((p) => p.from === period.from) ?? null,
    open: period.to >= today,
  };
}
