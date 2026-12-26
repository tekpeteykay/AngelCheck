import { blankDetails, blankSettings } from "./org-words";
import type { Org, Referral } from "./store";
import type { OrgVisit } from "./org-report";
import { addDays, dayKey, ukTime, weekday } from "./time";
import type { VisitStatus } from "./words";

// A made-up organisation for showing to real ones. The people, visits and prices don't exist, and nothing here is saved.
// The same day always gives the same numbers, so the screen, the PDF and the spreadsheet agree.

const folk: [name: string, group: string, wish: string, days: number[], time: string, minutes: number, weeksAgo: number, spirits: number][] = [
  ["Dorothy Hale", "Older adult", "Twice a week", [1, 4], "10:00", 60, 24, 0.5],
  ["Arthur Pembrook", "Older adult", "Once a week", [2], "11:00", 60, 24, 0.45],
  ["Winifred Oyelaran", "Living with dementia", "Every weekday", [1, 2, 3, 4, 5], "09:30", 30, 21, 0.4],
  ["Leonard Marsh", "Home from hospital", "Twice a week", [3, 5], "14:00", 60, 19, 0.3],
  ["Kamala Desai", "Older adult", "Once a week", [4], "13:30", 90, 18, 0.6],
  ["Bernard Quill", "Disabled adult", "Once a week", [1], "15:00", 60, 16, 0.4],
  ["Sylvia Trent", "Older adult", "Twice a week", [2, 5], "11:30", 60, 14, 0.35],
  ["Moses Adeyemi", "Older adult", "Once a week", [3], "10:30", 60, 12, 0.55],
  ["Elsie Warburton", "Living with dementia", "Twice a week", [1, 3], "16:00", 30, 10, 0.3],
  ["Harold Finch", "Looks after someone else", "Every 2 weeks", [5], "12:00", 120, 9, 0.4],
  ["Noreen Casey", "Older adult", "Once a week", [2], "14:30", 60, 7, 0.5],
];

/** Numbers that look random but are the same every time. */
function dice(seed: number) {
  let x = seed;
  return () => {
    x = (x * 1664525 + 1013904223) % 4294967296;
    return x / 4294967296;
  };
}
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

export function demoOrg(): { org: Org; referrals: Referral[]; visits: OrgVisit[]; worries: { at: string; closed: boolean }[] } {
  const today = dayKey();
  const at = new Date().toISOString();
  const start = addDays(today, -7 * 24);
  const org: Org = { id: "demo", name: "Rosebridge Example Council", kind: "council", active: true, settings: { ...blankSettings(start), rates: { 30: 1400, 60: 2400, 90: 3400, 120: 4400 }, po: "EXAMPLE-2041", contact_name: "Alex Morgan" }, paid: [], log: [], rev: 1, created_at: ukTime(start, "09:00").toISOString() };
  const roll = dice(20417);
  const visits: OrgVisit[] = [];
  const worries: { at: string; closed: boolean }[] = [];
  const referrals: Referral[] = folk.map(([name, group, wish, days, time, minutes, weeks, spirits], i) => {
    const share = i !== 6; // one person keeps their visits private, to show what that looks like
    const from = addDays(today, -7 * weeks);
    for (let k = from; k <= addDays(today, 21); k = addDays(k, 1)) {
      if (!days.includes(weekday(k)) || (wish === "Every 2 weeks" && Math.floor((Date.parse(k) - Date.parse(from)) / 604800_000) % 2)) continue;
      const [a, b, c, d] = [roll(), roll(), roll(), roll()];
      const past = k < today;
      const status: VisitStatus = !past ? (k > addDays(today, 10) && a > 0.6 ? "requested" : "confirmed") : a < 0.035 ? "no_answer" : a < 0.085 ? "cancelled" : "finished";
      const done = status === "finished";
      // People tend to feel better the longer they've had visits.
      const lift = Math.min(0.32, ((Date.parse(k) - Date.parse(from)) / 604800_000) * 0.02);
      const spirit = c * 0.75 + spirits * 0.35 + lift;
      const starts_at = ukTime(k, time).toISOString();
      visits.push({ id: id(visits.length + 1), ref: `VIS-X${String(visits.length + 1).padStart(4, "0")}`, starts_at, minutes, actual: done ? Math.round(minutes + (b - 0.35) * 12) : null, status, onTime: done ? d > 0.06 : null, mood: done && share ? (spirit > 0.86 ? "great" : spirit > 0.52 ? "good" : spirit > 0.3 ? "okay" : "low") : null, price: org.settings.rates[minutes], referral: share ? id(900 + i) : null, name: share ? name : "", ownRef: share ? `RC-${1040 + i * 7}` : "" });
      if (done && b > 0.985) worries.push({ at: starts_at, closed: k < addDays(today, -3) });
    }
    return { id: id(900 + i), ref: `REF-X${100 + i}`, org_id: "demo", person_id: id(800 + i), status: "accepted", details: { ...blankDetails, name, group, wish, own_ref: `RC-${1040 + i * 7}`, town: "Rosebridge", reason: "Lives alone and would like some company." }, agreement: { by: "person", other: "", asked_by: "Alex Morgan", asked_on: addDays(from, -6), how: "In person", share, wellbeing: share }, reason: "", log: [], rev: 1, created_by: null, created_at: ukTime(addDays(from, -5), "10:00").toISOString() };
  });
  referrals.unshift({ ...referrals[0], id: id(950), ref: "REF-X150", person_id: null, status: "new", details: { ...blankDetails, name: "Ivy Lockwood", group: "Older adult", wish: "Once a week", own_ref: "RC-1131", town: "Rosebridge", reason: "Recently bereaved and rarely leaves home." }, agreement: { by: "person", other: "", asked_by: "Alex Morgan", asked_on: addDays(today, -1), how: "By phone", share: true, wellbeing: true }, created_at: at });
  return { org, referrals, visits, worries };
}
