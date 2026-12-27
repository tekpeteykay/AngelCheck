import "server-only";
import crypto from "crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { ignoreMissingApp } from "../db";
import { requireUser } from "./auth";
import { demoOrg } from "./org-demo";
import { edges, toOrgVisit, type OrgVisit, type Range } from "./org-report";
import { blankSettings } from "./org-words";
import { followUps, now, orgs, referrals, users, visits, type AppUser, type Org, type Person, type Referral, type Visit } from "./store";
import { dayKey } from "./time";

/**
 * Organisations that refer people to us, such as a council or a housing association. Someone at an organisation sees only
 * its own referrals, whether visits happened, and (for people who agreed) how they felt. Never notes, photos, messages,
 * addresses of visitors, or how to get in. Someone who didn't agree to share shows up in totals and on the bill, unnamed.
 */

const DEMO_COOKIE = "ac_org_view";
export type OrgView = { me: AppUser; org: Org; mode: "org" | "preview" | "demo" };
/** Enough to read an organisation's visits, for jobs that run with nobody signed in. */
export type OrgSource = Pick<OrgView, "org" | "mode">;

const full = (o: Org): Org => ({ ...o, settings: { ...blankSettings(dayKey(o.created_at)), ...o.settings } });
export const getOrg = async (id: string | null | undefined) => {
  const o = await orgs.get(id);
  return o ? full(o) : null;
};
export const allOrgs = async () => ((await orgs.list({ order: ["name", "asc"] }).catch(ignoreMissingApp)) ?? []).map(full);

/** Who is looking at an organisation's screens: someone who works there, or the office looking at them (nothing can be changed then). */
export const orgView = cache(async (): Promise<OrgView> => {
  const me = await requireUser("org", "office");
  if (me.role === "org") {
    const org = await getOrg(me.org_id);
    if (!org?.active) redirect("/connect/org-off");
    return { me, org, mode: "org" };
  }
  const which = (await cookies()).get(DEMO_COOKIE)?.value;
  if (which === "demo") return { me, org: demoOrg().org, mode: "demo" };
  const org = await getOrg(which);
  if (!org) redirect("/connect/orgs");
  return { me, org, mode: "preview" };
});
export async function lookAt(which: string | null) {
  const jar = await cookies();
  if (which) jar.set(DEMO_COOKIE, which, { path: "/connect", httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" });
  else jar.delete({ name: DEMO_COOKIE, path: "/connect" });
}

/** Visits of one organisation, or of everyone. The database gives at most 1,000 rows at a time, so a long period is fetched in halves until each part fits. */
export async function visitsBetween(orgId: string | null, from: number, to: number): Promise<Visit[]> {
  const rows = await visits.list({ eq: orgId ? { org_id: orgId } : {}, gte: { starts_at: new Date(from).toISOString() }, lt: { starts_at: new Date(to).toISOString() }, order: ["starts_at", "asc"], limit: 1000 });
  if (rows.length < 1000 || to - from < 60_000) return rows;
  const half = Math.floor((from + to) / 2);
  return [...(await visitsBetween(orgId, from, half)), ...(await visitsBetween(orgId, half, to))];
}

export const referralsOf = cache(async (view: OrgSource): Promise<Referral[]> => (view.mode === "demo" ? demoOrg().referrals : referrals.list({ eq: { org_id: view.org.id }, order: ["created_at", "desc"] })));

/** Whether an organisation may see this person's visits one by one. */
export const shares = (r: Pick<Referral, "agreement" | "status">) => r.agreement.share && (r.status === "accepted" || r.status === "ended");

export async function orgVisits(view: OrgSource, range: Pick<Range, "from" | "to">): Promise<OrgVisit[]> {
  const { from, to } = edges(range);
  if (view.mode === "demo") return demoOrg().visits.filter((v) => Date.parse(v.starts_at) >= from && Date.parse(v.starts_at) < to).sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  const [rows, list] = await Promise.all([visitsBetween(view.org.id, from, to), referralsOf(view)]);
  const byPerson = new Map(list.filter((r) => r.person_id && shares(r)).map((r) => [r.person_id!, r]));
  return rows.map((v) => {
    const r = byPerson.get(v.person_id);
    return toOrgVisit(v, r ? { referral: r.id, name: r.details.name, ownRef: r.details.own_ref, mood: view.org.settings.wellbeing && r.agreement.wellbeing } : null, view.org.settings.rates);
  });
}

/** How many worries were raised at these visits, and how many are dealt with. Numbers only: the office rings the organisation about anything serious. */
export async function orgWorries(view: OrgSource, list: OrgVisit[], range: Pick<Range, "from" | "to">): Promise<{ raised: number; closed: number }> {
  if (view.mode === "demo") {
    const { from, to } = edges(range);
    const all = demoOrg().worries.filter((w) => Date.parse(w.at) >= from && Date.parse(w.at) < to);
    return { raised: all.length, closed: all.filter((w) => w.closed).length };
  }
  const ids = list.map((v) => v.id);
  const found = (await Promise.all(Array.from({ length: Math.ceil(ids.length / 200) }, (_, i) => followUps.list({ in: { visit_id: ids.slice(i * 200, i * 200 + 200) }, eq: { kind: "concern" } })))).flat();
  return { raised: found.length, closed: found.filter((f) => f.status === "closed").length };
}

/** The day of their first visit, which is where their bills start. */
export async function firstVisitDay(view: OrgSource): Promise<string> {
  if (view.mode === "demo") return dayKey(view.org.created_at);
  const v = await visits.first({ eq: { org_id: view.org.id }, order: ["starts_at", "asc"] });
  return dayKey(v?.starts_at ?? now());
}

// ---------- links between a person and an organisation ----------
export const referralFor = async (personId: string) => (await referrals.list({ eq: { person_id: personId }, order: ["created_at", "desc"], limit: 1 }).catch(ignoreMissingApp))?.[0] ?? null;
/** The organisation's referral someone's visits come under right now. Someone a family added never has one. */
export async function referralOf(person: Pick<Person, "id" | "owner_id">): Promise<Referral | null> {
  if (person.owner_id) return null;
  const r = await referralFor(person.id);
  return r?.status === "accepted" ? r : null;
}
/** What to add to a visit the office books, so the right organisation pays, at today's price. */
export async function billTo(person: Pick<Person, "id" | "owner_id">, minutes: number): Promise<Pick<Visit, "org_id" | "org_price"> | object> {
  const org = await getOrg((await referralOf(person))?.org_id);
  return org ? { org_id: org.id, org_price: org.settings.rates[minutes] ?? null } : {};
}

// ---------- changing things ----------
type Kept = { log: Org["log"]; rev: number };
/** Changes a row and adds a line to its history. Tried again if someone else changed it at the same moment. */
async function change<T extends Kept>(t: { get: (id: string) => Promise<T | null>; update: (id: string, patch: Partial<T>, only: { eq: Partial<T> }) => Promise<boolean> }, id: string, by: string, how: (row: T) => { patch: Partial<T>; what: string } | string): Promise<string | null> {
  for (let i = 0; i < 4; i++) {
    const old = await t.get(id);
    if (!old) return "We couldn’t find that.";
    const r = how(old);
    if (typeof r === "string") return r;
    if (await t.update(id, { ...r.patch, rev: old.rev + 1, log: [...old.log, { at: now(), by, what: r.what }] } as Partial<T>, { eq: { rev: old.rev } as Partial<T> })) return null;
  }
  return "Someone else just changed this. Please try again.";
}
export const changeOrg = (id: string, by: string, how: (o: Org) => { patch: Partial<Org>; what: string } | string) => change<Org>({ get: getOrg, update: orgs.update }, id, by, how);
export const changeReferral = (id: string, by: string, how: (r: Referral) => { patch: Partial<Referral>; what: string } | string) => change<Referral>(referrals, id, by, how);

export const orgPeople = (orgId: string) => users.list({ eq: { org_id: orgId, role: "org" }, order: ["name", "asc"] });
export const newReferralRef = () => `REF-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
/** Referrals nobody in the office has answered yet. */
export const waitingReferrals = async () => (await referrals.list({ eq: { status: "new" }, order: ["created_at", "asc"] }).catch(ignoreMissingApp)) ?? [];
