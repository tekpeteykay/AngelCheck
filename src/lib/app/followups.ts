import "server-only";
import { ignoreMissingApp } from "../db";
import { followUpTitle } from "./followup-words";
import { notify, notifyOffice } from "./notify";
import { followUps, newId, now, people, users, visits, watchRan, type AppUser, type FollowUp, type Visit } from "./store";
import { clock } from "./time";
import { firstName } from "./words";

/**
 * Follow-ups: each worry, unanswered door, call for help and overdue visit stays on the office's list until someone
 * says what was done about it. Families and visitors never see any of this.
 */

const MIN = 60_000;
/** Minutes after the start, or after the new time they gave us, before a visitor who hasn't arrived raises an alert. */
const LATE = 15;
/** Minutes past the planned end before an unfinished visit raises an alert. */
export const OVER = 20;
/** Minutes before the office is reminded, once, that nobody has taken a follow-up. */
const AGAIN = 15;

type About = Pick<Visit, "id" | "person_id" | "staff_id" | "starts_at" | "delay">;
const idFor = (kind: FollowUp["kind"], v: About | null) => (kind === "help" || !v ? `help:${newId()}` : kind === "late" ? `${v.id}:late:${Date.parse(v.starts_at)}${v.delay ? `:${Date.parse(v.delay.due)}` : ""}` : `${v.id}:${kind}`);

/** Adds a follow-up. False if this one was already raised. */
async function raise(kind: FollowUp["kind"], v: About | null, staffId: string | null, note: string, by: string, what: string, part = ""): Promise<boolean> {
  const id = `${idFor(kind, v)}${part && `:${part}`}`;
  if (await followUps.get(id)) return false;
  const row: FollowUp = { id, kind, visit_id: v?.id ?? null, person_id: v?.person_id ?? null, staff_id: staffId, note, status: "open", owner_id: null, outcome: [], log: [{ at: now(), by, what }], again_at: null, closed_at: null, rev: 1, created_at: now() };
  try {
    await followUps.insert(row);
    return true;
  } catch (e) {
    if (await followUps.get(id)) return false; // someone else raised it at the same moment
    throw e;
  }
}

/** From the visitor's buttons. `part` tells apart several worries about one visit. The office is alerted separately, so a problem saving this never stops the visitor. */
export async function followUp(kind: "concern" | "no_answer" | "help", v: Visit | null, staff: AppUser, note: string, part = "") {
  const what = { concern: "Raised a concern", no_answer: "Got no answer at the door", help: "Asked for help" }[kind];
  await raise(kind, v, staff.id, note, staff.name, what, part).catch((e) => console.error("[connect] follow-up not saved", e));
}

/** Changes a follow-up and adds a line to its history. Tried again if someone else changed it at the same moment. */
export async function changeFollowUp(id: string, by: string, change: (f: FollowUp) => { patch: Partial<FollowUp>; what: string } | string): Promise<string | null> {
  for (let i = 0; i < 4; i++) {
    const old = await followUps.get(id);
    if (!old) return "We couldn’t find that.";
    const r = change(old);
    if (typeof r === "string") return r;
    if (await followUps.update(id, { ...r.patch, rev: old.rev + 1, log: [...old.log, { at: now(), by, what: r.what }] }, { eq: { rev: old.rev } })) return null;
  }
  return "Someone else just changed this. Please try again.";
}

/** The visitor arrived, finished, or the visit was moved or cancelled, so "late" and "not finished" sort themselves out. */
export async function settle(visitId: string, by: string, what: string, kinds: ("late" | "overdue")[] = ["late", "overdue"]) {
  try {
    for (const f of await followUps.list({ eq: { visit_id: visitId }, in: { kind: kinds, status: ["open", "handling"] } }))
      await changeFollowUp(f.id, by, (x) => (x.status === "closed" ? "Already closed" : { patch: { status: "closed", closed_at: now() }, what }));
  } catch (e) {
    if (!isMissing(e)) console.error("[connect] follow-up not settled", e);
  }
}
const isMissing = (e: unknown) => {
  try {
    return ignoreMissingApp(e) === null;
  } catch {
    return false;
  }
};

/** Null while the table doesn't exist yet. */
const quietly = (p: Promise<FollowUp[]>) => p.catch((e) => ignoreMissingApp(e) as null);
export const openFollowUps = async () => (await quietly(followUps.list({ in: { status: ["open", "handling"] }, order: ["created_at", "desc"] }))) ?? [];
export const closedFollowUps = async (limit = 60) => (await quietly(followUps.list({ eq: { status: "closed" }, order: ["closed_at", "desc"], limit }))) ?? [];
export const followUpsFor = async (visitIds: string[]) => (await quietly(followUps.list({ in: { visit_id: visitIds }, order: ["created_at", "desc"] }))) ?? [];

/** A follow-up with the names and numbers the office needs beside it. */
export type FollowUpView = Pick<FollowUp, "id" | "kind" | "note" | "status" | "outcome" | "log" | "created_at" | "visit_id"> & { title: string; owner: string; mine: boolean; calls: { label: string; phone: string }[] };
export async function viewFollowUps(list: FollowUp[], me: AppUser): Promise<FollowUpView[]> {
  if (!list.length) return [];
  const some = (ids: (string | null | undefined)[]) => [...new Set(ids.filter((x): x is string => !!x))];
  const ps = await people.list({ in: { id: some(list.map((f) => f.person_id)) } });
  const us = await users.list({ in: { id: some([...list.flatMap((f) => [f.staff_id, f.owner_id]), ...ps.map((p) => p.owner_id)]) } });
  return list.map((f) => {
    const p = ps.find((x) => x.id === f.person_id);
    const user = (id?: string | null) => us.find((u) => u.id === id);
    const [staff, family] = [user(f.staff_id), user(p?.owner_id)];
    const calls = [
      { label: staff ? firstName(staff.name) : "", phone: staff?.phone ?? "" },
      { label: p ? firstName(p.name) : "", phone: p?.phone ?? "" },
      { label: family && p?.relationship !== "Me" ? firstName(family.name) : "", phone: family?.phone ?? "" },
      { label: "emergency contact", phone: p?.emergency_phone ?? "" },
    ].filter((c, i, all) => c.label && c.phone && all.findIndex((x) => x.label && x.phone === c.phone) === i);
    return { id: f.id, kind: f.kind, note: f.note, status: f.status, outcome: f.outcome, log: f.log, created_at: f.created_at, visit_id: f.visit_id, title: followUpTitle(f.kind, p?.name, staff?.name), owner: f.owner_id ? (user(f.owner_id)?.name ?? "Someone who has left") : "", mine: f.owner_id === me.id, calls };
  });
}

/** When the visit should have finished: its length from when the visitor arrived. */
export const dueToEnd = (v: Pick<Visit, "times" | "starts_at" | "minutes">) => Date.parse(v.times.arrived ?? v.starts_at) + v.minutes * MIN;
/** When the visitor should be there: the start, or the later time they gave us. */
const dueToArrive = (v: Pick<Visit, "starts_at" | "delay">) => Math.max(Date.parse(v.starts_at), v.delay ? Date.parse(v.delay.due) : 0);
/** What is wrong with a visit right now, if anything. */
export function behind(v: Visit, at = Date.now()): "late" | "overdue" | null {
  if (v.status === "arrived") return at > dueToEnd(v) + OVER * MIN ? "overdue" : null;
  return (v.status === "confirmed" || v.status === "on_way") && at > dueToArrive(v) + LATE * MIN ? "late" : null;
}

/** Run every few minutes: raises each late or unfinished visit once, and reminds the office once if nobody takes a follow-up. */
export async function watchVisits(): Promise<{ raised: number; reminded: number }> {
  const since = new Date(Date.now() - 24 * 60 * MIN).toISOString();
  let raised = 0;
  let reminded = 0;
  for (const v of await visits.list({ in: { status: ["confirmed", "on_way", "arrived"] }, gte: { starts_at: since }, lt: { starts_at: now() } })) {
    const kind = behind(v);
    if (!kind) continue;
    const end = clock(new Date(dueToEnd(v)).toISOString());
    const start = clock(v.starts_at);
    const said = v.delay && Date.parse(v.delay.due) > Date.parse(v.starts_at) ? clock(v.delay.due) : "";
    const missed = said ? `The visit was due to start at ${start}. The visitor said they’d be there at about ${said}, and nobody has arrived.` : `The visit was due to start at ${start}.`;
    if (!(await raise(kind, v, v.staff_id, "", "AngelCheck Connect", kind === "late" ? (said ? `Said they’d arrive at about ${said}, and nobody has arrived` : `Due to start at ${start}, and nobody has arrived`) : `Due to finish at ${end}, and still open`))) continue;
    // The visitor may have tapped the button while this was being saved.
    const fresh = await visits.get(v.id);
    if (!fresh || behind(fresh) !== kind) {
      await settle(v.id, "AngelCheck Connect", "Sorted itself out", [kind]);
      continue;
    }
    raised++;
    const [person, staff] = await Promise.all([people.get(v.person_id), users.get(v.staff_id)]);
    const name = person?.name ?? "someone";
    const url = `/connect/visits/${v.id}`;
    const call = staff ? ` Please check ${firstName(staff.name)} is safe.${staff.phone ? ` Call ${staff.phone}.` : ""}` : " Nobody has this visit.";
    await notifyOffice({ title: followUpTitle(kind, name), body: kind === "late" ? `${missed}${call}` : `The visit was due to finish at ${end}.${call}`, url, icon: "alert", email: "yes", tag: `${v.id}:watch` });
    const first = firstName(name);
    await notify([staff?.id], (t) =>
      kind === "late"
        ? { title: t("Are you on your way to {name}?", { name: first }), body: t("The visit was due to start at {time}. Tap “I’ve arrived” when you’re there, or message the office if something is wrong.", { time: start }), url, icon: "clock" }
        : { title: t("Is everything okay?"), body: t("Your visit with {name} was due to finish at {time}. Tap “Finish visit” if you’ve left, or “I need help” if you need us.", { name: first, time: end }), url, icon: "clock" },
    );
  }
  for (const f of await followUps.list({ eq: { status: "open", again_at: null }, gte: { created_at: since }, lt: { created_at: new Date(Date.now() - AGAIN * MIN).toISOString() } })) {
    // Marked first, so two runs at once never remind twice.
    if (!(await followUps.update(f.id, { again_at: now() }, { eq: { status: "open", again_at: null } }))) continue;
    const [person, staff] = await Promise.all([people.get(f.person_id), users.get(f.staff_id)]);
    await notifyOffice({ title: `Still waiting. ${followUpTitle(f.kind, person?.name, staff?.name)}`, body: "Nobody has said they’re dealing with this yet. Please open it now.", url: f.visit_id ? `/connect/visits/${f.visit_id}` : "/connect/follow-ups", icon: "alert", email: "yes" });
    reminded++;
  }
  await watchRan();
  return { raised, reminded };
}
