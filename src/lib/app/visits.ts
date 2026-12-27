import "server-only";
import crypto from "crypto";
import { cache } from "react";
import { findPersonData, getPaymentLink, getPlans, type PaymentLink } from "../db";
import type { Plan } from "../pricing";
import { inEnglish, type T } from "../i18n/translate";
import { getAppT } from "./auth";
import { family, messages, newId, now, people, reads, series, users, visits, type AppUser, type Person, type Series, type Visit } from "./store";
import { addDays, dayKey, ukTime, weekday } from "./time";
import { readPhone } from "../validation";
import { isCleared } from "./vetting";
import { coverFor, firstName, minutesLabel, type VisitStatus } from "./words";

// Who may see what, and how visits are put together for the screens.

const DAY = 86400_000;
const iso = (ms: number) => new Date(ms).toISOString();

// ---------- people receiving visits ----------
export type Access = { person: Person; mine: boolean; canBook: boolean };

/** Everyone this user may see: their own people and ones shared with them, a visitor's current clients, or all for the office. */
export const peopleFor = cache(async (user: AppUser): Promise<Access[]> => {
  if (user.role === "org") return []; // organisations never come through here (see orgs.ts)
  if (user.role === "office") return (await people.list({ eq: { archived: false }, order: ["name", "asc"] })).map((person) => ({ person, mine: false, canBook: true }));
  if (user.role === "staff") {
    if (!(await isCleared(user.id))) return [];
    // A visitor sees someone only around their own visits: two weeks either side.
    const near = await visits.list({ eq: { staff_id: user.id }, gte: { starts_at: iso(Date.now() - 14 * DAY) }, lt: { starts_at: iso(Date.now() + 14 * DAY) } });
    const ids = [...new Set(near.filter((v) => v.status !== "cancelled").map((v) => v.person_id))];
    return (await people.list({ in: { id: ids }, order: ["name", "asc"] })).map((person) => ({ person, mine: false, canBook: false }));
  }
  const [own, shared] = await Promise.all([people.list({ eq: { owner_id: user.id, archived: false }, order: ["created_at", "asc"] }), family.list({ eq: { email: user.email } })]);
  const others = await people.list({ in: { id: shared.map((s) => s.person_id) }, eq: { archived: false } });
  return [
    ...own.map((person) => ({ person, mine: true, canBook: true })),
    ...others.filter((p) => p.owner_id !== user.id).map((person) => ({ person, mine: false, canBook: !!shared.find((s) => s.person_id === person.id)?.can_book })),
  ];
});

export async function personFor(user: AppUser, id: string): Promise<Access | null> {
  return (await peopleFor(user)).find((a) => a.person.id === id) ?? null;
}

/** Everyone who follows this person's visits: whoever added them, plus family who have joined. */
export async function followers(person: Person): Promise<(string | null)[]> {
  const shared = await family.list({ eq: { person_id: person.id } });
  const joined = await users.list({ in: { email: shared.map((s) => s.email) } });
  return [person.owner_id, ...joined.map((u) => u.id)];
}

// ---------- visits as the screens show them ----------
export type Mini = { id: string; name: string; first: string; photo: string | null };
export type VisitView = {
  id: string;
  ref: string;
  title: string;
  person: Mini & { town: string; me: boolean };
  staff: Mini | null;
  status: VisitStatus;
  starts_at: string;
  minutes: number;
  eta: number | null;
  tasks: { label: string; done_at: string | null }[];
  ask: string;
  times: Visit["times"];
  near: boolean | null;
  late: boolean;
  /** The new arrival time, once the visitor has said they're running late. */
  expected: string | null;
  /** Why they're late. Never filled in for a family. */
  delay: { reason: string; note: string; at: string } | null;
  update: { mood: string; note: string; photos: string[] } | null;
  /** Finished, but the office is still reading the update. */
  updateWaiting: boolean;
  rating: number | null;
  payment: "none" | "plan" | "paid" | "due";
  payToken: string | null;
  cover: string;
  repeats: boolean;
  /** Who this user would be moving or cancelling it as. Empty when they can't. */
  change: "" | "family" | "office";
};

const mini = (u: { id: string; name: string; photo: string | null }): Mini => ({ id: u.id, name: u.name, first: firstName(u.name), photo: u.photo });
export { mini };

export const visitTitle = (minutes: number, person: Person, t: T = inEnglish) => {
  const name = firstName(person.name);
  const me = person.relationship === "Me";
  if (minutes === 60) return me ? t("An hour with a friendly face") : t("An hour with {name}", { name });
  const time = minutesLabel(minutes, t);
  return me ? t("{time} with a friendly face", { time }) : t("{time} with {name}", { time, name });
};

export async function viewVisits(list: Visit[], user: AppUser): Promise<VisitView[]> {
  if (!list.length) return [];
  const [ps, ss, links, plans, mayBook] = await Promise.all([
    people.list({ in: { id: [...new Set(list.map((v) => v.person_id))] } }),
    users.list({ in: { id: [...new Set(list.map((v) => v.staff_id).filter((x): x is string => !!x))] } }),
    Promise.all([...new Set(list.map((v) => v.pay_token).filter((x): x is string => !!x))].map((t) => getPaymentLink(t))),
    getPlans({ includeDeleted: true }),
    user.role === "client" ? peopleFor(user).then((all) => all.filter((a) => a.canBook).map((a) => a.person.id)) : ([] as string[]),
  ]);
  const t = await getAppT();
  return list.flatMap((v) => {
    const p = ps.find((x) => x.id === v.person_id);
    if (!p) return [];
    const s = ss.find((x) => x.id === v.staff_id);
    const link = links.find((l) => l?.token === v.pay_token);
    const plan = plans.find((x) => x.id === link?.plan_id);
    const family = user.role === "client";
    const coming = v.status === "confirmed" || v.status === "on_way";
    const showUpdate = v.status === "finished" && !!v.update && !v.update.closed && (!family || !!v.update_ok_at);
    return [
      {
        id: v.id,
        ref: v.ref,
        title: visitTitle(v.minutes, p, t),
        person: { ...mini(p), town: p.town, me: family && p.relationship === "Me" && p.owner_id === user.id },
        staff: s ? mini(s) : null,
        status: v.status,
        starts_at: v.starts_at,
        minutes: v.minutes,
        eta: v.eta_minutes,
        tasks: v.tasks,
        ask: v.ask,
        times: v.times,
        near: v.place ? v.place.near : null,
        late: coming && (Date.now() > Date.parse(v.starts_at) + 15 * 60_000 || (!!v.delay && v.delay.due > v.starts_at)),
        expected: coming && v.delay ? v.delay.due : null,
        delay: v.delay && !family ? { reason: v.delay.reason, note: v.delay.note, at: v.delay.at } : null,
        // Only these three parts ever leave the server for a family: never the private note or the concern flag.
        update: showUpdate ? { mood: v.update!.mood, note: v.update!.note, photos: v.update!.photos } : null,
        updateWaiting: v.status === "finished" && !v.update_ok_at,
        rating: v.rating,
        // A booking cancelled before anyone paid has no payment to talk about.
        payment: !link || user.role === "staff" || (link.status === "cancelled" && !link.paid_at) ? "none" : plan && plan.kind !== "one-off" ? "plan" : link.status === "pending" ? "due" : "paid",
        payToken: user.role === "staff" ? null : v.pay_token,
        cover: p.photo ? `/connect/photo/${p.photo}` : coverFor(parseInt(p.id.slice(0, 4), 16)),
        repeats: !!v.series_id,
        change: (v.status !== "requested" && v.status !== "confirmed") || p.archived ? "" : user.role === "office" ? "office" : mayBook.includes(p.id) ? "family" : "",
      } satisfies VisitView,
    ];
  });
}

export async function visitsFor(user: AppUser, range: { from?: number; to?: number; desc?: boolean; limit?: number; personId?: string } = {}): Promise<Visit[]> {
  if (user.role === "org") return [];
  const when = {
    ...(range.from !== undefined ? { gte: { starts_at: iso(range.from) } } : {}),
    ...(range.to !== undefined ? { lt: { starts_at: iso(range.to) } } : {}),
    order: ["starts_at", range.desc ? "desc" : "asc"] as ["starts_at", "asc" | "desc"],
    limit: range.limit,
  };
  const only = range.personId ? { person_id: range.personId } : {};
  if (user.role === "office") return visits.list({ ...when, eq: only });
  if (user.role === "staff") return (await isCleared(user.id)) ? visits.list({ ...when, eq: { staff_id: user.id, ...only } }) : [];
  const ids = (await peopleFor(user)).map((a) => a.person.id).filter((id) => !range.personId || id === range.personId);
  return visits.list({ ...when, in: { person_id: ids } });
}

export async function visitFor(user: AppUser, id: string): Promise<{ visit: Visit; access: Access } | null> {
  const visit = await visits.get(id);
  if (!visit) return null;
  if (user.role === "staff") {
    // Every step of a visit goes through here, so someone who isn't approved can't open or start one.
    if (visit.staff_id !== user.id || !(await isCleared(user.id))) return null;
    const person = await people.get(visit.person_id);
    return person ? { visit, access: { person, mine: false, canBook: false } } : null;
  }
  const access = await personFor(user, visit.person_id);
  return access ? { visit, access } : null;
}

export const visitRef = () => `VIS-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

export function newVisit(v: Pick<Visit, "person_id" | "booked_by" | "minutes" | "starts_at"> & Partial<Visit>): Visit {
  return {
    id: newId(),
    ref: visitRef(),
    staff_id: null,
    want_staff_id: null,
    series_id: null,
    plan_id: null,
    pay_token: null,
    status: "requested",
    eta_minutes: null,
    tasks: [],
    ask: "",
    times: { requested: now() },
    place: null,
    update: null,
    update_ok_at: null,
    rating: null,
    rating_note: null,
    cancel_reason: null,
    reminded_at: null,
    created_at: now(),
    ...v,
  };
}

// ---------- plans ----------
const numbers = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty"];

/** Reads "Four 60-minute visits every 4 weeks" as 4 visits of 60 minutes. Null if the wording doesn't say. */
export function planSpec(plan: Pick<Plan, "allowance">): { visits: number; minutes: number; weekdays: boolean } | null {
  const m = plan.allowance.toLowerCase().match(/^\s*(\w+)\s+(\d+)[- ]minute/);
  if (!m) return null;
  const count = /^\d+$/.test(m[1]) ? Number(m[1]) : numbers.indexOf(m[1]);
  return count > 0 ? { visits: count, minutes: Number(m[2]), weekdays: /weekday/i.test(plan.allowance) } : null;
}

export const planMinutes = (plan: Plan) => planSpec(plan)?.minutes ?? (Number(plan.allowance.match(/(\d+)\s*min/i)?.[1]) || Number(plan.allowance.match(/(\d+)\s*hour/i)?.[1]) * 60 || 60);

/** How the plan's visits spread out: how many days a week, and every how many weeks. */
export function planRhythm(spec: { visits: number }) {
  return spec.visits >= 4 ? { days: Math.min(7, Math.floor(spec.visits / 4)), everyWeeks: 1 } : { days: 1, everyWeeks: Math.max(1, Math.floor(4 / spec.visits)) };
}

/** The 4-week billing period a date falls in. */
export function planPeriod(link: PaymentLink, at: number) {
  const start = Date.parse(link.paid_at ?? link.created_at);
  const n = Math.max(0, Math.floor((at - start) / (28 * DAY)));
  return { from: start + n * 28 * DAY, to: start + (n + 1) * 28 * DAY };
}

export type MyPlan = { token: string; name: string; status: PaymentLink["status"]; minutes: number; total: number; used: number; left: number; renews: string; allowance: string };

const usedBetween = async (token: string, from: number, to: number) =>
  (await visits.list({ eq: { pay_token: token }, gte: { starts_at: iso(from) }, lt: { starts_at: iso(to) } })).filter((v) => v.status !== "cancelled").length;

/** The user's paid 4-week plans, including any bought on the website with the same email. */
export async function plansOf(user: AppUser, at = Date.now()): Promise<MyPlan[]> {
  const [{ payments }, plans] = await Promise.all([findPersonData(user.email), getPlans({ includeDeleted: true })]);
  const out: MyPlan[] = [];
  for (const link of payments) {
    const plan = plans.find((p) => p.id === link.plan_id);
    if (!plan || plan.kind === "one-off" || !["paid", "past_due"].includes(link.status)) continue;
    const spec = planSpec(plan);
    const { from, to } = planPeriod(link, at);
    const used = await usedBetween(link.token, from, to);
    out.push({ token: link.token, name: plan.name, status: link.status, minutes: spec?.minutes ?? 60, total: spec?.visits ?? 0, used, left: Math.max(0, (spec?.visits ?? 0) - used), renews: iso(to), allowance: plan.allowance });
  }
  return out;
}

/** Payment links of this person's own that still wait to be paid. */
export const unpaidTokens = async (user: AppUser) => (await findPersonData(user.email)).payments.filter((l) => l.status === "pending").map((l) => l.token);

/** Puts a repeating booking's visits in the diary for the next 4 weeks. Safe to run as often as you like. */
export async function fillSeries(s: Series, force = false): Promise<number> {
  const today = dayKey();
  const last = addDays(today, 28);
  if (s.paused || (s.filled_to && s.filled_to >= last)) return 0;
  const link = await getPaymentLink(s.pay_token);
  const plan = (await getPlans({ includeDeleted: true })).find((p) => p.id === s.plan_id);
  if (!link || !plan || (link.status !== "paid" && !force)) return 0;
  const spec = planSpec(plan);
  const start = [addDays(today, 1), s.starts_on, s.filled_to ? addDays(s.filled_to, 1) : ""].sort().at(-1)!;
  const monday = (k: string) => Date.parse(`${addDays(k, 1 - weekday(k))}T12:00:00Z`);
  let made = 0;
  for (let k = start; k <= last; k = addDays(k, 1)) {
    if (!s.days.includes(weekday(k))) continue;
    if (Math.round((monday(k) - monday(s.starts_on)) / (7 * DAY)) % s.every_weeks !== 0) continue;
    const at = ukTime(k, s.time);
    const { from, to } = planPeriod(link, at.getTime());
    if (spec && (await usedBetween(s.pay_token, from, to)) >= spec.visits) continue;
    try {
      const starts_at = at.toISOString();
      if (await visits.first({ eq: { series_id: s.id, starts_at } })) continue;
      await visits.insert(newVisit({ person_id: s.person_id, booked_by: s.booked_by, minutes: s.minutes, starts_at, series_id: s.id, plan_id: s.plan_id, pay_token: s.pay_token, want_staff_id: s.want_staff_id, tasks: s.tasks.map((label) => ({ label, done_at: null })), ask: s.ask }));
      made++;
    } catch (e) {
      // Two pages can do this at the same moment; the database lets only one of them add each visit.
      if (!/duplicate|unique/i.test(e instanceof Error ? e.message : "")) throw e;
    }
  }
  await series.update(s.id, { filled_to: last });
  return made;
}

/** After a payment: the repeating visits it covers go in the diary. */
export async function fillPaid(token: string) {
  for (const s of await series.list({ eq: { pay_token: token } })) await fillSeries(s);
}

/** Every night: keeps all repeating visits topped up, even for families who don't open the app. */
export async function fillAll() {
  let made = 0;
  for (const s of await series.list({ eq: { paused: false } })) made += await fillSeries(s);
  return made;
}

export async function fillFor(user: AppUser) {
  const ids = (await peopleFor(user)).map((a) => a.person.id);
  for (const s of await series.list({ in: { person_id: ids } })) await fillSeries(s);
}

/** `answers` are for the boxes of the "add someone" form. `id` is set when they're already on their own list. */
export type Known = { id?: string; answers: Record<string, string> };

/** What we hold about a client, so they aren't asked again when the visits are for them. */
export async function knownAbout(user: AppUser): Promise<Known> {
  const own = await people.list({ eq: { owner_id: user.id, relationship: "Me" }, order: ["created_at", "desc"] });
  const listed = own.find((p) => !p.archived);
  if (listed) return { id: listed.id, answers: {} };
  const old = own[0]; // they took themselves off the list, and are coming back
  const all = {
    name: old?.name || user.name,
    phone: readPhone(user.phone ?? "") ?? readPhone(old?.phone ?? "") ?? "",
    postcode: old?.postcode ?? "",
    address_line: old?.address_line ?? "",
    town: old?.town ?? "",
    likes: old?.likes ?? "",
    good_to_know: old?.good_to_know ?? "",
    entry_notes: old?.entry_notes ?? "",
    emergency_name: old?.emergency_name ?? "",
    emergency_phone: readPhone(old?.emergency_phone ?? "") ?? "",
  };
  return { answers: Object.fromEntries(Object.entries(all).filter(([, x]) => x)) };
}

/** Someone who already booked on the website finds the person they booked for waiting in the app. */
export async function bringFromWebsite(user: AppUser) {
  if (user.role !== "client") return;
  const { enquiries } = await findPersonData(user.email);
  const latest = enquiries.find((e) => e.type === "booking");
  if (latest) {
    const patch: Partial<AppUser> = { ...(user.name || !latest.full_name ? {} : { name: latest.full_name }), ...(user.phone || !latest.phone ? {} : { phone: latest.phone }) };
    if (Object.keys(patch).length) await users.update(user.id, patch);
  }
  if ((await people.list({ eq: { owner_id: user.id }, limit: 1 })).length) return;
  const seen = new Set<string>();
  for (const e of enquiries.filter((x) => x.type === "booking")) {
    const get = (k: string) => (typeof e.payload[k] === "string" ? (e.payload[k] as string) : "");
    const name = get("person_name") || e.full_name || "";
    if (!name || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    const { lat, lng } = await findPlace(get("postcode"));
    await people.insert(blankPerson({ owner_id: user.id, name, relationship: e.relationship === "myself" ? "Me" : "", address_line: get("address_line"), town: get("town"), postcode: get("postcode"), lat, lng }));
  }
}

export const blankPerson = (p: Pick<Person, "owner_id" | "name"> & Partial<Person>): Person => ({
  id: newId(),
  relationship: "",
  photo: null,
  phone: null,
  address_line: "",
  town: "",
  postcode: "",
  lat: null,
  lng: null,
  likes: "",
  good_to_know: "",
  entry_notes: "",
  emergency_name: "",
  emergency_phone: "",
  archived: false,
  created_at: now(),
  ...p,
});

/** Where a postcode is, from the free postcodes.io service. Used only to check a visitor arrived at the right place, and for the pin on the map. */
export async function findPlace(postcode: string): Promise<{ lat: number | null; lng: number | null; unknown: boolean }> {
  try {
    const res = await fetch(`https://api.postcodes.io/postcodes/${encodeURIComponent(postcode)}`, { signal: AbortSignal.timeout(4000) });
    const r = (await res.json()).result;
    return { lat: r?.latitude ?? null, lng: r?.longitude ?? null, unknown: res.status === 404 };
  } catch {
    return { lat: null, lng: null, unknown: false };
  }
}

export function metresBetween(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const rad = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2;
  return Math.round(12742000 * Math.asin(Math.sqrt(h)));
}

/** What the ring round the visitor's face measures: the way there, then the visit itself. Null when neither is happening. */
export function ringOf(v: VisitView): { from: string; to: string; done?: boolean } | null {
  const after = (at: string, minutes: number) => iso(Date.parse(at) + minutes * 60_000);
  if (v.status === "on_way" && v.times.on_way) return { from: v.times.on_way, to: v.expected ?? after(v.times.on_way, v.eta ?? 15) };
  if (v.status === "arrived" && v.times.arrived) return { from: v.times.arrived, to: after(v.times.arrived, v.minutes) };
  return null;
}

// ---------- visitors ----------
export async function staffStats(staffId: string) {
  const done = await visits.list({ eq: { staff_id: staffId, status: "finished" } });
  const rated = done.filter((v) => v.rating);
  return { visits: done.length, rating: rated.length ? rated.reduce((n, v) => n + v.rating!, 0) / rated.length : null, ratings: rated.length };
}

/** Visitors a family has met or is about to meet, most recent first. */
export async function visitorsOf(user: AppUser): Promise<AppUser[]> {
  const list = await visitsFor(user, { desc: true });
  const ids = [...new Set(list.map((v) => v.staff_id).filter((x): x is string => !!x))];
  const found = await users.list({ in: { id: ids } });
  return ids.map((id) => found.find((u) => u.id === id)).filter((u): u is AppUser => !!u);
}

// ---------- messages ----------
export type Thread = { person: Mini; last: { text: string; at: string; mine: boolean } | null; unread: number; /** Someone else has written, so there is something to mark as unread. */ heard: boolean; /** The newest few, for a quick look without opening the chat. Oldest first. */ recent: { id: string; text: string; mine: boolean }[] };

export async function threadsFor(user: AppUser): Promise<Thread[]> {
  const list = (await peopleFor(user)).map((a) => a.person);
  const ids = list.map((p) => p.id);
  const [all, seen] = await Promise.all([messages.list({ in: { person_id: ids }, order: ["created_at", "desc"], limit: 600 }), reads.list({ eq: { user_id: user.id } })]);
  return list
    .map((p) => {
      const mine = all.filter((m) => m.person_id === p.id);
      const since = seen.find((r) => r.person_id === p.id)?.read_at ?? "";
      const last = mine[0];
      return { person: mini(p), last: last ? { text: last.text, at: last.created_at, mine: last.from_id === user.id } : null, unread: mine.filter((m) => m.from_id !== user.id && m.created_at > since).length, heard: mine.some((m) => m.from_id !== user.id), recent: mine.slice(0, 3).reverse().map((m) => ({ id: m.id, text: m.text.length > 220 ? `${m.text.slice(0, 220)}…` : m.text, mine: m.from_id === user.id })) };
    })
    .sort((a, b) => (b.last?.at ?? "").localeCompare(a.last?.at ?? ""));
}
