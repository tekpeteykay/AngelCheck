import "server-only";
import { enquiriesBetween, listPaymentLinks, type EnquiryType } from "../db";
import { openFollowUps } from "./followups";
import { withoutUnpaid } from "./offers";
import { officePdf } from "./org-pdf";
import { edges, monthStart, outcomeOf, reportOf, spanLabel, toOrgVisit } from "./org-report";
import { count } from "./org-words";
import { visitsBetween } from "./orgs";
import { followUps, users } from "./store";
import { addDays, dayKey, monthYear, weekday } from "./time";

/** The office's own weekly and monthly reports. They hold totals only, never a name, because they are emailed. */

export type ReportKind = "weekly" | "monthly";
export type ReportDays = { kind: ReportKind; from: string; to: string; label: string };
export const reportTitle: Record<ReportKind, string> = { weekly: "Weekly report", monthly: "Monthly report" };

const daysFrom = (kind: ReportKind, from: string): ReportDays => {
  const to = kind === "weekly" ? addDays(from, 6) : addDays(monthStart(from, -1), -1);
  return { kind, from, to, label: kind === "weekly" ? spanLabel(from, to) : monthYear(`${from}T12:00:00Z`) };
};
/** The last finished weeks (Monday to Sunday) or months, newest first. */
export function finishedReports(kind: ReportKind, howMany: number, today = dayKey()): ReportDays[] {
  const monday = addDays(today, 1 - weekday(today));
  return Array.from({ length: howMany }, (_, i) => daysFrom(kind, kind === "weekly" ? addDays(monday, -7 * (i + 1)) : monthStart(today, i + 1)));
}
/** A report asked for by its first day, or null if that isn't the first day of a finished week or month. */
export function reportFor(kind: unknown, from: unknown, today = dayKey()): ReportDays | null {
  if ((kind !== "weekly" && kind !== "monthly") || typeof from !== "string" || !/^20\d\d-\d\d-\d\d$/.test(from) || Number.isNaN(Date.parse(from))) return null;
  if (kind === "weekly" ? weekday(from) !== 1 : !from.endsWith("-01")) return null;
  const days = daysFrom(kind, from);
  return days.to < today ? days : null;
}

/** Forms that someone in the team needs to answer. */
export const needAnswer: Partial<Record<EnquiryType, string>> = { enquiry: "Enquiry", welfare: "Welfare check", partnership: "Partnership", career: "Careers" };

async function numbers(days: ReportDays) {
  const { from, to } = edges(days);
  const [iso, until] = [new Date(from).toISOString(), new Date(to).toISOString()];
  const within = { gte: { created_at: iso }, lt: { created_at: until } };
  const [all, raised, families, requests, links] = await Promise.all([
    visitsBetween(null, from, to),
    followUps.list(within),
    users.list({ eq: { role: "client" }, ...within }),
    enquiriesBetween(iso, until),
    listPaymentLinks(),
  ]);
  const visits = await withoutUnpaid(all);
  const r = reportOf(visits.map((v) => toOrgVisit(v, null, {})), days, { charge_no_answer: false }, new Set(visits.map((v) => v.person_id)).size, days.kind === "weekly");
  const done = visits.filter((v) => outcomeOf(v) === "done");
  const rated = visits.flatMap((v) => v.rating ?? []);
  return {
    r,
    worries: raised.filter((f) => f.kind === "concern").length,
    late: raised.filter((f) => f.kind === "late").length,
    unassigned: raised.filter((f) => f.kind === "unassigned").length,
    visitors: new Set(done.flatMap((v) => v.staff_id ?? [])).size,
    families: families.length,
    rating: rated.length ? rated.reduce((a, b) => a + b, 0) / rated.length : null,
    ratings: rated.length,
    requests: requests.filter((e) => needAnswer[e.type]).length,
    waiting: requests.filter((e) => needAnswer[e.type] && (e.status === "new" || (e.type === "welfare" && e.status === "screening"))).length,
    paid: links.filter((l) => l.paid_at && Date.parse(l.paid_at) >= from && Date.parse(l.paid_at) < to).length,
  };
}

export async function officeReport(days: ReportDays) {
  const before = daysFrom(days.kind, days.kind === "weekly" ? addDays(days.from, -7) : monthStart(days.from, 1));
  const [n, b, open] = await Promise.all([numbers(days), numbers(before), openFollowUps()]);
  const pct = (x: number | null) => (x === null ? "-" : `${x}%`);
  const stars = (x: number | null) => (x === null ? "-" : `${x.toFixed(1)} of 5`);
  const row = (label: string, pick: (x: typeof n) => string | number) => ({ label, value: String(pick(n)), before: String(pick(b)) });
  const rows = [
    row("Visits completed", (x) => x.r.done),
    row("Nobody answered the door", (x) => x.r.none),
    row("Visits cancelled", (x) => x.r.cancelled),
    row("Visitors on time", (x) => pct(x.r.onTime)),
    row("Hours spent with people", (x) => Math.round(x.r.minutes / 60)),
    row("People with visits", (x) => x.r.people),
    row("Visitors who went out", (x) => x.visitors),
    row("Worries raised", (x) => x.worries),
    row("Late arrival alerts", (x) => x.late),
    row("Average rating from families", (x) => stars(x.rating)),
    row("New families in the app", (x) => x.families),
    row("Website requests", (x) => x.requests),
    row("Bookings and plans first paid", (x) => x.paid),
  ];
  const look = [
    n.r.ahead ? `${count(n.r.ahead, "visit was", "visits were")} never closed. That can still be done in the app.` : "",
    n.unassigned ? `${count(n.unassigned, "visit")} had nobody to go within a day of starting.` : "",
    open.length ? `${count(open.length, "follow-up is", "follow-ups are")} still open right now.` : "",
    n.waiting ? `${count(n.waiting, "website request from these dates is", "website requests from these dates are")} still not marked as dealt with.` : "",
  ].filter(Boolean);
  const change = (now: number, then: number) => (now === then ? "Same as before" : `${Math.abs(now - then)} ${now > then ? "more" : "fewer"} than before`);
  const tiles: [string, string, string][] = [
    ["People with visits", String(n.r.people), change(n.r.people, b.r.people)],
    ["Visits planned", String(n.r.booked), change(n.r.booked, b.r.booked)],
    ["Completed", String(n.r.done), n.r.completion === null ? "None yet" : `${n.r.completion}% of visits we went to`],
    ["On time", pct(n.r.onTime), "Within 15 minutes"],
    ["No answer", String(n.r.none), "At the door"],
    ["Worries raised", String(n.worries), "By visitors"],
    ["Rating", n.rating === null ? "-" : n.rating.toFixed(1), n.ratings ? `From ${count(n.ratings, "family rating")}` : "No ratings yet"],
    ["Website requests", String(n.requests), n.waiting ? `${n.waiting} still waiting` : "All dealt with"],
  ];
  return { title: reportTitle[days.kind], label: days.label, r: n.r, tiles, rows, look };
}

export async function officeReportFile(days: ReportDays) {
  const report = await officeReport(days);
  const pdf = await officePdf(report);
  return { ...report, pdf, filename: `AngelCheck ${reportTitle[days.kind].toLowerCase()} ${days.from}.pdf` };
}
