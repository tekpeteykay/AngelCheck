import "server-only";
import { getPaymentLink, ignoreMissingApp } from "../db";
import { wantingCamera } from "./camera";
import { getAppT } from "./auth";
import { offers, people, users, visits, type AppUser, type Offer, type Visit } from "./store";
import { addDays, clock, dayKey, ukTime, weekday } from "./time";
import { clearedOn, isCleared, vettingFor, vettingOf } from "./vetting";
import { metresBetween, mini, type Mini } from "./visits";

// Visits that nobody has yet: what visitors may see of them, and who has offered to go.

/** Everything a visitor may know before a visit is theirs: never the name, address, photo or the family's own words. */
export type OpenVisit = {
  id: string;
  starts_at: string;
  minutes: number;
  town: string;
  tasks: string[];
  /** The family wrote something as well. It can name people, so it waits until the visit is theirs. */
  hasNote: boolean;
  wanted: boolean;
  /** The family would like the visitor to wear a body camera. */
  camera: boolean;
  offered: boolean;
  /** Why they can't go, such as another visit at the same time. */
  clash: string | null;
};

/** Offers, or null until migration 0011 has added their table. */
const offerList = (q: Parameters<typeof offers.list>[0]): Promise<Offer[] | null> => offers.list(q).catch(ignoreMissingApp);

const end = (v: Visit) => Date.parse(v.starts_at) + v.minutes * 60_000;
/** Another visit of theirs too close to this one. Half an hour either side leaves time to travel. */
const clashFor = (visit: Visit, staffId: string, list: Visit[]) =>
  list.find((x) => x.staff_id === staffId && x.id !== visit.id && x.status !== "cancelled" && Date.parse(x.starts_at) < end(visit) + 30 * 60_000 && end(x) > Date.parse(visit.starts_at) - 30 * 60_000);

const dayOf = (v: Visit) => dayKey(v.starts_at);
const visitsOn = (days: string[], staffId?: string) =>
  days.length
    ? visits.list({ ...(staffId ? { eq: { staff_id: staffId } } : {}), gte: { starts_at: ukTime(days[0], "00:00").toISOString() }, lt: { starts_at: ukTime(addDays(days.at(-1)!, 1), "00:00").toISOString() }, order: ["starts_at", "asc"] })
    : Promise.resolve([]);
const daysOf = (list: Visit[]) => [...new Set(list.map(dayOf))].sort();

/** Waiting for a visitor, still to come, and not an unfinished checkout. */
export const stillOpen = (list: Visit[]) => withoutUnpaid(list.filter((v) => v.status === "requested" && !v.staff_id && Date.parse(v.starts_at) > Date.now()));

/** Leaves out visits whose payment was started and never finished. */
export async function withoutUnpaid(open: Visit[]): Promise<Visit[]> {
  const links = await Promise.all([...new Set(open.map((v) => v.pay_token).filter((x): x is string => !!x))].map((t) => getPaymentLink(t)));
  const unpaid = new Set(links.filter((l) => l && l.status !== "paid" && l.status !== "past_due").map((l) => l!.token));
  return open.filter((v) => !v.pay_token || !unpaid.has(v.pay_token));
}

/** The visits a visitor can offer to take, or null until the offers table exists. */
export async function openVisitsFor(me: AppUser): Promise<OpenVisit[] | null> {
  if (!(await isCleared(me.id))) return [];
  const mine = await offerList({ eq: { user_id: me.id } });
  if (!mine) return null;
  const open = await stillOpen(await visits.list({ eq: { status: "requested", staff_id: null }, gte: { starts_at: new Date().toISOString() }, order: ["starts_at", "asc"], limit: 100 }));
  const [ps, diary] = await Promise.all([people.list({ in: { id: [...new Set(open.map((v) => v.person_id))] }, eq: { archived: false } }), visitsOn(daysOf(open), me.id)]);
  const filmed = await wantingCamera(open);
  const mayGo = await vettingOf(me.id);
  const t = await getAppT();
  return open.flatMap((v) => {
    if (!clearedOn(mayGo, dayOf(v))) return [];
    const person = ps.find((p) => p.id === v.person_id);
    if (!person) return [];
    const clash = clashFor(v, me.id, diary);
    return [
      {
        id: v.id,
        starts_at: v.starts_at,
        minutes: v.minutes,
        town: person.town,
        tasks: v.tasks.map((x) => x.label),
        hasNote: !!v.ask,
        wanted: v.want_staff_id === me.id,
        camera: filmed.has(v.id),
        offered: mine.some((o) => o.visit_id === v.id),
        clash: clash ? t("You have a visit at {time} that day", { time: clock(clash.starts_at) }) : null,
      },
    ];
  });
}

/** One visit, if this visitor may still offer to take it. */
export async function openVisitFor(me: AppUser, id: string) {
  const visit = await visits.get(id);
  if (!visit || !(await isCleared(me.id)) || !(await isCleared(me.id, dayOf(visit))) || !(await stillOpen([visit])).length) return null;
  const person = await people.get(visit.person_id);
  if (!person || person.archived) return null;
  return { visit, person, clash: clashFor(visit, me.id, await visitsOn([dayOf(visit)], me.id)) ?? null };
}

export type Choice = Mini & { note: string; ok: boolean; asked: boolean; offered: boolean; /** From their home to the visit, in a straight line. Null when either place isn't known. */ miles: number | null; /** Not too far to be suggested. Someone whose home isn’t known counts as near, so nobody is left out by mistake. */ near: boolean };
/** Miles. Further than this and we never suggest or ask someone by ourselves. The office still can. */
const NEAR = 15;
const awayLabel = (miles: number) => (miles < 1 ? "less than a mile away" : `about ${Math.round(miles)} ${Math.round(miles) === 1 ? "mile" : "miles"} away`);

/** For the office: every approved visitor, how well each visit suits them, and who has offered. Best first. */
export async function choicesFor(list: Visit[]): Promise<Map<string, Choice[]>> {
  if (!list.length) return new Map();
  const [team, diary, given, homes] = await Promise.all([users.list({ eq: { role: "staff", active: true }, order: ["name", "asc"] }), visitsOn(daysOf(list)), offerList({ in: { visit_id: list.map((v) => v.id) } }), people.list({ in: { id: [...new Set(list.map((v) => v.person_id))] } })]);
  const checked = await vettingFor(team.map((u) => u.id));
  return new Map(
    list.map((v) => {
      const day = dayOf(v);
      const home = homes.find((p) => p.id === v.person_id);
      const row = team.filter((u) => clearedOn(checked.get(u.id)!) && clearedOn(checked.get(u.id)!, day)).map((u) => {
        const clash = clashFor(v, u.id, diary);
        const busy = diary.filter((x) => x.staff_id === u.id && x.id !== v.id && x.status !== "cancelled" && dayOf(x) === day).length;
        const offered = !!given?.some((o) => o.visit_id === v.id && o.user_id === u.id);
        // Offering for a day they don't usually work means that they can.
        const off = !offered && !!u.profile.days?.length && !u.profile.days.includes(weekday(day));
        const spot = checked.get(u.id)!.details.spot;
        const miles = spot && home?.lat != null && home.lng != null ? metresBetween(spot, { lat: home.lat, lng: home.lng }) / 1609.344 : null;
        const note = clash ? `Has a visit at ${clock(clash.starts_at)}` : off ? "Doesn’t usually work this day" : busy ? `${busy} other ${busy === 1 ? "visit" : "visits"} that day` : "Free all day";
        return { ...mini(u), note: miles === null ? note : `${note}, ${awayLabel(miles)}`, miles, near: miles === null || miles <= NEAR, ok: !clash && !off, asked: u.id === v.want_staff_id, offered };
      });
      const rank = (c: Choice) => Number(c.asked) * 4 + Number(c.offered) * 2 + Number(c.ok);
      return [v.id, row.sort((a, b) => rank(b) - rank(a) || (a.miles ?? NEAR) - (b.miles ?? NEAR))];
    }),
  );
}

/** "Amara (about 2 miles away) or Tom" for a visit nobody has: up to three people who are free, best first. Empty when nobody is. */
export const suggestion = (choices: Choice[] = []) => new Intl.ListFormat("en-GB", { type: "disjunction" }).format(choices.filter((c) => c.ok && c.near).slice(0, 3).map((c) => (c.miles === null ? c.first : `${c.first} (${awayLabel(c.miles)})`)));

export const offerId = (visitId: string, userId: string) => `${visitId}:${userId}`;

/** Clears a visit's offers once they no longer count, and returns who had offered. */
export async function takeOffers(visitId: string): Promise<string[]> {
  const list = await offerList({ eq: { visit_id: visitId } });
  if (!list?.length) return [];
  await offers.remove({ eq: { visit_id: visitId } });
  return list.map((o) => o.user_id);
}
