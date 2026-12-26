import "server-only";
import { getAdminUserByEmail, ignoreMissingApp } from "../db";
import { sendTeamInvite } from "../email";
import { siteUrl } from "../stripe";
import { EMAIL_RE } from "../validation";
import { blankUser, joinToken } from "./auth";
import { family, followUps, newId, notices, now, people, pushes, users, visits, type AppUser, type Profile } from "./store";
import { changeVetting, vettingOf } from "./vetting";
import { langOf, tFor } from "./language";
import { firstName, openStatuses } from "./words";

/**
 * The people who work for AngelCheck: visitors, and office people who run visits in the app.
 * None of them can sign in to the website admin. Used by Admin > Team and by the app's own People screen.
 */

export type TeamRole = "staff" | "office";
const INVITE_DAYS = 7;

/** Office people come in two kinds: website logins (looked after under Website logins) and people invited from Admin > Team. */
export const isTeam = (u: AppUser) => u.role === "staff" || (u.role === "office" && !!u.prefs.office);

export type TeamState = "off" | "expired" | "invited" | "waiting" | "joined";
export function teamState(u: AppUser): TeamState {
  if (!u.active) return "off";
  if (u.prefs.invite) return Date.parse(u.prefs.invite.until) < Date.now() ? "expired" : "invited";
  return u.last_seen_at ? "joined" : "waiting";
}

export const inviteLink = async (u: AppUser) => `${siteUrl()}/connect/join?t=${await joinToken(u)}`;

/** Emails the join link. Sending again keeps the same link and gives it another week, so an earlier email still works. */
export async function sendInvite(u: AppUser, by: string): Promise<{ user: AppUser; link: string; sent: boolean }> {
  const invite = { key: u.prefs.invite?.key ?? newId(), by, until: new Date(Date.now() + INVITE_DAYS * 86400_000).toISOString() };
  const user = { ...u, prefs: { ...u.prefs, invite } };
  await users.update(u.id, { prefs: user.prefs });
  const link = await inviteLink(user);
  return { user, link, sent: await sendTeamInvite({ to: u.email, name: u.name, by, office: u.role === "office", link, days: INVITE_DAYS, t: await tFor(langOf(u)) }) };
}

export async function addTeamMember(input: { role: TeamRole; email: string; name: string; phone?: string | null; profile?: Profile; by: string }): Promise<{ user: AppUser; link: string; sent: boolean } | { error: string }> {
  const { role, name, by } = input;
  const email = input.email.trim().toLowerCase();
  if (!EMAIL_RE.test(email)) return { error: "Please check the email address." };
  if ((await getAdminUserByEmail(email))?.active) return { error: "That email has a website login, so it already opens the app as the office. Please use a different one." };
  const old = await users.first({ eq: { email } });
  if (old && isTeam(old)) return { error: old.active ? `${old.name || "That person"} is already on the team.` : `${old.name || "That person"} is on the team but switched off. Switch them back on instead.` };
  if (old?.role === "org") return { error: "Someone at an organisation is already using that email in the app." };
  // Someone who only looked round the app can join the team; a real client can't.
  if (old?.role === "client" && (await people.list({ eq: { owner_id: old.id }, limit: 1 })).length) return { error: "A client is already using that email in the app." };
  const set = { role, name, phone: input.phone ?? null, profile: input.profile ?? {} };
  const prefs = { ...old?.prefs, office: role === "office" };
  let user: AppUser;
  if (old) {
    user = { ...old, ...set, prefs, active: true, session_version: old.session_version + 1 };
    await users.update(old.id, { ...set, prefs, active: true, session_version: user.session_version });
  } else user = await users.insert(blankUser({ email, ...set, prefs }));
  const t = await tFor(langOf(user));
  await notices.insert({ id: newId(), user_id: user.id, title: t("Welcome to the AngelCheck team"), body: role === "staff" ? t("Send us your details for our checks. Once the office approves you, your visits will show on your home screen.") : "You can look after visits, visitors and clients here.", url: "/connect", icon: "halo", read_at: null, created_at: now() });
  return sendInvite(user, by);
}

/** Why this visitor can't be switched off, moved or removed yet, or null. */
export async function stillBusy(u: AppUser): Promise<string | null> {
  if (u.role !== "staff") return null;
  const ahead = await visits.list({ eq: { staff_id: u.id }, in: { status: ["confirmed", "on_way", "arrived"] } });
  return ahead.length ? `${firstName(u.name)} still has ${ahead.length} ${ahead.length === 1 ? "visit" : "visits"}. Please give those to someone else first.` : null;
}

/** What the website admin shows about someone's app account before erasing it, or null if the app doesn't know them. */
export type InApp = { name: string; role: AppUser["role"] | null; people: number; visits: number; invited: number; worries: number; /** Why they can't be erased yet. */ stop: string | null };
export async function inApp(rawEmail: string): Promise<InApp | null> {
  const email = rawEmail.trim().toLowerCase();
  const [user, shared] = await Promise.all([users.first({ eq: { email } }), family.list({ eq: { email } })]);
  if (!user) return shared.length ? { name: "", role: null, people: 0, visits: 0, invited: shared.length, worries: 0, stop: null } : null;
  const own = (await people.list({ eq: { owner_id: user.id } })).map((p) => p.id);
  const [all, worried] = await Promise.all([visits.list({ in: { person_id: own } }), followUps.list({ in: { person_id: own, kind: ["concern", "no_answer", "help"] } }).catch(ignoreMissingApp)]);
  const ahead = all.filter((v) => openStatuses.includes(v.status) && (v.status === "arrived" || v.status === "on_way" || Date.parse(v.starts_at) > Date.now())).length;
  const stop = (await stillBusy(user)) ?? (ahead ? `They still have ${ahead} ${ahead === 1 ? "visit" : "visits"} booked. Please cancel ${ahead === 1 ? "it" : "them"} in the app first, so nobody turns up.` : null);
  return { name: user.name, role: user.role, people: own.length, visits: all.length, invited: shared.length, worries: worried?.length ?? 0, stop };
}

/** Switching off signs them out everywhere straight away. */
export async function switchAccess(u: AppUser, active: boolean): Promise<string | null> {
  const busy = active ? null : await stillBusy(u);
  if (busy) return busy;
  await users.update(u.id, { active, session_version: u.session_version + 1 });
  if (active && u.role === "staff") {
    // Someone turned down before starts their checks again.
    const v = await vettingOf(u.id);
    if (v.status === "declined") await changeVetting(v, { status: "collecting", checks: {}, work_until: null, warned: null }, { name: "AngelCheck" }, "Access switched back on, checks start again");
  }
  if (!active) await pushes.remove({ eq: { user_id: u.id } });
  return null;
}

/** Takes back an invite nobody has used yet. Someone who already had an app account goes back to being an ordinary one. */
export async function cancelInvite(u: AppUser): Promise<string | null> {
  if (!u.prefs.invite) return "They have already joined. You can switch off their access instead.";
  const busy = await stillBusy(u);
  if (busy) return busy;
  if (u.last_seen_at) {
    await users.update(u.id, { role: "client", profile: {}, prefs: { push: u.prefs.push, email: u.prefs.email, lang: u.prefs.lang, shown: u.prefs.shown }, session_version: u.session_version + 1 });
    return null;
  }
  await notices.remove({ eq: { user_id: u.id } });
  await users.remove({ eq: { id: u.id } });
  return null;
}
