import "server-only";
import { AUTOMATION, enquiriesBetween, getEnquiry, listPaymentLinks, logActivity, type Enquiry } from "../db";
import { sendFinishBooking, siteBase } from "../email";
import { simulationAllowed } from "../checkout";
import { stripe } from "../stripe";
import { followUpsFor } from "./followups";
import { hoursFor, hoursMonth } from "./hours";
import { notify, notifyOffice } from "./notify";
import { needAnswer } from "./office-report";
import { choicesFor, stillOpen } from "./offers";
import { count } from "./org-words";
import { automationSettings, claimJob, people, releaseJob, series, users, vetting, visits, type AutomationSettings, type Visit } from "./store";
import { addMonths, ago, clock, dayKey, daysUntil, friendlyTime, longDay } from "./time";
import { findPlace } from "./visits";
import { firstName, vetChecks } from "./words";

/** The jobs that look after visits, visitors and bookings by themselves. lib/automations.ts runs them once an hour, in the day. */

/** For the list in Admin > Automations. Never anyone's name or email address. */
export const note = (what: string, detail: Record<string, unknown> = {}) => logActivity("Automation", what, AUTOMATION, detail);

/** Does a job once. If it fails, it is tried again the next hour rather than every few minutes. */
export async function once(job: string, run: () => Promise<boolean>): Promise<number> {
  if (!(await claimJob(job))) return 0;
  try {
    // One try an hour. The mark stays while this hour's try is used up.
    if ((await claimJob(`${job}:try:${dayKey()}T${clock(new Date()).slice(0, 2)}`)) && (await run())) return 1;
  } catch (e) {
    console.error(`[automation] ${job} failed`, e);
  }
  await releaseJob(job);
  return 0;
}

const HOUR = 3600_000;
const DAY = 24 * HOUR;
const iso = (ms: number) => new Date(ms).toISOString();

// ---------- a visit that nobody has ----------
/** Works out where newly approved visitors live, so the office can see who is near. */
export async function findHomes(): Promise<number> {
  const missing = (await vetting.list({ eq: { status: "approved" } })).filter((v) => v.details.postcode && v.details.spot === undefined).slice(0, 20);
  for (const v of missing) {
    const { lat, lng, unknown } = await findPlace(v.details.postcode!);
    if (lat !== null && lng !== null) await vetting.update(v.id, { details: { ...v.details, spot: { lat, lng } } }, { eq: { rev: v.rev } });
    else if (unknown) await vetting.update(v.id, { details: { ...v.details, spot: null } }, { eq: { rev: v.rev } });
  }
  return 0; // nothing to tell anyone
}

/**
 * Asks visitors who are free and nearby whether they can go. They answer by offering, and the office still decides.
 * Someone the family asked for is asked by themselves first, then the three who suit it best, then everyone when it's soon.
 */
export async function askVisitors(): Promise<number> {
  const open = (await stillOpen(await visits.list({ eq: { status: "requested", staff_id: null }, gte: { starts_at: iso(Date.now()) }, lt: { starts_at: iso(Date.now() + 14 * DAY) }, order: ["starts_at", "asc"], limit: 100 })))
    // The office gets an hour to choose someone themselves, unless it's nearly time.
    .filter((v) => Date.now() - Date.parse(v.created_at) > HOUR || Date.parse(v.starts_at) < Date.now() + DAY);
  const choices = await choicesFor(open);
  const ask = new Map<string, Visit[]>();
  for (const v of open) {
    const all = choices.get(v.id) ?? [];
    if (all.some((c) => c.offered)) continue;
    const free = all.filter((c) => c.ok && (c.asked || c.near));
    const soon = Date.parse(v.starts_at) < Date.now() + 2 * DAY;
    const wanted = free.filter((c) => c.asked);
    const first = !soon && wanted.length && Date.now() - Date.parse(v.created_at) < 5 * HOUR;
    for (const c of first ? wanted : soon ? free : free.slice(0, 3)) if (await claimJob(`ask:${v.id}:${Date.parse(v.starts_at)}:${c.id}`)) ask.set(c.id, [...(ask.get(c.id) ?? []), v]);
  }
  const homes = await people.list({ in: { id: [...new Set([...ask.values()].flat().map((v) => v.person_id))] } });
  for (const [id, list] of ask) {
    const [v] = list;
    const town = homes.find((p) => p.id === v.person_id)?.town;
    // One email a day at most, and only to someone whose phone can't show it.
    const email = (await claimJob(`ask-email:${id}:${dayKey()}`)) ? "quiet" : "no";
    await notify([id], (t) => ({
      title: list.length === 1 ? t("Can you do this visit?") : t("Can you do any of these visits?"),
      body: list.length > 1 ? t("{n} visits need someone, and you look free. Tap to see them.", { n: list.length }) : town ? t("{when}, in {town}. Tap to say you can go.", { when: friendlyTime(v.starts_at, t), town }) : t("{when}. Tap to say you can go.", { when: friendlyTime(v.starts_at, t) }),
      url: "/connect/available", icon: "calendarHeart", email, button: t("See the visits"),
    }));
  }
  if (ask.size) await note(`Asked ${count(ask.size, "visitor")} about visits that need someone`);
  return ask.size;
}

// ---------- checks that need doing again ----------
export const renewKeys = ["dbs", "training"] as const;
/** The day a check is due again, or null when it never is. */
export function renewOn(key: string, on: string | undefined, s: Pick<AutomationSettings, "dbsYears" | "trainingYears">): string | null {
  const years = key === "dbs" ? s.dbsYears : key === "training" ? s.trainingYears : 0;
  return on && years ? addMonths(on, 12 * years) : null;
}

/** 8 weeks, 4 weeks and 1 week before, on the day, then once a month until it's done. */
const stepFor = (left: number) => (left > 56 ? null : left > 28 ? "8w" : left > 7 ? "4w" : left > 0 ? "1w" : `due${Math.floor(-left / 30)}`);

export async function remindRenewals(s: AutomationSettings): Promise<number> {
  let told = 0;
  for (const v of await vetting.list({ eq: { status: "approved" } })) {
    for (const key of renewKeys) {
      const due = renewOn(key, v.checks[key]?.on, s);
      const step = due && stepFor(daysUntil(due));
      if (!due || !step) continue;
      const user = await users.get(v.id);
      if (!user?.active || user.role !== "staff") continue;
      told += await once(`renew:${key}:${v.id}:${due}:${step}`, async () => {
        const late = daysUntil(due) <= 0;
        const title = vetChecks.find((c) => c.key === key)!.title;
        const what = key === "dbs" ? "DBS check" : title.toLowerCase();
        const day = `${longDay(due)} ${due.slice(0, 4)}`;
        await notifyOffice({ title: late ? `${user.name}’s ${what} is due again` : `${user.name}’s ${what} is due again soon`, body: `${late ? "It was" : "It’s"} due on ${day}. They can still take visits. Once it’s done, record it under their checks.`, url: `/connect/visitors/${v.id}/checks`, icon: "badge", email: "yes" });
        await notify([v.id], (t) => {
          const when = longDay(due, t);
          return key === "dbs"
            ? { title: t("Your DBS check is due again"), body: late ? t("It was due on {day}. Please talk to the office about a new one.", { day: when }) : t("It’s due by {day}. Please talk to the office about a new one.", { day: when }), url: "/connect", icon: "badge", email: "quiet" }
            : { title: t("Your safeguarding training is due again"), body: late ? t("It was due on {day}. Please ask the office how to do it.", { day: when }) : t("It’s due by {day}. Please ask the office how to do it.", { day: when }), url: "/connect", icon: "badge", email: "quiet" };
        });
        await note(key === "dbs" ? "Reminded the office and a visitor about a DBS check" : "Reminded the office and a visitor about safeguarding training");
        return true;
      });
    }
  }
  return told;
}

// ---------- website requests nobody has answered ----------
const waits = (e: Enquiry) => !!needAnswer[e.type] && (e.status === "new" || (e.type === "welfare" && e.status === "screening"));
const waiting = async (days: number) => (await enquiriesBetween(iso(Date.now() - 14 * DAY), iso(Date.now() - days * DAY))).filter(waits);

/** Requests from the last two weeks that have been waiting for more than a day, for the team's daily summary. */
export async function waitingRequests(): Promise<string[]> {
  if (!(await automationSettings()).chase) return [];
  return (await waiting(1)).map((e) => `${needAnswer[e.type]} from ${e.full_name || e.email}, ${ago(e.created_at)} (${e.ref})`);
}

/** After the daily summary: a pop-up after 2 days, and an email as well after 4 and 7. */
const CHASE = [7, 4, 2];
export async function chaseRequests(): Promise<number> {
  const due = new Map<number, Enquiry[]>();
  for (const e of await waiting(CHASE.at(-1)!)) {
    const step = CHASE.find((d) => Date.now() - Date.parse(e.created_at) >= d * DAY)!;
    if (await claimJob(`chase:${e.id}:${step}`)) due.set(step, [...(due.get(step) ?? []), e]);
  }
  for (const [days, list] of due) {
    const [e] = list;
    const long = days === 7 ? "a week" : `${days} days`;
    const one = list.length === 1;
    await notifyOffice({
      title: one ? `${e.full_name || "Someone"} has waited ${long} for an answer` : `${list.length} people have waited ${long} for an answer`,
      body: `${one ? `${needAnswer[e.type]} from the website, ${e.ref}. Please answer it` : `Website requests ${list.slice(0, 5).map((x) => x.ref).join(", ")}${list.length > 5 ? " and more" : ""}. Please answer them`}, or mark ${one ? "it" : "them"} as dealt with in the website admin.`,
      url: `/admin/requests${one ? `?q=${encodeURIComponent(e.ref)}` : ""}`, icon: days === 2 ? "mail" : "alert", email: days === 2 ? "no" : "yes",
    });
    await note(`Reminded the office about ${count(list.length, "website request")} waiting ${long}`);
  }
  return due.size;
}

// ---------- hours and miles ----------
export async function tellHours(today: string): Promise<number> {
  if (today.slice(8) > "03") return 0;
  const month = hoursMonth(null, today);
  const rows = await hoursFor(month);
  if (!rows.length) return 0;
  return once(`hours:${month.from}`, async () => {
    const check = rows.reduce((n, r) => n + r.check, 0);
    await notifyOffice({ title: `Visitor hours for ${month.label} are ready`, body: `${count(rows.length, "visitor")}, ${count(rows.reduce((n, r) => n + r.visits, 0), "visit")}.${check ? ` ${count(check, "visit has", "visits have")} times to check first.` : ""} Download them in the website admin.`, url: `/admin/hours?month=${month.from.slice(0, 7)}`, icon: "clock", email: "yes" });
    await note("Told the office that visitor hours are ready", { from: month.from });
    return true;
  });
}

// ---------- follow-up messages ----------
/** The day after someone's very first visit, asks whoever booked it how it went. */
async function askAboutFirst(): Promise<number> {
  let sent = 0;
  for (const v of await visits.list({ eq: { status: "finished", rating: null }, gte: { starts_at: iso(Date.now() - 4 * DAY) } })) {
    // Only once they can read the update, never after a worry, and never when the office closed the visit.
    if (!v.staff_id || !v.update || v.update.closed || v.update.concern || !v.update_ok_at || !v.times.finished || dayKey(v.times.finished) >= dayKey()) continue;
    if (await visits.first({ eq: { person_id: v.person_id, status: "finished" }, lt: { starts_at: v.starts_at } })) continue;
    if ((await followUpsFor([v.id])).some((f) => f.kind === "concern" || f.kind === "help" || f.kind === "no_answer")) continue;
    const [person, staff] = await Promise.all([people.get(v.person_id), users.get(v.staff_id)]);
    if (!person?.owner_id || person.archived || !staff) continue;
    sent += await once(`first-visit:${person.id}`, async () => {
      const [name, visitor] = [firstName(person.name), firstName(staff.name)];
      await notify([person.owner_id], (t) => ({ title: person.relationship === "Me" ? t("How was your first visit?") : t("How was {name}’s first visit?", { name }), body: t("We’d love to know. Tap to give {visitor} some stars, or send us a message.", { visitor }), url: `/connect/visits/${v.id}`, icon: "heartCheck", email: "quiet", button: t("Tell us how it went") }));
      await note("Asked a family how their first visit went");
      return true;
    });
  }
  return sent;
}

/** Someone booked and never paid: one reminder, from 3 hours later, for up to 3 days. */
async function remindUnpaid(): Promise<number> {
  if (!stripe() && !simulationAllowed()) return 0;
  const links = await listPaymentLinks();
  let sent = 0;
  for (const link of links) {
    const age = Date.now() - Date.parse(link.created_at);
    if (link.status !== "pending" || age < 3 * HOUR || age > 3 * DAY || !link.enquiry_id) continue;
    // They tried again, or paid for something since.
    if (links.some((l) => l !== link && l.customer_email.toLowerCase() === link.customer_email.toLowerCase() && l.created_at > link.created_at)) continue;
    const enquiry = await getEnquiry(link.enquiry_id);
    if (enquiry?.type !== "booking" || enquiry.status === "closed" || enquiry.status === "declined") continue;
    const start = enquiry.payload.start_date;
    if (typeof start === "string" && start <= dayKey()) continue;
    const [visit, plan] = await Promise.all([visits.first({ eq: { pay_token: link.token } }), series.first({ eq: { pay_token: link.token } })]);
    if (visit && (visit.status !== "requested" || Date.parse(visit.starts_at) < Date.now())) continue;
    if (plan?.filled_to) continue; // the office set the visits up, so payment was arranged another way
    sent += await once(`unpaid:${link.token}`, async () => {
      if (visit || plan) {
        const user = await users.first({ eq: { email: link.customer_email.toLowerCase(), role: "client" } });
        const person = await people.get((visit ?? plan)!.person_id);
        if (!user || !person) return true;
        const name = firstName(person.name);
        await notify([user.id], (t) => ({ title: t("Your booking isn’t finished yet"), body: person.relationship === "Me" ? t("Your visit is saved, but not paid for. Tap to finish booking, or to cancel it.") : t("{name}’s visit is saved, but not paid for. Tap to finish booking, or to cancel it.", { name }), url: visit ? `/connect/visits/${visit.id}` : `/connect/family/${person.id}`, icon: "card", email: "quiet", button: t("Finish booking") }));
      } else if (!(await sendFinishBooking({ to: link.customer_email, name: link.customer_name, url: `${siteBase()}/checkout/${link.token}`, key: `finish-booking/${link.token}` }))) return false;
      await note("Reminded someone to finish booking");
      return true;
    });
  }
  return sent;
}

export const followUpMessages = async () => (await askAboutFirst()) + (await remindUnpaid());
