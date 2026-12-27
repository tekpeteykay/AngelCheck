"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { blankUser, requireUser } from "@/lib/app/auth";
import { notify, notifyOffice } from "@/lib/app/notify";
import { allOrgs, billTo, changeOrg, changeReferral, firstVisitDay, getOrg, lookAt, newReferralRef, orgPeople, orgView, orgVisits, referralOf } from "@/lib/app/orgs";
import { billOf, periodsOf } from "@/lib/app/org-report";
import { askedHow, billings, blankDetails, blankSettings, count, fundings, groups, money, orgKinds, sharingRules, visitLengths, wishes } from "@/lib/app/org-words";
import { cameras, deletePhotos, family, followUps, messages, newId, now, orgs, people, reads, referrals, series, users, visits, type Agreement, type AppUser, type Org, type OrgSettings, type Referral } from "@/lib/app/store";
import { addDays, dayKey, longDay, ukTime, weekday } from "@/lib/app/time";
import { blankPerson, findPlace, newVisit } from "@/lib/app/visits";
import { firstName, openStatuses } from "@/lib/app/words";
import { getContent } from "@/lib/cms";
import { checkVisitPostcode, fullPostcode } from "@/lib/coverage";
import { getAdminUserByEmail, ignoreMissingApp, logActivity } from "@/lib/db";
import { rateLimited } from "@/lib/spam";
import { clean, cleanMultiline, EMAIL_RE, readPhone } from "@/lib/validation";
import type { Result } from "./actions";

// Everything the buttons for organisations do. As in actions.ts, each one checks who is asking and what they may touch.
// Organisations and the office only see English, so these answers aren't translated.

const refuse = (error: string): Result => ({ ok: false, error });
const refresh = () => revalidatePath("/connect", "layout");
const str = (f: FormData, k: string, max = 200) => clean(f.get(k), max);
const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
const oneOf = <T extends string>(list: { value: T }[], v: string) => list.find((x) => x.value === v)?.value;
const DEMO: Result = { ok: true, message: "This is the demo, so nothing was saved" };
const LOOKING = "You’re looking at this as the organisation, so nothing can be changed here.";

// ---------- the organisation ----------
export async function referSomeone(f: FormData): Promise<Result> {
  const { me, org, mode } = await orgView();
  if (mode === "preview") return refuse(LOOKING);
  const s = org.settings;
  const details = {
    ...blankDetails,
    name: str(f, "name", 80), address_line: str(f, "address_line", 160), town: str(f, "town", 80), postcode: fullPostcode(str(f, "postcode", 12)) ?? "",
    contact_name: str(f, "contact_name", 80), own_ref: str(f, "own_ref", 40), group: groups.find((g) => g === str(f, "group")) ?? "", wish: wishes.find((w) => w === str(f, "wish")) ?? "",
    reason: cleanMultiline(f.get("reason"), 800), needs: cleanMultiline(f.get("needs"), 600),
  };
  if (details.name.length < 2) return refuse("Please add their name.");
  if (!details.postcode) return refuse("Please type the whole postcode, like DY1 4AB.");
  const cover = checkVisitPostcode(details.postcode, (await getContent()).settings.coverage.areas);
  if (mode !== "demo" && cover.status === "not-covered") return refuse(`We don’t visit ${cover.district} yet. Please email us and we’ll see what we can do.`);
  if (details.address_line.length < 3 || details.town.length < 2) return refuse("Please add the address we should visit.");
  for (const k of ["phone", "contact_phone"] as const) {
    const typed = str(f, k, 30);
    const phone = typed ? readPhone(typed) : "";
    if (phone === null) return refuse(k === "phone" ? "Their phone number doesn’t look right. Please check it, or leave it empty." : "The other person’s phone number doesn’t look right. Please check it, or leave it empty.");
    details[k] = phone;
  }
  if (!details.group) return refuse("Please choose what describes them best.");
  if (!details.wish) return refuse("Please choose how often they’d like a visit.");
  if (details.reason.length < 10) return refuse("Please tell us in a sentence or two why visits would help.");
  const agreement: Agreement = { by: str(f, "by") === "other" ? "other" : "person", other: str(f, "other", 120), asked_by: str(f, "asked_by", 80), asked_on: str(f, "asked_on", 10), how: askedHow.find((h) => h === str(f, "how")) ?? "", share: str(f, "share") === "yes", wellbeing: str(f, "share") === "yes" && str(f, "wellbeing") === "yes" };
  if (f.get("agreed") !== "on") return refuse("Please confirm they’ve agreed to have visits.");
  if (agreement.by === "other" && agreement.other.length < 3) return refuse("Please say who decided for them, and how they’re allowed to.");
  if (agreement.asked_by.length < 2 || !agreement.how) return refuse("Please say who asked them, and how.");
  if (!isDate(agreement.asked_on) || agreement.asked_on > dayKey() || agreement.asked_on < addDays(dayKey(), -365)) return refuse("Please check the day they were asked.");
  if (!["yes", "no"].includes(str(f, "share"))) return refuse("Please say whether they’re happy to share their visits with you.");
  if (!agreement.share && s.without_sharing === "no") return refuse("Under your agreement with us, people need to be happy to share their visits. Please call us if you’d like to talk about this person.");
  if (mode === "demo") return { ok: true, go: "/connect/org/people", message: "In the real app, we’d have this referral now" };
  if (await rateLimited(me.id, 60, 86400_000, "app-refer")) return refuse("That’s a lot of referrals today. Please email us the rest.");
  const row: Referral = { id: newId(), ref: newReferralRef(), org_id: org.id, person_id: null, status: "new", details, agreement, reason: "", log: [{ at: now(), by: me.name, what: "Referred by the organisation" }], rev: 1, created_by: me.id, created_at: now() };
  await referrals.insert(row);
  await notifyOffice({ title: `New referral from ${org.name}`, body: `${row.ref}. Tap to read it and reply.`, url: `/connect/referrals/${row.id}`, icon: "people", email: "yes" });
  refresh();
  return { ok: true, go: `/connect/org/people/${row.id}?new=1`, swap: true };
}

/** The referral, if this person may change it: their own organisation's, or any for the office on its own screens. */
async function theirs(id: string): Promise<{ me: AppUser; r: Referral } | string> {
  const me = await requireUser("org", "office");
  const r = await referrals.get(clean(id, 40));
  if (!r || (me.role === "org" && r.org_id !== (await orgView()).org.id)) return "We couldn’t find that referral.";
  return { me, r };
}

/** The person changed their mind about what is shared. It works at once, for old visits too. */
export async function changeSharing(id: string, share: boolean, wellbeing: boolean): Promise<Result> {
  const c = await theirs(id);
  if (typeof c === "string") return refuse(c);
  const agreement = { share: share === true, wellbeing: share === true && wellbeing === true };
  const org = await getOrg(c.r.org_id);
  if (!agreement.share && c.me.role === "org" && org?.settings.without_sharing === "no") await notifyOffice({ title: "Someone stopped sharing their visits", body: `${c.r.ref}, ${org.name}. Their visits carry on until you decide what happens next.`, url: `/connect/referrals/${c.r.id}`, icon: "lockHeart", email: "yes" });
  const problem = await changeReferral(c.r.id, c.me.name, (r) => ({ patch: { agreement: { ...r.agreement, ...agreement } }, what: agreement.share ? `They agreed to share their visits${agreement.wellbeing ? " and how they feel" : ""}` : "They asked to keep their visits private" }));
  if (problem) return refuse(problem);
  refresh();
  return { ok: true, message: "Saved" };
}

/** The organisation no longer needs visits for this person. A referral nobody has answered is simply taken back. */
export async function stopReferral(id: string, raw: string): Promise<Result> {
  const { mode } = await orgView();
  if (mode === "demo") return DEMO;
  if (mode === "preview") return refuse(LOOKING);
  const c = await theirs(id);
  if (typeof c === "string") return refuse(c);
  const why = clean(raw, 300);
  if (why.length < 3) return refuse("Please tell us why, in a few words.");
  const fresh = c.r.status === "new";
  if (!fresh && c.r.status !== "accepted") return refuse("This referral has already ended.");
  const problem = await changeReferral(c.r.id, c.me.name, (r) => (r.status !== c.r.status ? "This has just changed. Please look again." : { patch: fresh ? { status: "ended", reason: why } : {}, what: fresh ? `Took the referral back: ${why}` : `Asked us to stop the visits: ${why}` }));
  if (problem) return refuse(problem);
  await notifyOffice({ title: fresh ? "A referral was taken back" : "An organisation asked to stop visits", body: `${c.r.ref}. Tap to read why.`, url: `/connect/referrals/${c.r.id}`, icon: "people", email: "yes" });
  refresh();
  return { ok: true, message: fresh ? "Referral taken back" : "Thank you. We’ll be in touch before anything changes." };
}

// ---------- the office: looking at it as they do ----------
export async function lookAsOrg(which: string): Promise<void> {
  const me = await requireUser("office");
  const id = clean(which, 40);
  if (id !== "demo" && !(await getOrg(id))) redirect("/connect/orgs");
  if (id !== "demo") await logActivity(me.email, "Looked at an organisation’s screens", id);
  await lookAt(id);
  redirect("/connect/org");
}
export async function stopLooking(): Promise<void> {
  await requireUser("office");
  await lookAt(null);
  redirect("/connect/orgs");
}

// ---------- the office: organisations ----------
const words: Record<string, string> = { billing: "how often they pay", rates: "prices", charge_no_answer: "paying for no answer", without_sharing: "the sharing rule", wellbeing: "seeing how people feel", po: "their order number", funding: "where the money comes from", contact_name: "the contact", contact_phone: "the contact", billing_from: "the first day of billing", tell_report: "telling them when a report is ready", tell_bill: "telling them when a bill is ready" };

export async function saveOrg(f: FormData): Promise<Result> {
  const me = await requireUser("office");
  const id = str(f, "id", 40);
  const name = str(f, "name", 100);
  const kind = oneOf(orgKinds, str(f, "kind"));
  if (name.length < 2) return refuse("Please add the organisation’s name.");
  if (!kind) return refuse("Please choose what kind of organisation it is.");
  if ((await allOrgs()).some((o) => o.id !== id && o.name.toLowerCase() === name.toLowerCase())) return refuse("There’s already an organisation with that name.");
  if (!id) {
    const row: Org = { id: newId(), name, kind, active: true, settings: blankSettings(dayKey()), paid: [], log: [{ at: now(), by: me.name, what: "Added the organisation" }], rev: 1, created_at: now() };
    try {
      await orgs.insert(row);
    } catch (e) {
      ignoreMissingApp(e);
      return refuse("This isn’t set up yet. The database needs its organisations update first.");
    }
    refresh();
    return { ok: true, go: `/connect/orgs/${row.id}`, swap: true };
  }
  const rates: OrgSettings["rates"] = {};
  for (const m of visitLengths) {
    const typed = str(f, `rate${m}`, 12).replace(/[£,\s]/g, "");
    if (!typed) continue;
    if (!/^\d{1,4}(\.\d{1,2})?$/.test(typed)) return refuse("Please check the prices. They should look like 24 or 24.50.");
    rates[m] = Math.round(Number(typed) * 100);
  }
  const billing = oneOf(billings, str(f, "billing"));
  const funding = oneOf(fundings, str(f, "funding"));
  const without_sharing = oneOf(sharingRules, str(f, "without_sharing"));
  const billing_from = str(f, "billing_from", 10);
  const typedPhone = str(f, "contact_phone", 30);
  const contact_phone = typedPhone ? readPhone(typedPhone) : "";
  if (!billing || !funding || !without_sharing) return refuse("Please choose an answer for each question.");
  if (billing !== "month" && !isDate(billing_from)) return refuse("Please choose the day their first bill starts.");
  if (contact_phone === null) return refuse("The contact’s phone number doesn’t look right.");
  const problem = await changeOrg(id, me.name, (o) => {
    const settings: OrgSettings = { billing, billing_from: isDate(billing_from) ? billing_from : o.settings.billing_from, rates, charge_no_answer: str(f, "charge_no_answer") === "yes", po: str(f, "po", 60), funding, wellbeing: str(f, "wellbeing") === "yes", without_sharing, contact_name: str(f, "contact_name", 80), contact_phone, tell_report: str(f, "tell_report") === "yes", tell_bill: str(f, "tell_bill") === "yes" };
    if (o.paid.length && (settings.billing !== o.settings.billing || settings.billing_from !== o.settings.billing_from)) return "Some bills are already marked as paid, so how often they pay can’t change here. Mark them as not paid first, then change it.";
    const changed = [...new Set([...(o.name !== name ? ["the name"] : []), ...(Object.keys(settings) as (keyof OrgSettings)[]).filter((k) => JSON.stringify(settings[k]) !== JSON.stringify(o.settings[k])).map((k) => words[k])])];
    return { patch: { name, kind, settings }, what: changed.length ? `Changed ${changed.join(", ")}` : "Saved without changes" };
  });
  if (problem) return refuse(problem);
  refresh();
  return { ok: true, message: "Saved" };
}

/** Switching an organisation off signs its people out straight away. Its referrals and visits stay. */
export async function switchOrg(id: string, active: boolean): Promise<Result> {
  const me = await requireUser("office");
  const on = active === true;
  const problem = await changeOrg(clean(id, 40), me.name, () => ({ patch: { active: on }, what: on ? "Switched access back on" : "Switched access off" }));
  if (problem) return refuse(problem);
  refresh();
  return { ok: true, message: on ? "They can sign in again" : "They can’t open the app any more" };
}

export async function inviteToOrg(orgId: string, f: FormData): Promise<Result> {
  const me = await requireUser("office");
  const org = await getOrg(clean(orgId, 40));
  if (!org) return refuse("We couldn’t find that organisation.");
  const email = str(f, "email", 160).toLowerCase();
  const name = str(f, "name", 80);
  if (name.length < 2) return refuse("Please add their name.");
  if (!EMAIL_RE.test(email)) return refuse("Please check the email address.");
  if ((await getAdminUserByEmail(email))?.active) return refuse("That email belongs to an office login. Please use a different one.");
  const old = await users.first({ eq: { email } });
  if (old) return refuse(old.org_id === org.id ? "They’re already on the list." : "Someone is already using that email in the app. Please use a different one.");
  const user = await users.insert(blankUser({ email, name, role: "org", org_id: org.id }));
  await changeOrg(org.id, me.name, () => ({ patch: {}, what: `Invited ${name}` }));
  await notify([user.id], () => ({ title: `Follow ${org.name}’s AngelCheck visits`, body: `Sign in with this email address (${email}) and we’ll send you a code, so there’s no password to remember. You can refer someone, see how visits are going and download reports.`, url: "/connect", icon: "halo", email: "yes" }));
  refresh();
  return { ok: true, message: "Invite sent" };
}

export async function removeFromOrg(userId: string): Promise<Result> {
  const me = await requireUser("office");
  const u = await users.get(clean(userId, 40));
  if (u?.role !== "org" || !u.org_id) return refuse("We couldn’t find that person.");
  await users.remove({ eq: { id: u.id } });
  await changeOrg(u.org_id, me.name, () => ({ patch: {}, what: `Removed ${u.name}` }));
  refresh();
  return { ok: true, message: `${firstName(u.name)} can’t sign in any more` };
}

export async function billPaid(orgId: string, from: string, paid: boolean): Promise<Result> {
  const me = await requireUser("office");
  const org = await getOrg(clean(orgId, 40));
  if (!org) return refuse("We couldn’t find that organisation.");
  const view = { me, org, mode: "preview" as const };
  const period = periodsOf(org, await firstVisitDay(view)).find((p) => p.from === from);
  if (!period) return refuse("We couldn’t find that bill.");
  const bill = billOf(await orgVisits(view, period), period, org);
  if (paid === true && bill.open) return refuse("This bill is still open. You can mark it as paid once its last day has passed.");
  if (paid === true && bill.unpriced) return refuse("Some visits on this bill have no price. Please add the prices first.");
  const problem = await changeOrg(org.id, me.name, (o) => ({ patch: { paid: [...o.paid.filter((p) => p.from !== from), ...(paid === true ? [{ from, to: period.to, total: bill.total, by: me.name, at: now() }] : [])] }, what: `Marked ${period.label} as ${paid === true ? `paid, ${money(bill.total)}` : "not paid"}` }));
  if (problem) return refuse(problem);
  refresh();
  return { ok: true, message: paid === true ? "Marked as paid" : "Marked as not paid" };
}

// ---------- the office: referrals ----------
const tellOrg = (r: Referral, title: string, body: string) => orgPeople(r.org_id).then((list) => notify(list.map((u) => u.id), () => ({ title, body, url: `/connect/org/people/${r.id}`, icon: "people", email: "yes", button: "Open the referral" })));

/** Taking someone on puts them on the office's list of people we visit, with nobody's family account behind them. */
export async function acceptReferral(id: string): Promise<Result> {
  const me = await requireUser("office");
  const r = await referrals.get(clean(id, 40));
  if (r?.status !== "new") return refuse("This referral has already been answered.");
  const d = r.details;
  const { lat, lng } = await findPlace(d.postcode);
  const person = await people.insert(blankPerson({ owner_id: null, name: d.name, phone: d.phone || null, address_line: d.address_line, town: d.town, postcode: d.postcode, lat, lng, good_to_know: d.needs, emergency_name: d.contact_name, emergency_phone: d.contact_phone }));
  const problem = await changeReferral(r.id, me.name, (x) => (x.status !== "new" ? "This referral has already been answered." : { patch: { status: "accepted", person_id: person.id }, what: "Took them on" }));
  if (problem) {
    await people.remove({ eq: { id: person.id } });
    return refuse(problem);
  }
  await tellOrg(r, `We’ve taken on ${r.ref}`, "We’ll arrange the visits now. You can follow them in the app.");
  refresh();
  return { ok: true, message: "Now plan their visits" };
}

export async function declineReferral(id: string, raw: string): Promise<Result> {
  const me = await requireUser("office");
  const why = clean(raw, 300);
  if (why.length < 5) return refuse("Please say why. The organisation will see this.");
  let row: Referral | null = null;
  const problem = await changeReferral(clean(id, 40), me.name, (x) => {
    if (x.status !== "new") return "This referral has already been answered.";
    row = x;
    return { patch: { status: "declined", reason: why }, what: `Didn’t take them on: ${why}` };
  });
  if (problem) return refuse(problem);
  await tellOrg(row!, `We can’t take on ${row!.ref} right now`, "Open the app to read why. Please call us if you’d like to talk about it.");
  refresh();
  return { ok: true, message: "The organisation has been told" };
}

export type Plan = { from: string; days: number[]; time: string; minutes: number; every: number; times: number };
/** Puts a run of visits in the diary for someone an organisation referred. */
export async function planVisits(id: string, p: Plan): Promise<Result> {
  const me = await requireUser("office");
  const r = await referrals.get(clean(id, 40));
  const person = r?.status === "accepted" ? await people.get(r.person_id) : null;
  if (!person || person.archived || !(await referralOf(person))) return refuse("Please take them on first.");
  const days = [...new Set((Array.isArray(p.days) ? p.days : []).map(Number))].filter((d) => d >= 1 && d <= 7);
  const [minutes, every, times] = [Number(p.minutes), Number(p.every), Number(p.times)];
  if (!isDate(p.from) || p.from < dayKey()) return refuse("Please choose a first day from today onwards.");
  if (!days.length) return refuse("Please choose at least one day of the week.");
  if (!/^\d\d:\d\d$/.test(p.time) || p.time < "08:00" || p.time > "19:00") return refuse("Please choose a time between 8 in the morning and 7 in the evening.");
  if (!visitLengths.includes(minutes) || ![1, 2, 4].includes(every)) return refuse("Please choose how long and how often.");
  if (!(times >= 1 && times <= 60)) return refuse("Please choose between 1 and 60 visits.");
  if (checkVisitPostcode(person.postcode, (await getContent()).settings.coverage.areas).status !== "covered") return refuse("We’re not visiting their area at the moment.");
  const monday = (k: string) => Date.parse(addDays(k, 1 - weekday(k)));
  const starts: string[] = [];
  const last = addDays(dayKey(), 180);
  for (let k = p.from; k <= last && starts.length < times; k = addDays(k, 1)) if (days.includes(weekday(k)) && Math.round((monday(k) - monday(p.from)) / 604800_000) % every === 0) starts.push(ukTime(k, p.time).toISOString());
  const ahead = starts.filter((s) => s > now());
  if (!ahead.length) return refuse("None of those days fit. Please check the dates.");
  const already = new Set((await visits.list({ eq: { person_id: person.id }, in: { status: openStatuses } })).map((v) => v.starts_at));
  const fresh = ahead.filter((s) => !already.has(s));
  if (!fresh.length) return refuse("Those visits are already in the diary.");
  const bill = await billTo(person, minutes);
  await Promise.all(fresh.map((starts_at) => visits.insert(newVisit({ person_id: person.id, booked_by: me.id, starts_at, minutes, tasks: ["A chat and a cup of tea", "Check all is well at home"].map((label) => ({ label, done_at: null })), ...bill }))));
  await changeReferral(r!.id, me.name, () => ({ patch: {}, what: `Planned ${count(fresh.length, "visit")}, from ${longDay(fresh[0])}` }));
  refresh();
  return { ok: true, message: `${count(fresh.length, "visit")} in the diary${fresh.length < times ? ". That’s as many as fit in the next 6 months" : ""}` };
}

export async function endReferral(id: string, raw: string): Promise<Result> {
  const me = await requireUser("office");
  const why = clean(raw, 300);
  if (why.length < 3) return refuse("Please say why, in a few words.");
  const r = await referrals.get(clean(id, 40));
  if (r?.status !== "accepted") return refuse("This referral isn’t running.");
  if ((await visits.list({ eq: { person_id: r.person_id! }, in: { status: openStatuses }, limit: 1 })).length) return refuse("Please cancel their upcoming visits first.");
  const problem = await changeReferral(r.id, me.name, () => ({ patch: { status: "ended", reason: why }, what: `Ended the referral: ${why}` }));
  if (problem) return refuse(problem);
  await people.update(r.person_id!, { archived: true });
  await tellOrg(r, `Visits have ended for ${r.ref}`, "Open the app to see why. Their past visits stay on your reports.");
  refresh();
  return { ok: true, message: "The referral has ended" };
}

/** For someone who asks us to delete what we hold. Their visits go too, so the totals and bills they were on get smaller. */
export async function eraseReferral(id: string): Promise<Result> {
  const me = await requireUser("office");
  const r = await referrals.get(clean(id, 40));
  if (!r || (r.status !== "declined" && r.status !== "ended")) return refuse("Please end the referral first.");
  const person = await people.get(r.person_id);
  if (person) {
    const filmed = (await cameras.list({ eq: { person_id: person.id } })).some((c) => c.spans.length && !c.deleted_at);
    if (filmed) return refuse("There’s still a body camera recording of them. Please delete it first, on the Body cameras page.");
    const theirs = await visits.list({ eq: { person_id: person.id } });
    await deletePhotos([person.photo, ...theirs.flatMap((v) => v.update?.photos ?? [])]);
    // Supabase clears these with the person. The file on a developer's computer needs telling.
    for (const t of [visits, series, messages, family, reads, cameras, followUps] as const) await (t as typeof visits).remove({ eq: { person_id: person.id } });
    await people.remove({ eq: { id: person.id } });
  }
  await referrals.update(r.id, { person_id: null, details: { ...blankDetails, name: "Deleted" }, agreement: { by: "person", other: "", asked_by: "", asked_on: "", how: "", share: false, wellbeing: false }, reason: "", log: [{ at: now(), by: me.name, what: "Deleted their details" }], rev: r.rev + 1 });
  await logActivity(me.email, "Deleted a referred person’s details", r.ref);
  refresh();
  return { ok: true, message: "Their details are deleted" };
}
