import "server-only";
import { sendAppSummary } from "../email";
import { siteUrl } from "../stripe";
import { cameraJobs } from "./camera";
import { openFollowUps } from "./followups";
import { followUpTitle } from "./followup-words";
import { waitingRequests } from "./jobs";
import { choicesFor, stillOpen, suggestion } from "./offers";
import { people, users, vetting, visits, type Visit } from "./store";
import { waitingNotes } from "./visit-notes";
import { addDays, dayKey, friendlyTime, longDay, ukTime } from "./time";

const DAY = 86400_000;
const MOST = 12;

/** Emails the team what needs doing in the app and what happened since yesterday. Nothing is sent on a day with nothing to say. */
export async function teamSummary(): Promise<boolean> {
  const today = dayKey();
  const at = (ms: number) => new Date(ms).toISOString();
  const start = (n: number) => ukTime(addDays(today, n), "00:00").toISOString();
  const [ahead, finished, booked, tomorrow] = await Promise.all([
    visits.list({ eq: { status: "requested", staff_id: null }, gte: { starts_at: at(Date.now()) }, lt: { starts_at: start(15) }, order: ["starts_at", "asc"] }),
    visits.list({ eq: { status: "finished" }, gte: { starts_at: at(Date.now() - 14 * DAY) }, order: ["starts_at", "asc"] }),
    visits.list({ eq: { series_id: null }, gte: { created_at: at(Date.now() - DAY) }, order: ["starts_at", "asc"] }),
    visits.list({ eq: { status: "confirmed" }, gte: { starts_at: start(1) }, lt: { starts_at: start(2) } }),
  ]);
  const waiting = await users.list({ in: { id: (await vetting.list({ eq: { status: "sent" } })).map((v) => v.id) }, eq: { role: "staff", active: true }, order: ["name", "asc"] });
  const filmed = await cameraJobs();
  const follow = await openFollowUps();
  const need = await stillOpen(ahead);
  const notes = new Set((await waitingNotes()).map((n) => n.visit_id));
  const toCheck = finished.filter((v) => (v.update && !v.update_ok_at) || notes.has(v.id));
  const fresh = booked.filter((v) => v.status !== "cancelled");
  const doneToday = finished.filter((v) => dayKey(v.starts_at) === today);
  const [names, choices] = await Promise.all([people.list({ in: { id: [...new Set([...need, ...toCheck, ...fresh, ...follow].flatMap((v) => v.person_id ?? []))] } }), choicesFor(need)]);
  const line = (v: Visit) => `${names.find((p) => p.id === v.person_id)?.name ?? "Someone"}, ${friendlyTime(v.starts_at)}`;
  const offersOn = (v: Visit) => choices.get(v.id)?.filter((c) => c.offered).map((c) => c.first) ?? [];
  const some = (lines: string[]) => (lines.length > MOST ? [...lines.slice(0, MOST), `And ${lines.length - MOST} more in the app`] : lines);
  const offered = need.filter((v) => offersOn(v).length);
  const unanswered = await waitingRequests().catch((e) => {
    console.error("[connect] website requests not checked", e); // the rest of the summary must still go out
    return [];
  });
  const parts = [
    { title: "Website requests to answer, or to mark as dealt with in the admin", lines: some(unanswered) },
    { title: "Still to follow up", lines: some(follow.map((f) => `${followUpTitle(f.kind, names.find((p) => p.id === f.person_id)?.name)}, ${friendlyTime(f.created_at)}${f.owner_id ? "" : ". Nobody has this yet"}`)) },
    { title: "Visitors ready for you to approve", lines: some(offered.map((v) => `${line(v)}: ${offersOn(v).join(", ")}`)) },
    { title: "Visits that need a visitor", lines: some(need.filter((v) => !offered.includes(v)).map((v) => { const free = suggestion(choices.get(v.id)); return `${line(v)}${free ? `. Free to go: ${free}` : ""}`; })) },
    { title: "New visitors to check", lines: some(waiting.map((u) => u.name)) },
    { title: "Visit updates and notes to check", lines: some(toCheck.map(line)) },
    { title: "Body cameras", lines: [filmed.asked.length ? `Questions about recordings to answer: ${filmed.asked.length}` : "", filmed.due.length ? `Recordings to delete: ${filmed.due.length}` : ""].filter(Boolean) },
    { title: "Booked since yesterday", lines: some(fresh.map(line)) },
    { title: "In short", lines: [doneToday.length ? `Visits finished today: ${doneToday.length}` : "", tomorrow.length ? `Visits confirmed for tomorrow: ${tomorrow.length}` : ""].filter(Boolean) },
  ].filter((p) => p.lines.length);
  return parts.length ? sendAppSummary({ day: longDay(new Date()), date: today, url: `${siteUrl()}/connect`, parts }) : false;
}
