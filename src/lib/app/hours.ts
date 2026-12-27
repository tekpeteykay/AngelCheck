import "server-only";
import { edges, monthStart } from "./org-report";
import { visitsBetween } from "./orgs";
import { people, users, type Person, type Visit } from "./store";
import { addDays, clock, dayKey, monthYear } from "./time";
import { metresBetween } from "./visits";

/** Hours and miles for payroll, added up from visits that are over. Never any pay amounts: the app doesn't know them. */

/** Roads are longer than a straight line. This is the usual rough allowance for it. */
const ROADS = 1.3;
/** More minutes than this past the booked time usually means "Finish" was tapped late, so someone should look. */
const LONG = 60;

export type HoursMonth = { from: string; to: string; label: string };
const monthFrom = (from: string): HoursMonth => ({ from, to: addDays(monthStart(from, -1), -1), label: monthYear(`${from}T12:00:00Z`) });
/** This month and the 11 before it, newest first. */
export const hoursMonths = (today = dayKey()) => Array.from({ length: 12 }, (_, i) => monthFrom(monthStart(today, i)));
/** The month asked for ("2026-12"), or last month when that isn't one we show. */
export const hoursMonth = (month: unknown, today = dayKey()) => hoursMonths(today).find((m) => m.from.slice(0, 7) === month) ?? hoursMonths(today)[1];

export type HoursVisit = { ref: string; day: string; start: string; town: string; outcome: "Finished" | "No answer"; booked: number; /** Minutes from "I've arrived" to "Finish visit", or null when we can't tell. */ there: number | null; /** From the visit before it that day. Null when one of the two places isn't known. */ miles: number | null; check: string };
export type HoursRow = { id: string; name: string; visits: number; noAnswer: number; booked: number; there: number; miles: number; check: number; list: HoursVisit[] };

/** Why someone should look at a visit's times before paying for it, or "". */
function doubt(v: Visit, there: number | null) {
  if (v.update?.closed) return "Closed by the office";
  if (v.status !== "finished") return "";
  if (there === null) return "No arrival or finish time";
  return there > v.minutes + LONG ? "Finished much later than planned" : "";
}

const milesBetween = (a: Person | undefined, b: Person | undefined) => (a?.lat != null && a.lng != null && b?.lat != null && b.lng != null ? (metresBetween({ lat: a.lat, lng: a.lng }, { lat: b.lat, lng: b.lng }) / 1609.344) * ROADS : null);
const add = (list: HoursVisit[], pick: (v: HoursVisit) => number | null) => list.reduce((n, v) => n + (pick(v) ?? 0), 0);
const inParts = async <T,>(ids: string[], get: (part: string[]) => Promise<T[]>) => (await Promise.all(Array.from({ length: Math.ceil(ids.length / 100) }, (_, i) => get(ids.slice(i * 100, i * 100 + 100))))).flat();

export async function hoursFor(month: HoursMonth): Promise<HoursRow[]> {
  const { from, to } = edges(month);
  const went = (await visitsBetween(null, from, to)).filter((v) => v.staff_id && (v.status === "finished" || v.status === "no_answer"));
  const ids = [...new Set(went.map((v) => v.staff_id!))];
  const [team, homes] = await Promise.all([inParts(ids, (part) => users.list({ in: { id: part } })), inParts([...new Set(went.map((v) => v.person_id))], (part) => people.list({ in: { id: part } }))]);
  const place = new Map(homes.map((p) => [p.id, p]));
  return ids
    .map((id) => {
      const mine = went.filter((v) => v.staff_id === id);
      const list = mine.map((v, i): HoursVisit => {
        const [came, left] = [v.times.arrived, v.times.finished].map((x) => (x ? Date.parse(x) : NaN));
        const there = v.status === "finished" && left >= came ? Math.round((left - came) / 60_000) : null;
        const before = mine[i - 1];
        const day = dayKey(v.starts_at);
        const trip = before && dayKey(before.starts_at) === day && before.person_id !== v.person_id;
        const check = doubt(v, there);
        return { ref: v.ref, day, start: clock(v.starts_at), town: place.get(v.person_id)?.town ?? "", outcome: v.status === "finished" ? "Finished" : "No answer", booked: v.minutes, there: check ? null : there, miles: trip ? milesBetween(place.get(before.person_id), place.get(v.person_id)) : 0, check };
      });
      return { id, name: team.find((u) => u.id === id)?.name || "Someone who has left", visits: list.filter((v) => v.outcome === "Finished").length, noAnswer: list.filter((v) => v.outcome === "No answer").length, booked: add(list.filter((v) => v.outcome === "Finished"), (v) => v.booked), there: add(list, (v) => v.there), miles: add(list, (v) => v.miles), check: list.filter((v) => v.check).length, list };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** A cell for a spreadsheet. A name that starts like a sum must not be run as one. */
const cell = (x: string | number) => `"${(typeof x === "string" ? x.replace(/^[=+\-@\t\r]/, "'$&") : String(x)).replace(/"/g, '""')}"`;
const hours = (minutes: number) => (minutes / 60).toFixed(2);

/** One line for each visitor, or for each visit. Clients are never named, only the visit's number and town. */
export function hoursFile(rows: HoursRow[], each: "visitor" | "visit"): string {
  const lines =
    each === "visitor"
      ? [["Visitor", "Visits finished", "Nobody answered", "Booked hours", "Hours there", "Estimated miles between visits", "Visits to check"], ...rows.map((r) => [r.name, r.visits, r.noAnswer, hours(r.booked), hours(r.there), r.miles.toFixed(1), r.check])]
      : [["Visitor", "Date", "Start", "Visit", "Town", "How it ended", "Booked hours", "Hours there", "Estimated miles from the last visit", "To check"], ...rows.flatMap((r) => r.list.map((v) => [r.name, v.day, v.start, v.ref, v.town, v.outcome, hours(v.booked), v.there === null ? "" : hours(v.there), v.miles === null ? "" : v.miles.toFixed(1), v.check]))];
  // The mark at the start makes Excel show accented names correctly.
  return `\uFEFF${lines.map((l) => l.map(cell).join(",")).join("\r\n")}\r\n`;
}
