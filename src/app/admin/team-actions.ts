"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin, type AdminSession } from "@/lib/admin-auth";
import { prepare } from "@/lib/app/auth";
import { users, type AppUser } from "@/lib/app/store";
import { addTeamMember, cancelInvite, inviteLink, isTeam, sendInvite, stillBusy, switchAccess } from "@/lib/app/team";
import { checkIdeas, firstName } from "@/lib/app/words";
import { logActivity } from "@/lib/db";
import { rateLimited } from "@/lib/spam";
import { clean, normalisePhone } from "@/lib/validation";

/** `link` is the join link, for sending another way when an email doesn't arrive. */
export type TeamResult = { ok: true; message: string; link?: string } | { ok: false; error: string };
const no = (error: string): TeamResult => ({ ok: false, error });

const actor = (me: AdminSession) => me.name || me.email;
const inviter = (me: AdminSession) => (me.master || !me.name ? "The AngelCheck team" : me.name);
function done(message: string, link?: string): TeamResult {
  revalidatePath("/admin/team");
  return { ok: true, message, link };
}

/** Someone on the team that this admin may change: editors look after visitors, only owners look after office people. */
async function member(id: unknown): Promise<{ me: AdminSession; u: AppUser } | { error: string }> {
  const me = await requireAdmin();
  const u = await users.get(clean(id, 40));
  if (!u || !isTeam(u)) return { error: "We couldn’t find that person. Refresh the page and try again." };
  if (u.role === "office" && me.role !== "owner") return { error: "Only an owner can change office people." };
  return { me, u };
}

export async function inviteMember(f: FormData): Promise<TeamResult> {
  const me = await requireAdmin();
  const role = f.get("role") === "office" ? "office" : "staff";
  if (role === "office" && me.role !== "owner") return no("Only an owner can invite office people.");
  const name = clean(f.get("name"), 80);
  if (name.length < 2) return no("Please add their name.");
  if (!(await prepare())) return no("The app’s database tables aren’t set up yet. Run migration 0010 in Supabase first.");
  if (await rateLimited(me.id, 40, 60 * 60_000, "team-invite")) return no("That’s a lot of invites at once. Please wait an hour.");
  const r = await addTeamMember({ role, name, email: clean(f.get("email"), 160), by: inviter(me) });
  if ("error" in r) return no(r.error);
  await logActivity(actor(me), role === "office" ? "Invited to the team (office)" : "Invited to the team (visitor)", r.user.email);
  return done(r.sent ? `Invite sent to ${r.user.email}.` : `${firstName(name)} is added, but the email didn’t go. Send them this link yourself.`, r.link);
}

export async function resendInvite(id: string): Promise<TeamResult> {
  const m = await member(id);
  if ("error" in m) return no(m.error);
  if (!m.u.active) return no("Switch their access back on first.");
  if (!m.u.prefs.invite && m.u.last_seen_at) return no("They have already joined.");
  if (await rateLimited(m.u.id, 5, 60 * 60_000, "team-resend")) return no("We’ve sent a few already. Please wait an hour, or copy the link.");
  const r = await sendInvite(m.u, inviter(m.me));
  await logActivity(actor(m.me), "Invite sent again", m.u.email);
  return done(r.sent ? `Invite sent again to ${m.u.email}.` : "The email didn’t go. Send them this link yourself.", r.link);
}

export async function copyInvite(id: string): Promise<TeamResult> {
  const m = await member(id);
  if ("error" in m) return no(m.error);
  if (!m.u.prefs.invite || Date.parse(m.u.prefs.invite.until) < Date.now()) return no("This invite has run out. Send it again first.");
  await logActivity(actor(m.me), "Invite link copied", m.u.email);
  return { ok: true, message: `Only share this with ${firstName(m.u.name)}. It signs them in.`, link: await inviteLink(m.u) };
}

export async function saveMember(f: FormData): Promise<TeamResult> {
  const m = await member(f.get("id"));
  if ("error" in m) return no(m.error);
  const { me, u } = m;
  const name = clean(f.get("name"), 80);
  if (name.length < 2) return no("Please add their name.");
  const typed = clean(f.get("phone"), 30);
  const phone = typed ? normalisePhone(typed.replace(/^0(?!0)/, "+44")) : null;
  if (typed && !phone) return no("That phone number doesn’t look right. Check it, or leave it empty.");
  const role = me.role === "owner" && (f.get("role") === "office" || f.get("role") === "staff") ? (f.get("role") as "office" | "staff") : u.role;
  if (role !== u.role) {
    const busy = await stillBusy(u);
    if (busy) return no(busy);
  }
  const checks = role === "staff" && u.role === "staff" ? checkIdeas.filter((c) => f.getAll("checks").includes(c)) : (u.profile.checks ?? []);
  await users.update(u.id, { name, phone, role, profile: { ...u.profile, checks }, prefs: { ...u.prefs, office: role === "office" } });
  await logActivity(actor(me), role !== u.role ? `Team member moved to ${role === "office" ? "office" : "visitors"}` : "Team member updated", u.email);
  return done("Saved.");
}

export async function setMemberAccess(id: string, active: boolean): Promise<TeamResult> {
  const m = await member(id);
  if ("error" in m) return no(m.error);
  const problem = await switchAccess(m.u, active === true);
  if (problem) return no(problem);
  await logActivity(actor(m.me), active ? "Team access switched on" : "Team access switched off", m.u.email);
  return done(active ? "Access is back on." : "Access switched off. They’ve been signed out.");
}

export async function takeBackInvite(id: string): Promise<TeamResult> {
  const m = await member(id);
  if ("error" in m) return no(m.error);
  const problem = await cancelInvite(m.u);
  if (problem) return no(problem);
  await logActivity(actor(m.me), "Invite taken back", m.u.email);
  return done("Invite taken back.");
}
