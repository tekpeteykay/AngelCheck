"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { after } from "next/server";
import { checkAuthenticator, checkCode, demoMode, endSession, blankUser, everyone, getAppT, getUser, prepare, readJoinToken, requireUser, sendCode, startSession, withLang } from "@/lib/app/auth";
import { notify, notifyOffice, push, pushId } from "@/lib/app/notify";
import { appSettings, deletePhotos, family, messages, newId, notices, now, offers, people, pushes, reads, saveAppSettings, savePhoto, series, users, visitNotes, visits, type AppUser, type Person, type Profile, type Visit } from "@/lib/app/store";
import { langOf, tFor } from "@/lib/app/language";
import { allTips } from "@/lib/app/guide";
import { offerId, openVisitFor, takeOffers } from "@/lib/app/offers";
import { addTeamMember, switchAccess } from "@/lib/app/team";
import { addDays, clock, dayKey, friendlyTime, ukTime, weekday } from "@/lib/app/time";
import { blankPerson, bringFromWebsite, fillPaid, fillSeries, findPlace, followers, metresBetween, newVisit, personFor, planMinutes, planRhythm, planSpec, plansOf, visitFor } from "@/lib/app/visits";
import { addThanks, canThank } from "@/lib/app/thanks";
import { canAddNote, NOTE_DAYS } from "@/lib/app/visit-notes";
import { delayReason, delayReasons, extraChecks, firstName, minutesLabel, moods, openStatuses, unpaidUrl, type Unpaid, type VisitStatus } from "@/lib/app/words";
import { cameraIsOff, wishAtBooking } from "@/lib/app/camera";
import { isCleared } from "@/lib/app/vetting";
import { dueToEnd, followUp, settle } from "@/lib/app/followups";
import { billTo, referralOf } from "@/lib/app/orgs";
import { createCheckoutSession, isBookable, simulationAllowed } from "@/lib/checkout";
import { getContent } from "@/lib/cms";
import { checkVisitPostcode, fullPostcode } from "@/lib/coverage";
import { countFoundingCustomers, createPaymentLink, getAdminUserByEmail, getPaymentLink, getPlan, insertEnquiry, updateEnquiryStatus, updatePaymentLink, type PaymentLink } from "@/lib/db";
import { sendSubmissionEmails } from "@/lib/email";
import { FOUNDING_CUSTOMER_LIMIT } from "@/lib/pricing";
import { rateLimited } from "@/lib/spam";
import { stripe } from "@/lib/stripe";
import { isLang, LANG_COOKIE } from "@/lib/i18n/config";
import { inEnglish, say, type T, type Vars } from "@/lib/i18n/translate";
import { clean, cleanMultiline, EMAIL_RE, normalisePhone, readPhone, samePhone } from "@/lib/validation";

// Everything the app's buttons do. Each action checks who is asking and what they may touch,
// because an action can be called directly, without the screen it belongs to.
// The answers are in English. The screen that asked shows them in its own language, with `vars` filled in.

/** `unpaid` comes with the payment page, so the booking screen can pick up the same booking if they come back without paying.
 *  `swap` puts the next screen in place of this one, so going back doesn't return to a form that is finished with. */
export type Result = { ok: true; go?: string; swap?: boolean; message?: string; vars?: Vars; unpaid?: Unpaid } | { ok: false; error: string; vars?: Vars };
const no = (error: string, vars?: Vars): Result => ({ ok: false, error, vars });
/** For things only the office does. Its screens are always in English, so these words aren't translated. */
const refuse = no;
const refresh = () => revalidatePath("/connect", "layout");
const visitUrl = (v: Pick<Visit, "id">) => `/connect/visits/${v.id}`;
const str = (f: FormData, k: string, max = 200) => clean(f.get(k), max);
const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
const isTime = (s: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);

async function visitorIp() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "local";
}

// ---------- signing in ----------
export async function askForCode(raw: string): Promise<{ ok: true; code?: string } | { ok: false; error: string }> {
  const email = clean(raw, 160).toLowerCase();
  if (!EMAIL_RE.test(email)) return { ok: false, error: say("Please check your email address.") };
  const busy = { ok: false as const, error: say("Too many tries. Please wait a few minutes and try again.") };
  if (await rateLimited(await visitorIp(), 12, 15 * 60_000, "app-code-ip")) return busy;
  if (await rateLimited(email, 4, 15 * 60_000, "app-code")) return busy;
  if (!(await prepare())) return { ok: false, error: say("The app isn’t quite ready yet. Please try again soon.") };
  const r = await sendCode(email);
  return r.sent ? { ok: true, code: r.code } : { ok: false, error: say("We couldn’t send your code just now. Please try again in a moment.") };
}

export async function signIn(email: string, code: string): Promise<{ ok: true; go: string } | { ok: false; error: string } | { ok: false; needsApp: string }> {
  const who = clean(email, 160).toLowerCase();
  if (await rateLimited(await visitorIp(), 30, 15 * 60_000, "app-try-ip")) return { ok: false, error: say("Too many tries. Please wait a few minutes and try again.") };
  const r = await checkCode(who, clean(code, 10).replace(/\D/g, ""));
  return r.ok ? { ok: true, go: await afterSignIn(who) } : r;
}

export async function signInWithAuthenticator(email: string, ticket: string, code: string) {
  const who = clean(email, 160).toLowerCase();
  if (await rateLimited(who, 8, 15 * 60_000, "app-totp")) return { ok: false as const, error: say("Too many tries. Please wait a few minutes and try again.") };
  const r = await checkAuthenticator(who, clean(ticket, 200), clean(code, 10));
  if (r.ok) return { ok: true as const, go: await afterSignIn(who) };
  return { ok: false as const, error: "error" in r ? r.error : say("Please start again with your email.") };
}

async function afterSignIn(email: string) {
  let user = await users.first({ eq: { email } });
  if (user) await bringFromWebsite(user);
  user = await users.first({ eq: { email } });
  return user?.name ? "/connect" : "/connect/hello";
}

/** The end of the join screens: saves what they told us and signs them in. The link then stops working. */
export async function joinTeam(token: string, a: { name: string; phone: string; days: number[]; about: string }): Promise<Result> {
  if (await rateLimited(await visitorIp(), 20, 15 * 60_000, "app-join")) return no("Too many tries. Please wait a few minutes and try again.");
  const user = await readJoinToken(clean(token, 200));
  if (!user) return no("This invite has run out or was already used. Please ask the office for a new one.");
  const name = clean(a.name, 80);
  if (name.length < 2) return no("Please tell us your name.");
  const typed = clean(a.phone, 30);
  const phone = normalisePhone(typed.replace(/^0(?!0)/, "+44"));
  if (!phone) return no("That phone number doesn’t look right. Start with + and your country code, or 0 for a UK number.");
  const profile: Profile =
    user.role === "staff"
      ? { ...user.profile, about: cleanMultiline(a.about, 500), days: (Array.isArray(a.days) ? a.days : []).map(Number).filter((d, i, all) => d >= 1 && d <= 7 && all.indexOf(d) === i).sort() }
      : user.profile;
  await users.update(user.id, { name, phone, profile, prefs: await withLang({ ...user.prefs, invite: undefined }) });
  await startSession(user);
  await notifyOffice({ title: `${name} has joined the team`, body: user.role === "staff" ? "Next, they send their details so you can do your checks." : "They can help look after visits now.", url: user.role === "staff" ? `/connect/visitors/${user.id}` : "/connect", icon: "halo" });
  return { ok: true, go: "/connect?install=1" };
}

export async function demoSignIn(email: string) {
  if (!demoMode()) return;
  await prepare();
  const user = await users.first({ eq: { email } });
  if (user) await startSession(user);
  redirect("/connect");
}

export async function signOut(endpoint?: string) {
  const me = await getUser();
  // This phone stops getting pop-ups meant for the person who just left.
  if (me && endpoint) await pushes.remove({ eq: { id: pushId(clean(endpoint, 1000)), user_id: me.id } });
  await endSession();
  redirect("/connect/sign-in");
}

export async function signOutEverywhere() {
  const me = await requireUser(...everyone);
  await users.update(me.id, { session_version: me.session_version + 1 });
  await pushes.remove({ eq: { user_id: me.id } });
  await endSession();
  redirect("/connect/sign-in");
}

// ---------- you ----------
/** Chosen on the sign-in screen or under You. Kept on this phone, and with their account once they've signed in. */
export async function setLanguage(code: string): Promise<void> {
  if (!isLang(code)) return;
  (await cookies()).set(LANG_COOKIE, code, { path: "/", maxAge: 31536000, sameSite: "lax" });
  const me = await getUser();
  if (me) await users.update(me.id, { prefs: { ...me.prefs, lang: code, shown: code } });
  refresh();
}

export async function saveMe(f: FormData): Promise<Result> {
  const me = await getUser();
  if (!me) redirect("/connect/sign-in");
  const name = str(f, "name", 80);
  if (name.length < 2) return no("Please tell us your name.");
  const rawPhone = str(f, "phone", 30);
  const phone = rawPhone ? normalisePhone(/^0/.test(rawPhone) ? `+44${rawPhone.slice(1)}` : rawPhone) : null;
  if (rawPhone && !phone) return no("That phone number doesn’t look right. Start with + and your country code, or 0 for a UK number.");
  await users.update(me.id, { name, phone });
  refresh();
  return { ok: true, go: f.get("first") ? "/connect" : undefined, message: say("Saved") };
}

export async function savePrefs(prefs: { push?: boolean; email?: boolean }): Promise<Result> {
  const me = await requireUser(...everyone);
  await users.update(me.id, { prefs: { ...me.prefs, ...(typeof prefs.push === "boolean" ? { push: prefs.push } : {}), ...(typeof prefs.email === "boolean" ? { email: prefs.email } : {}) } });
  refresh();
  return { ok: true };
}

/** Tips of the first-time guide they have now seen. Nothing on the screen changes, so nothing is refreshed. */
export async function guideSeen(ids: string[]): Promise<void> {
  const me = await getUser();
  if (!me || !Array.isArray(ids)) return;
  const guide = [...allTips].filter((id) => ids.includes(id) || me.prefs.guide?.includes(id));
  if (guide.length !== (me.prefs.guide?.length ?? 0)) await users.update(me.id, { prefs: { ...me.prefs, guide } });
}
export async function forgetGuide(): Promise<void> {
  const me = await getUser();
  if (me) await users.update(me.id, { prefs: { ...me.prefs, guide: [] } });
}

export async function askToDelete(): Promise<Result> {
  const me = await requireUser(...everyone);
  await notifyOffice({ title: "Someone asked to delete their account", body: `${me.name} would like their account and details deleted. An owner can do this in the website admin, under Privacy.`, url: "/connect", icon: "lockHeart", email: "yes" });
  return { ok: true, message: say("Thank you. Our team will delete your details and email you when it’s done.") };
}

const JPEG = (b: Buffer) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
async function readPhotoField(f: FormData, k = "photo"): Promise<Buffer | null> {
  const file = f.get(k);
  if (!(file instanceof File) || !file.size || file.size > 3_500_000) return null;
  const bytes = Buffer.from(await file.arrayBuffer());
  return JPEG(bytes) ? bytes : null;
}

/** A profile picture for yourself, a visitor (office), or someone you look after. */
export async function setPhoto(kind: "u" | "p", id: string, f: FormData): Promise<Result> {
  const me = await requireUser();
  const bytes = await readPhotoField(f);
  if (!bytes) return no("We couldn’t use that photo. Please try another one.");
  if (kind === "u") {
    if (id !== me.id && me.role !== "office") return no("You can’t change this photo.");
    const u = await users.get(id);
    if (!u) return no("We couldn’t find that person.");
    await users.update(id, { photo: await savePhoto("u", id, bytes) });
    await deletePhotos([u.photo]);
  } else {
    const a = await personFor(me, id);
    if (!a || (!a.mine && me.role !== "office")) return no("You can’t change this photo.");
    await people.update(id, { photo: await savePhoto("p", id, bytes) });
    await deletePhotos([a.person.photo]);
  }
  refresh();
  return { ok: true, message: say("Photo saved") };
}

// ---------- people receiving visits ----------
type PersonCheck = { ok: true; owner: string | null; old: Person | null; row: Partial<Person> & { name: string; postcode: string }; area: string } | { ok: false; error: string; vars?: Vars; outside?: string };

async function readPerson(me: AppUser, f: FormData): Promise<PersonCheck> {
  const bad = (error: string, vars?: Vars, outside?: string) => ({ ok: false as const, error, vars, outside });
  const id = str(f, "id", 40);
  const old = id ? await personFor(me, id) : null;
  if (id && (!old || (!old.mine && me.role !== "office"))) return bad(say("You can’t change these details."));
  let owner: string | null = old ? old.person.owner_id : me.id;
  if (!id && me.role === "office") {
    const client = await users.get(str(f, "owner", 40));
    if (client?.role !== "client") return bad(say("Please choose the client first."));
    owner = client.id;
  }
  const relationship = str(f, "relationship", 40);
  const name = str(f, "name", 80) || (relationship === "Me" ? me.name : "");
  const address_line = str(f, "address_line", 160);
  const town = str(f, "town", 80);
  if (name.length < 2) return bad(say("Please add their name."));
  const postcode = fullPostcode(str(f, "postcode", 12));
  if (!postcode) return bad(say("Please type the whole postcode, like DY1 4AB."));
  const cover = checkVisitPostcode(postcode, (await getContent()).settings.coverage.areas);
  // Someone already saved can still have their phone number or notes changed if we later stop visiting their area. Booking checks it again.
  const same = !!old && fullPostcode(old.person.postcode) === postcode;
  if (cover.status === "not-covered" && !same) return bad(say("We don’t visit {area} yet."), { area: cover.district }, cover.district);
  if (address_line.length < 3 || town.length < 2) return bad(say("Please add the address we should visit."));
  // A number saved before we checked them mustn't stop someone changing the address or notes. They're shown a warning instead.
  const phoneOf = (k: "phone" | "emergency_phone") => {
    const typed = str(f, k, 30);
    const was = old?.person[k] ?? "";
    return readPhone(typed) ?? (typed && was && samePhone(typed, was) ? was : typed ? null : "");
  };
  const phone = phoneOf("phone");
  const emergency_phone = phoneOf("emergency_phone");
  if (phone === null) return bad(relationship === "Me" ? say("Your phone number doesn’t look right. Please check it, or leave it empty.") : say("Their phone number doesn’t look right. Please check it, or leave it empty."));
  if (emergency_phone === null) return bad(say("The emergency contact’s number doesn’t look right. Please check it, or leave it empty."));
  if (!id && f.get("agreed") !== "on") return bad(say("Please confirm they’re happy to have visits."));
  return {
    ok: true,
    owner,
    old: old?.person ?? null,
    area: cover.status === "covered" ? cover.area : "",
    row: {
      name,
      relationship,
      address_line,
      town,
      postcode,
      phone: phone || null,
      likes: cleanMultiline(f.get("likes"), 600),
      good_to_know: cleanMultiline(f.get("good_to_know"), 600),
      entry_notes: cleanMultiline(f.get("entry_notes"), 400),
      emergency_name: str(f, "emergency_name", 80),
      emergency_phone,
    },
  };
}

export type PersonSummary = Pick<Person, "name" | "relationship" | "address_line" | "town" | "postcode" | "phone" | "likes" | "good_to_know" | "entry_notes" | "emergency_name" | "emergency_phone"> & { area: string; unknown: boolean };

/** Checks the form and hands it back to be read through, before anything is saved. */
export async function checkPerson(f: FormData): Promise<{ ok: true; summary: PersonSummary } | { ok: false; error: string; vars?: Vars; outside?: string }> {
  const r = await readPerson(await requireUser("client", "office"), f);
  if (!r.ok) return r;
  // Brand new homes can be missing from the postcode list, so this is a warning on the summary and never a stop.
  return { ok: true, summary: { ...(r.row as PersonSummary), area: r.area, unknown: (await findPlace(r.row.postcode)).unknown } };
}

/** The postcode on its own, as soon as it's typed, so nobody fills in a whole form for a place we don't visit. */
export async function checkArea(raw: string): Promise<{ ok: true; postcode: string; area: string; unknown: boolean } | { ok: false; error: string; vars?: Vars; outside?: string }> {
  await requireUser("client", "office");
  const postcode = fullPostcode(clean(raw, 12));
  const cover = checkVisitPostcode(postcode ?? "", (await getContent()).settings.coverage.areas);
  if (!postcode || cover.status === "invalid") return { ok: false, error: say("Please type the whole postcode, like DY1 4AB.") };
  if (cover.status === "not-covered") return { ok: false, error: say("We don’t visit {area} yet."), vars: { area: cover.district }, outside: cover.district };
  return { ok: true, postcode, area: cover.area, unknown: (await findPlace(postcode)).unknown };
}

export async function savePerson(f: FormData): Promise<Result> {
  const me = await requireUser("client", "office");
  const r = await readPerson(me, f);
  if (!r.ok) return no(r.error, r.vars);
  const { old, owner, row } = r;
  if (!old || old.postcode !== row.postcode) {
    const { lat, lng } = await findPlace(row.postcode);
    Object.assign(row, { lat, lng });
  }
  if (old) {
    await people.update(old.id, row);
    refresh();
    return { ok: true, go: str(f, "next", 20) === "book" ? `/connect/book?who=${old.id}` : `/connect/family/${old.id}`, swap: true, message: say("Saved") };
  }
  const made = await people.insert(blankPerson({ ...row, owner_id: owner }));
  const photo = await readPhotoField(f);
  if (photo) await people.update(made.id, { photo: await savePhoto("p", made.id, photo) });
  refresh();
  return { ok: true, go: str(f, "next", 20) === "book" ? `/connect/book?who=${made.id}` : `/connect/family/${made.id}`, swap: true };
}

/** A family outside our areas leaves their details. It reaches the office like the website's "register interest" form. */
export async function tellMeWhenYouVisit(rawPostcode: string): Promise<Result> {
  const me = await requireUser("client");
  const postcode = fullPostcode(clean(rawPostcode, 12));
  if (!postcode) return no("Please type the whole postcode, like DY1 4AB.");
  const cover = checkVisitPostcode(postcode, (await getContent()).settings.coverage.areas);
  if (cover.status === "covered") return no("Good news, we already visit there. Please try saving again.");
  if (await rateLimited(me.id, 5, 24 * 60 * 60_000, "app-area")) return no("We’ve got your details already. We’ll be in touch.");
  const record = {
    type: "coverage-interest" as const,
    full_name: me.name,
    email: me.email,
    phone: me.phone,
    country: null,
    service_area: postcode.split(" ")[0],
    service: null,
    relationship: null,
    plan_id: null,
    message: say("Asked in the AngelCheck Connect app."),
    marketing_opt_in: false,
    payload: { from: "app" },
  };
  const { ref } = await insertEnquiry(record);
  const t = await getAppT();
  after(() => sendSubmissionEmails({ ...record, ref }, { t }));
  return { ok: true, message: say("Thank you. We’ll tell you when we reach you.") };
}

/** Someone's repeating bookings that still matter: paid for, or waiting to be. */
async function regularsOf(personId: string) {
  const all = await Promise.all((await series.list({ eq: { person_id: personId } })).map(async (s) => ({ s, link: await getPaymentLink(s.pay_token) })));
  return { all, unpaid: all.filter((r) => r.link?.status === "pending"), paid: all.filter((r) => r.link?.status === "paid" || r.link?.status === "past_due") };
}

/** What stands in the way of removing someone. Visits have to be cancelled first; `plan` and `unpaid` are only pointed out. */
export type Leaving = { visits: { id: string; at: string }[]; plan: "" | "yours" | "theirs"; unpaid: boolean };

/** Asked before "Remove", so nobody loses sight of a booked visit or a plan they are still paying for. */
export async function beforeRemoving(id: string): Promise<{ ok: true; leaving: Leaving } | { ok: false; error: string }> {
  const me = await requireUser("client", "office");
  const a = await personFor(me, id);
  if (!a || (!a.mine && me.role !== "office")) return { ok: false, error: say("Only the person who added them can remove them.") };
  const [open, { paid, unpaid }] = await Promise.all([visits.list({ eq: { person_id: id }, in: { status: openStatuses }, order: ["starts_at", "asc"] }), regularsOf(id)]);
  const plan = !paid.length ? "" : paid.some((r) => r.link!.customer_email.toLowerCase() === me.email) ? "yours" : "theirs";
  return { ok: true, leaving: { visits: open.map((v) => ({ id: v.id, at: v.starts_at })), plan, unpaid: unpaid.length > 0 } };
}

/** `stay` keeps them on the screen they're on, such as the list in the booking screen. */
export async function archivePerson(id: string, stay = false): Promise<Result> {
  const me = await requireUser("client", "office");
  const a = await personFor(me, id);
  if (!a || (!a.mine && me.role !== "office")) return no("Only the person who added them can remove them.");
  if (await referralOf(a.person)) return refuse("An organisation referred them. Please end the referral instead, on the organisation’s page.");
  const booked = async () => (await visits.list({ eq: { person_id: id }, in: { status: openStatuses }, limit: 1 })).length > 0;
  if (await booked()) return no("Please cancel their upcoming visits first.");
  const { all, unpaid, paid } = await regularsOf(id);
  // A plan nobody has paid for yet is called off with them, or it could still be paid for with no one to visit.
  for (const { s, link } of unpaid) {
    const buyer = (s.booked_by && (await users.get(s.booked_by))) || me;
    const stopped = await takeBack({ ...buyer, email: link!.customer_email.toLowerCase() }, link!.token);
    if (stopped) return stopped.ok ? no("The regular visits have just been paid for. Please pause them first.") : stopped;
  }
  const running = paid.some((r) => !r.s.paused);
  for (const { s } of all) await series.update(s.id, { paused: true, filled_to: null });
  // The nightly top-up may have added visits a moment ago, before the pause.
  if (await booked()) return no("Please cancel their upcoming visits first.");
  await people.update(id, { archived: true });
  if (running) await notifyOffice({ title: "Regular visits stopped", body: `${a.person.name} was removed from the app. The plan is still being paid for.`, url: "/connect", icon: "calendarHeart", email: "yes" });
  refresh();
  const done = { message: say("{name} has been removed"), vars: { name: firstName(a.person.name) } };
  return stay ? { ok: true, ...done } : { ok: true, go: "/connect", swap: true, ...done };
}

export async function invite(personId: string, f: FormData): Promise<Result> {
  const me = await requireUser("client");
  const a = await personFor(me, personId);
  if (!a?.mine) return no("Only the person who added them can invite others.");
  const email = str(f, "email", 160).toLowerCase();
  const name = str(f, "name", 60);
  if (!EMAIL_RE.test(email)) return no("Please check their email address.");
  if (email === me.email) return no("That’s your own email.");
  if (await rateLimited(me.id, 10, 86400_000, "app-invite")) return no("That’s a lot of invites today. Please try again tomorrow.");
  const old = await family.first({ eq: { person_id: personId, email } });
  if (old) return no("They’ve already been invited.");
  await family.insert({ id: newId(), person_id: personId, email, name, can_book: f.get("can_book") === "on", created_at: now() });
  const known = await users.first({ eq: { email } });
  const who = firstName(a.person.name);
  const title = (t: T) => t("{name} invited you to follow {person}’s visits", { name: firstName(me.name), person: who });
  const body = (t: T) => t("Tap the button and sign in with this email address. You’ll see upcoming visits and how they went. There’s no need to install anything: it opens like any web page.");
  if (known) await notify([known.id], (t) => ({ title: title(t), body: body(t), url: "/connect", icon: "heartCheck", email: "yes" }));
  else {
    // Nothing is known about someone new, so they hear in the language of whoever invited them.
    const t = await getAppT();
    after(async () => (await import("@/lib/email")).sendAppEmail({ to: email, name, title: title(t), text: body(t), url: `${(await import("@/lib/stripe")).siteUrl()}/connect/sign-in?invited=1`, button: t("See {name}’s visits", { name: who }), t }));
  }
  refresh();
  return { ok: true, message: say("Invite sent") };
}

export async function uninvite(id: string): Promise<Result> {
  const me = await requireUser("client");
  const row = await family.get(id);
  if (!row || !(await personFor(me, row.person_id))?.mine) return no("You can’t change this.");
  await family.remove({ eq: { id } });
  refresh();
  return { ok: true, message: say("Removed") };
}

// ---------- booking ----------
export type Booking = { personId: string; planId?: string; planToken?: string; date: string; time: string; days: number[]; tasks: string[]; ask: string; staffId?: string; agreed: boolean; minutes?: number; camera?: boolean; replaces?: string };

export async function book(b: Booking): Promise<Result> {
  const me = await requireUser("client", "office");
  const a = await personFor(me, clean(b.personId, 40));
  if (!a?.canBook) return no("You can’t book for this person.");
  const person = a.person;
  const cover = checkVisitPostcode(person.postcode, (await getContent()).settings.coverage.areas);
  if (cover.status === "invalid") return no("We need {name}’s whole postcode first. Please add it on their profile.", { name: firstName(person.name) });
  if (cover.status === "not-covered") return no("We’re not visiting {area} at the moment. Please message our team.", { area: cover.district });
  if (!isDate(b.date) || !isTime(b.time)) return no("Please choose a day and a time.");
  const today = dayKey();
  if (b.date < (me.role === "office" ? today : addDays(today, 1))) return no("Please choose a day from tomorrow onwards.");
  if (b.date > addDays(today, 180)) return no("Please choose a day within the next 6 months.");
  if (b.time < "08:00" || b.time > "19:00") return no("Please choose a time between 8 in the morning and 7 in the evening.");
  const tasks = (Array.isArray(b.tasks) ? b.tasks : []).map((t) => clean(t, 80)).filter(Boolean).slice(0, 10);
  const ask = cleanMultiline(b.ask, 600);
  const wanted = b.staffId ? await users.get(b.staffId) : null;
  const want_staff_id = wanted?.role === "staff" && wanted.active ? wanted.id : null;
  const starts_at = ukTime(b.date, b.time).toISOString();
  const base = { person_id: person.id, booked_by: me.id, starts_at, tasks: tasks.map((label) => ({ label, done_at: null })), ask, want_staff_id };
  const who = firstName(person.name);

  // 1. The office books on someone's behalf. Payment is arranged by the team.
  if (me.role === "office") {
    const minutes = [30, 60, 90, 120].includes(Number(b.minutes)) ? Number(b.minutes) : 60;
    const v = await visits.insert(newVisit({ ...base, minutes, ...(await billTo(person, minutes)) }));
    await wishAtBooking(b.camera, v, me);
    await notify(await followers(person), (t) => ({ title: t("A visit is booked for {name}", { name: who }), body: t("{when}. We’ll tell you who is coming.", { when: friendlyTime(starts_at, t) }), url: visitUrl(v), icon: "calendarHeart", email: "quiet" }));
    refresh();
    return { ok: true, go: visitUrl(v) };
  }
  if (await rateLimited(me.id, 20, 60 * 60_000, "app-book")) return no("That’s a lot of bookings at once. Please try again a little later.");

  // 2. A visit that's already part of their paid plan.
  if (b.planToken) {
    const plan = (await plansOf(me, Date.parse(starts_at))).find((p) => p.token === b.planToken);
    if (!plan || plan.status !== "paid") return no("We couldn’t use your plan. Please check your payment under You.");
    if (plan.left < 1) return no("You’ve used all {n} visits in your plan for that 4-week period. You can book a one-off visit instead.", { n: plan.total });
    const stop = b.replaces ? await takeBack(me, b.replaces) : null;
    if (stop) return stop;
    const v = await visits.insert(newVisit({ ...base, minutes: plan.minutes, pay_token: plan.token }));
    const filmed = await wishAtBooking(b.camera, v, me);
    await notifyOffice({ title: "New visit to arrange", body: `${person.name}, ${friendlyTime(starts_at)}. Part of a plan.${filmed ? " Body camera wanted." : ""}`, url: visitUrl(v), icon: "calendarHeart", email: "daily", visitAt: starts_at });
    refresh();
    return { ok: true, go: `${visitUrl(v)}?new=1` };
  }

  // 3. Something new to pay for: a one-off visit or a plan.
  const plan = await getPlan(clean(b.planId, 60));
  if (!plan || plan.deletedAt || !isBookable(plan)) return no("Please choose a visit.");
  if (b.agreed !== true) return no("Please tick the box to agree before you book.");
  const spec = planSpec(plan);
  const isPlan = plan.kind !== "one-off";
  if (isPlan && !spec) return no("Please message our team to set up this plan.");
  const rhythm = spec ? planRhythm(spec) : null;
  const days = [...new Set((Array.isArray(b.days) ? b.days : []).map(Number))].filter((d) => d >= 1 && d <= (spec?.weekdays ? 5 : 7)).sort();
  if (rhythm && days.length !== rhythm.days) return rhythm.days === 1 ? no("Please choose one day of the week.") : no("Please choose {n} days of the week.", { n: rhythm.days });

  const stop = b.replaces ? await takeBack(me, b.replaces) : null;
  if (stop) return stop;

  const founding = !!plan.introPence && (await countFoundingCustomers()) < FOUNDING_CUSTOMER_LIMIT;
  const record = {
    type: "booking" as const,
    full_name: me.name,
    email: me.email,
    phone: me.phone,
    country: null,
    service_area: person.postcode,
    service: plan.kind === "one-off" ? "one-off-visit" : plan.kind === "international" ? "international-plan" : "regular-visits",
    relationship: person.relationship || null,
    plan_id: plan.id,
    message: ask || null,
    marketing_opt_in: false,
    payload: { booked_in: "AngelCheck Connect", person_name: person.name, address_line: person.address_line, town: person.town, postcode: person.postcode, start_date: b.date, time: b.time, ...(days.length && isPlan ? { days: days.join(",") } : {}), founding },
  };
  const enquiry = await insertEnquiry(record);
  // The team always gets the booking by email. The family gets a pop-up instead of one, if their phone takes it.
  const t = await getAppT();
  after(async () => {
    const popped = me.prefs.push === false ? 0 : await push(me.id, { title: t("Your booking is in"), body: t("{name}, from {when}. We’ll tell you who is coming.", { name: who, when: friendlyTime(starts_at, t) }), url: "/connect/visits" }).catch(() => 0);
    await sendSubmissionEmails({ ...record, ref: enquiry.ref }, { confirm: !popped, t });
  });
  const link = await createPaymentLink({ enquiry_id: enquiry.id, plan_id: plan.id, customer_email: me.email, customer_name: me.name, founding_offer: founding });

  let back = "/connect/visits";
  let filmed = false;
  if (isPlan) {
    let first = b.date;
    while (!days.includes(weekday(first))) first = addDays(first, 1);
    const s = await series.insert({ id: newId(), person_id: person.id, booked_by: me.id, plan_id: plan.id, pay_token: link.token, days, time: b.time, every_weeks: rhythm!.everyWeeks, starts_on: first, minutes: spec!.minutes, want_staff_id, tasks, ask, paused: false, filled_to: null, created_at: now() });
    filmed = await wishAtBooking(b.camera, s, me, true);
    back = `/connect/family/${person.id}`;
  } else {
    const v = await visits.insert(newVisit({ ...base, minutes: planMinutes(plan), plan_id: plan.id, pay_token: link.token }));
    filmed = await wishAtBooking(b.camera, v, me);
    back = visitUrl(v);
  }
  await notifyOffice({ title: b.replaces ? "Booking changed before paying" : isPlan ? "New plan booked" : "New visit booked", body: `${person.name}: ${plan.name}, from ${friendlyTime(starts_at)}.${filmed ? " Body camera wanted." : ""}`, url: back, icon: "calendarHeart" });
  refresh();
  if (stripe()) {
    try {
      return { ok: true, go: await createCheckoutSession(link, plan, t.lang, payUrls(back, unpaidUrl({ token: link.token, back }))), unpaid: { token: link.token, back } };
    } catch (e) {
      console.error("[connect] checkout", e); // the booking is saved, with a Pay now button
    }
  }
  return { ok: true, go: `${back}?new=1` };
}

const paidUrl = (session: string, back: string) => `/connect/paid?session_id=${session}&back=${encodeURIComponent(back)}`;
const payUrls = (back: string, cancel = back) => ({ success: paidUrl("{CHECKOUT_SESSION_ID}", back), cancel });
const notCancelled = () => no("We couldn’t cancel this just now. Please try again in a moment.");
const notNow = () => no("We couldn’t open the payment page. Please try again in a moment.");

/** Only for something this person booked, or that was booked for someone they can book for. */
async function payable(me: AppUser, token: string) {
  const link = await getPaymentLink(clean(token, 80));
  return link && link.customer_email.toLowerCase() === me.email ? link : null;
}

/** Closes a booking's open payment page, so nobody can pay for something that no longer exists. "paid" means they got there first. */
async function closePayPage(link: PaymentLink): Promise<"closed" | "paid" | "stuck"> {
  const s = stripe();
  const page = link.stripe_session_id;
  if (!s || !page) return "closed";
  try {
    const session = await s.checkout.sessions.retrieve(page);
    if (session.status === "complete") return "paid";
    if (session.status === "open") {
      await updatePaymentLink(link.token, { stripe_session_id: null }); // tells the webhook that this wasn't the customer giving up
      try {
        await s.checkout.sessions.expire(page);
      } catch (e) {
        await updatePaymentLink(link.token, { stripe_session_id: page });
        throw e;
      }
    }
    return "closed";
  } catch (e) {
    console.error("[connect] old payment page", e);
    return "stuck";
  }
}

/** An unpaid booking that is over: it stops being something for the office to chase, and frees any founding place. */
async function dropUnpaid(link: PaymentLink) {
  await updatePaymentLink(link.token, { status: "cancelled", founding_reserved_until: null });
  if (link.enquiry_id) await updateEnquiryStatus(link.enquiry_id, "closed");
}

/** An unpaid booking is changed or cancelled, so it makes way. Null when it's gone; otherwise the answer to give instead. */
async function takeBack(me: AppUser, token: string, reason = say("Changed before paying"), tell = false): Promise<Result | null> {
  const link = await payable(me, token);
  if (!link || link.status === "cancelled") return null;
  if (link.status !== "pending") return { ok: true, go: "/connect/visits", message: say("This has already been paid. Thank you.") };
  const booked = await visits.list({ eq: { pay_token: token } });
  if (booked.some((v) => !["requested", "confirmed", "cancelled"].includes(v.status))) return no("This visit has already started, so it can’t be cancelled here. Please message us.");
  const page = await closePayPage(link);
  if (page === "paid") return { ok: true, go: paidUrl(link.stripe_session_id!, "/connect/visits") };
  if (page === "stuck") return tell ? notCancelled() : notNow();
  await dropUnpaid(link);
  for (const v of booked) await stopVisit(v, me, reason, tell);
  return null;
}

/** They change their mind about a visit or plan they booked but haven't paid for. */
export async function cancelBooking(token: string): Promise<Result> {
  const me = await requireUser("client");
  const link = await payable(me, token);
  if (!link) return no("You can’t cancel this visit.");
  if (link.status !== "cancelled") {
    const s = await series.first({ eq: { pay_token: link.token } });
    // The office starts a plan's visits early only when payment was arranged another way, so it isn't simply unpaid.
    if (link.status === "pending" && s?.filled_to) return no("Our team has already set up these visits. Please message us to cancel them.");
    const stop = await takeBack(me, link.token, say("Cancelled before paying"), true);
    if (stop) return stop;
    // A plan has no visits in the diary until it's paid, so there was no visit to tell the office about.
    const person = s && (await people.get(s.person_id));
    if (person) await notifyOffice({ title: "Plan cancelled before paying", body: person.name, url: `/connect/family/${person.id}`, icon: "close", email: "yes" });
  }
  refresh();
  return { ok: true, message: say("Booking cancelled") };
}

/** `booking` when the booking screen asks: leaving the payment page then leads back there, instead of to `back`. */
export async function payNow(token: string, back: string, booking = false): Promise<Result> {
  const me = await requireUser("client");
  const link = await payable(me, token);
  const plan = link && (await getPlan(link.plan_id));
  if (!link || !plan) return no("Only the person who booked can pay for this.");
  const to = /^\/connect\/[\w/-]*$/.test(back) ? back : "/connect";
  if (link.status !== "pending") return booking ? { ok: true, go: to } : no("This has already been paid. Thank you.");
  const s = stripe();
  if (s) {
    if (await rateLimited(me.id, 15, 10 * 60_000, "checkout")) return no("Please wait a few minutes and try again.");
    try {
      // Someone can pay, then go back before the app has heard about it. They must not be able to pay twice.
      const old = link.stripe_session_id ? await s.checkout.sessions.retrieve(link.stripe_session_id) : null;
      if (old?.status === "complete") return { ok: true, go: paidUrl(old.id, to) };
      const unpaid = { token: link.token, back: to };
      const go = await createCheckoutSession(link, plan, (await getAppT()).lang, payUrls(to, booking ? unpaidUrl(unpaid) : to));
      if (old?.status === "open") await s.checkout.sessions.expire(old.id).catch((e) => console.error("[connect] old payment page", e));
      return { ok: true, go, ...(booking ? { unpaid } : {}) };
    } catch (e) {
      console.error("[connect] checkout", e);
      return notNow();
    }
  }
  if (simulationAllowed()) {
    await updatePaymentLink(link.token, { status: "paid", paid_at: now(), stripe_session_id: "simulated" });
    await fillPaid(link.token);
    refresh();
    return { ok: true, message: say("Test payment done") };
  }
  return no("Paying in the app isn’t switched on yet. Our team will be in touch about payment.");
}

export async function openBilling(token: string): Promise<Result> {
  const me = await requireUser("client");
  const link = await payable(me, token);
  const s = stripe();
  if (!link?.stripe_customer_id || !s) return no("There’s nothing to manage here yet. Message our team if you need help.");
  try {
    const { siteUrl } = await import("@/lib/stripe");
    return { ok: true, go: (await s.billingPortal.sessions.create({ customer: link.stripe_customer_id, return_url: `${siteUrl()}/connect/you` })).url };
  } catch (e) {
    console.error("[connect] billing", e);
    return no("We couldn’t open your payment page. Please try again in a moment.");
  }
}

export async function pauseSeries(id: string, paused: boolean): Promise<Result> {
  const me = await requireUser("client", "office");
  const s = await series.get(id);
  if (!s || !(await personFor(me, s.person_id))?.canBook) return no("You can’t change these visits.");
  await series.update(id, { paused, ...(paused ? { filled_to: null } : {}) });
  if (paused) {
    const from = ukTime(addDays(dayKey(), 1), "00:00").toISOString();
    for (const v of await visits.list({ eq: { series_id: id }, gte: { starts_at: from }, in: { status: ["requested", "confirmed"] } })) await stopVisit(v, me, say("Regular visits paused"), false);
  } else {
    await fillSeries({ ...s, paused: false, filled_to: null });
  }
  const person = (await people.get(s.person_id))!;
  await notifyOffice({ title: paused ? "Regular visits paused" : "Regular visits started again", body: person.name, url: `/connect/family/${person.id}`, icon: "calendarHeart", email: "yes" });
  refresh();
  return { ok: true, message: paused ? say("Visits paused") : say("Visits are back on") };
}

/** Office: put a plan's visits in the diary before it has been paid online (for example, paid by bank transfer). */
export async function startSeries(id: string): Promise<Result> {
  await requireUser("office");
  const s = await series.get(id);
  if (!s) return refuse("We couldn’t find those visits.");
  const n = await fillSeries(s, true);
  refresh();
  return { ok: true, message: n ? `${n} visits added` : "Nothing new to add" };
}

// ---------- changing a visit ----------
/** A new time or a new visitor makes an old "running late" meaningless. */
const onTime = (v: Visit) => (v.delay ? { delay: null } : {});
const step = (v: Visit, to: VisitStatus) => ({ status: to, times: { ...v.times, [to]: now() } });

async function stopVisit(v: Visit, by: AppUser, reason: string, tell = true, forOffice = ""): Promise<boolean> {
  const done = await visits.update(v.id, { ...step(v, "cancelled"), cancel_reason: reason }, { in: { status: ["requested", "confirmed"] } });
  if (!done) return false;
  await settle(v.id, by.name, "Cancelled the visit");
  const person = (await people.get(v.person_id))!;
  const name = firstName(person.name);
  const when = (t: T) => friendlyTime(v.starts_at, t);
  await tellOfferers(v, (t) => t("This visit was cancelled"), (t) => t("{when}, {town}. Thank you for offering.", { when: when(t), town: person.town }));
  await notify([v.staff_id], (t) => ({ title: t("Visit cancelled: {name}", { name }), body: t("{when}. You don’t need to go.", { when: when(t) }), url: visitUrl(v), icon: "close", email: "yes" }));
  if (tell) {
    const others = (await followers(person)).filter((id) => id !== by.id);
    await notify(others, (t) => ({ title: t("{name}’s visit is cancelled", { name }), body: when(t), url: visitUrl(v), icon: "close", email: "yes" }));
    if (by.role !== "office") await notifyOffice({ title: "Visit cancelled", body: `${person.name}, ${when(inEnglish)}.${reason ? ` “${reason}”` : ""}${forOffice}`, url: visitUrl(v), icon: "close", email: "yes" });
  }
  return true;
}

/** Offers stop counting once a visit is given out, moved or cancelled. Whoever made them hears why, without the client's name. */
async function tellOfferers(v: Visit, title: (t: T) => string, body: (t: T) => string, chosen?: string) {
  const ids = (await takeOffers(v.id)).filter((id) => id !== chosen);
  await notify(ids, (t) => ({ title: title(t), body: body(t), url: "/connect/available", icon: "calendarHeart", email: "quiet" }));
}

async function changeable(id: string) {
  const me = await requireUser("client", "office");
  const found = await visitFor(me, id);
  return found?.access.canBook ? { me, ...found } : null;
}

export async function cancelVisit(id: string, reason: string): Promise<Result> {
  const c = await changeable(id);
  if (!c) return no("You can’t cancel this visit.");
  const started = () => no("This visit has already started, so it can’t be cancelled here. Please message us.");
  if (!["requested", "confirmed"].includes(c.visit.status)) return started();
  const link = c.visit.pay_token && !c.visit.series_id ? await getPaymentLink(c.visit.pay_token) : null;
  const page = link?.status === "pending" ? await closePayPage(link) : null;
  if (page === "stuck") return notCancelled();
  const paid = page === "paid" || (link?.status === "paid" && (await getPlan(link.plan_id))?.kind === "one-off");
  if (!(await stopVisit(c.visit, c.me, clean(reason, 200), true, paid ? " It has been paid for, so please contact the family about the payment." : ""))) return started();
  if (link && page === "closed") await dropUnpaid(link);
  refresh();
  return { ok: true, message: say("Visit cancelled") };
}

export async function moveVisit(id: string, date: string, time: string): Promise<Result> {
  const c = await changeable(id);
  if (!c) return no("You can’t change this visit.");
  if (!isDate(date) || !isTime(time) || time < "08:00" || time > "19:00") return no("Please choose a day and a time.");
  if (date < addDays(dayKey(), c.me.role === "office" ? 0 : 1) || date > addDays(dayKey(), 180)) return no("Please choose a day from tomorrow onwards.");
  const { visit: v, me } = c;
  const starts_at = ukTime(date, time).toISOString();
  if (starts_at === v.starts_at) return no("That’s the same time as before.");
  // The office keeps the visitor; when a family moves a visit, the office finds out who is free.
  const keep = me.role === "office" && !!v.staff_id && (await isCleared(v.staff_id)) && (await isCleared(v.staff_id, date));
  const moved = await visits.update(id, { starts_at, status: keep ? "confirmed" : "requested", want_staff_id: v.staff_id ?? v.want_staff_id, staff_id: keep ? v.staff_id : null, reminded_at: null, ...onTime(v) }, { in: { status: ["requested", "confirmed"] } });
  if (!moved) return no("This visit has already started, so it can’t be moved.");
  await settle(id, me.name, `Moved the visit to ${friendlyTime(starts_at)}`);
  const person = c.access.person;
  const name = firstName(person.name);
  const words = (t: T) => t("Was {before}. Now {after}.", { before: friendlyTime(v.starts_at, t), after: friendlyTime(starts_at, t) });
  await tellOfferers(v, (t) => t("A visit you offered to take has moved"), (t) => `${person.town}. ${words(t)} ${t("If you can still go, please offer again.")}`);
  await notify([v.staff_id], (t) => ({ title: t("{name}’s visit has moved", { name }), body: keep ? words(t) : `${words(t)} ${t("The office will confirm who is going.")}`, url: keep ? visitUrl(v) : "/connect", icon: "clock", email: "yes" }));
  await notify((await followers(person)).filter((x) => x !== me.id), (t) => ({ title: t("{name}’s visit has moved", { name }), body: words(t), url: visitUrl(v), icon: "clock", email: "yes" }));
  if (me.role !== "office") await notifyOffice({ title: "Visit moved, please confirm", body: `${person.name}. ${words(inEnglish)}`, url: visitUrl(v), icon: "clock", email: "yes" });
  refresh();
  return { ok: true, message: say("New time saved") };
}

export async function rateVisit(id: string, rating: number, note: string): Promise<Result> {
  const me = await requireUser("client");
  const found = await visitFor(me, id);
  if (!found || found.visit.status !== "finished") return no("You can rate a visit once it has finished.");
  if (![1, 2, 3, 4, 5].includes(rating)) return no("Please choose from 1 to 5 stars.");
  const text = cleanMultiline(note, 500);
  await visits.update(id, { rating, rating_note: text || null });
  if (rating <= 2) await notifyOffice({ title: `A family gave ${rating} ${rating === 1 ? "star" : "stars"}`, body: `${found.access.person.name}.${text ? ` “${text}”` : ""}`, url: visitUrl(found.visit), icon: "alert", email: "yes" });
  else await notify([found.visit.staff_id], (t) => ({ title: t("{n} stars from {name}", { n: rating, name: firstName(me.name) }), body: t("Thank you for a lovely visit."), url: visitUrl(found.visit), icon: "heartCheck" }));
  refresh();
  return { ok: true, message: say("Thank you") };
}

/** One tap on the heart. The visitor hears about it; thanking twice does nothing. */
export async function sayThanks(id: string): Promise<Result> {
  const me = await requireUser("client");
  const found = await visitFor(me, id);
  if (!found || !canThank(found.visit)) return no("You can say thank you once the update is here.");
  const { visit, access } = found;
  if (!(await addThanks(visit, me))) return { ok: true };
  await notify([visit.staff_id], (t) => ({ title: t("{name} says thank you", { name: firstName(me.name) }), body: t("For your visit with {name}.", { name: firstName(access.person.name) }), url: visitUrl(visit), icon: "heart" }));
  refresh();
  return { ok: true };
}

// ---------- the visitor's day ----------
async function myVisit(id: string) {
  const me = await requireUser("staff");
  const found = await visitFor(me, id);
  return found ? { me, v: found.visit, person: found.access.person } : null;
}

export async function setOff(id: string, eta: number): Promise<Result> {
  const c = await myVisit(id);
  if (!c) return no("This isn’t one of your visits.");
  if (dayKey(c.v.starts_at) !== dayKey()) return no("You can set off on the day of the visit.");
  const eta_minutes = Math.min(120, Math.max(5, Math.round(Number(eta)) || 15));
  // Setting off gives a better arrival time than the one they gave when they said they were late.
  const was = c.v.delay;
  const due = new Date(Date.now() + eta_minutes * 60_000).toISOString();
  if (!(await visits.update(id, { ...step(c.v, "on_way"), eta_minutes, ...(was ? { delay: { ...was, due } } : {}) }, { eq: { status: "confirmed" } }))) return no("This visit has already moved on.");
  if (was && Date.parse(due) > Date.parse(was.due) + 5 * 60_000) await notifyOffice({ title: `${firstName(c.me.name)} will be later than they said`, body: `On the way to ${c.person.name}, now expected at about ${clock(due)}.`, url: visitUrl(c.v), icon: "clock" });
  await notify(await followers(c.person), (t) => ({ title: t("{name} is on the way to {person}", { name: firstName(c.me.name), person: firstName(c.person.name) }), body: t("About {n} minutes away.", { n: eta_minutes }), url: visitUrl(c.v), icon: "pinCheck", tag: c.v.id }));
  refresh();
  return { ok: true };
}

/** The visitor says they'll be late. The office hears why; the family only hears the new time. */
export async function runningLate(id: string, due: string, reason: string, note: string): Promise<Result> {
  const c = await myVisit(id);
  if (!c) return no("This isn’t one of your visits.");
  const { v, me, person } = c;
  if (dayKey(v.starts_at) !== dayKey()) return no("You can tell us you’re late on the day of the visit.");
  const at = Date.parse(due);
  const from = Math.max(Date.now(), Date.parse(v.starts_at));
  if (!(at > from && at < from + 3 * 3600_000)) return no("Please choose a new time.");
  if (!delayReasons.some((r) => r.id === reason)) return no("Please choose a reason.");
  const text = cleanMultiline(note, 300);
  if (reason === "other" && text.length < 3) return no("Please tell the office what’s happened.");
  if (await rateLimited(id, 8, 60 * 60_000, "app-late")) return no("You’ve told us a few times already. Please message the office instead.");
  const delay = { at: now(), due: new Date(at).toISOString(), reason, note: text };
  if (!(await visits.update(id, { delay }, { in: { status: ["confirmed", "on_way"] } }))) return no("This visit has already moved on.");
  const time = clock(delay.due);
  const why = delayReason(reason);
  // An alert that nobody had arrived is answered by this. A new one is raised if they miss the new time too.
  await settle(id, me.name, `Said they’re running late (${why}). Expected at about ${time}`, ["late"]);
  await notifyOffice({ title: `${firstName(me.name)} is running late for ${firstName(person.name)}`, body: `${why}. Due at ${clock(v.starts_at)}, now expected at about ${time}.${text ? ` “${text}”` : ""}`, url: visitUrl(v), icon: "clock", email: "yes", tag: `${id}:late` });
  await notify(await followers(person), (t) => ({ title: t("{name} is running a little late", { name: firstName(me.name) }), body: t("{name}’s visit should now start at about {time}.", { name: firstName(person.name), time }), url: visitUrl(v), icon: "clock", email: "quiet", tag: id }));
  refresh();
  return { ok: true, message: say("Thank you. We’ve told the office and the family.") };
}

export async function arrive(id: string, here: { lat: number; lng: number; accuracy: number } | null): Promise<Result> {
  const c = await myVisit(id);
  if (!c) return no("This isn’t one of your visits.");
  if (dayKey(c.v.starts_at) !== dayKey()) return no("You can arrive on the day of the visit.");
  let place: Visit["place"] = null;
  if (here && [here.lat, here.lng, here.accuracy].every(Number.isFinite) && c.person.lat !== null && c.person.lng !== null) {
    const metres = metresBetween(here, { lat: c.person.lat, lng: c.person.lng });
    // A postcode covers a whole street and phones drift, so "near" is generous. Only the distance is kept, never the position.
    place = { near: metres < 400 + Math.min(300, Math.max(0, here.accuracy)), metres };
  }
  if (!(await visits.update(id, { ...step(c.v, "arrived"), place }, { in: { status: ["confirmed", "on_way"] } }))) return no("This visit has already moved on.");
  await settle(id, c.me.name, "Arrived", ["late"]);
  await notify(await followers(c.person), (t) => ({ title: t("{name} is with {person}", { name: firstName(c.me.name), person: firstName(c.person.name) }), body: t("The visit has started. You can follow along in the app."), url: visitUrl(c.v), icon: "door", tag: c.v.id }));
  if (place && !place.near) await notifyOffice({ title: "Arrival looks far away", body: `${c.me.name} checked in ${(place.metres / 1000).toFixed(1)} km from ${c.person.name}’s postcode.`, url: visitUrl(c.v), icon: "alert" });
  refresh();
  return { ok: true };
}

export async function tickTask(id: string, index: number, done: boolean): Promise<Result> {
  const c = await myVisit(id);
  if (!c || c.v.status !== "arrived") return no("You can tick these off during the visit.");
  if (!c.v.tasks[index]) return no("We couldn’t find that.");
  await visits.update(id, { tasks: c.v.tasks.map((t, i) => (i === index ? { ...t, done_at: done ? now() : null } : t)) });
  refresh();
  return { ok: true };
}

export async function addVisitPhoto(id: string, f: FormData): Promise<{ ok: true; name: string } | { ok: false; error: string }> {
  const c = await myVisit(id);
  if (!c || c.v.status !== "arrived") return { ok: false, error: say("You can add photos during the visit.") };
  if (await rateLimited(id, 12, 86400_000, "app-photo")) return { ok: false, error: say("That’s plenty of photos for one visit.") };
  const bytes = await readPhotoField(f);
  return bytes ? { ok: true, name: await savePhoto("v", id, bytes) } : { ok: false, error: say("We couldn’t use that photo. Please try another one.") };
}

export async function finishVisit(id: string, u: { mood: string; note: string; photos: string[]; private_note: string; concern: boolean }): Promise<Result> {
  const c = await myVisit(id);
  if (!c) return no("This isn’t one of your visits.");
  const note = cleanMultiline(u.note, 1500);
  if (!moods.some((m) => m.id === u.mood)) return no("Please choose how they were today.");
  if (note.length < 10) return no("Please write a sentence or two for the family.");
  const private_note = cleanMultiline(u.private_note, 1500);
  const concern = u.concern === true;
  if (concern && private_note.length < 5) return no("Please tell the office what you’re worried about.");
  const photos = (Array.isArray(u.photos) ? u.photos : []).filter((p) => typeof p === "string" && p.startsWith(`v_${id}_`)).slice(0, 4);
  const check = (await appSettings()).checkUpdates || concern;
  // Finishing it on a later day only means they forgot, so the visit counts as its planned length.
  const ended = step(c.v, "finished");
  if (dayKey(c.v.times.arrived ?? c.v.starts_at) !== dayKey()) ended.times.finished = new Date(dueToEnd(c.v)).toISOString();
  const saved = await visits.update(id, { ...ended, update: { mood: u.mood, note, photos, private_note, concern }, update_ok_at: check ? null : now() }, { eq: { status: "arrived" } });
  if (!saved) return no("This visit has already been finished.");
  await settle(id, c.me.name, "Finished the visit");
  if (concern) await followUp("concern", c.v, c.me, private_note);
  await cameraIsOff(id, c.me);
  const who = firstName(c.person.name);
  await notify(await followers(c.person), (t) =>
    check
      ? { title: t("{name}’s visit has finished", { name: who }), body: t("We’ll send the full update soon."), url: visitUrl(c.v), icon: "heartCheck", tag: c.v.id }
      : { title: t("{name}’s visit update is ready", { name: who }), body: t("See how the visit with {name} went.", { name: firstName(c.me.name) }), url: visitUrl(c.v), icon: "heartCheck", email: "quiet", tag: c.v.id },
  );
  if (concern) await notifyOffice({ title: `Concern raised about ${c.person.name}`, body: `${c.me.name} has a worry to share. Please read it now.`, url: visitUrl(c.v), icon: "alert", email: "yes", sms: true });
  else if (check) await notifyOffice({ title: "A visit update is ready to check", body: `${c.me.name} has finished with ${c.person.name}.`, url: visitUrl(c.v), icon: "heartCheck" });
  refresh();
  return { ok: true };
}

/** Something the visitor remembered after finishing. For the family it goes through the same check as the update. */
export async function addNote(id: string, raw: string, forFamily: boolean, worried: boolean): Promise<Result> {
  const c = await myVisit(id);
  if (!c) return no("This isn’t one of your visits.");
  if (c.v.status !== "finished") return no("You can add a note once the visit has finished.");
  if (!canAddNote(c.v)) return no("Notes can be added for {n} days after a visit. Please message the office instead.", { n: NOTE_DAYS });
  const text = cleanMultiline(raw, 1500);
  if (text.length < 5) return no("Please write a few words.");
  if (await rateLimited(id, 10, 86400_000, "app-note")) return no("That’s plenty of notes for one visit. Please message the office instead.");
  const concern = worried === true;
  const shown = forFamily === true && !concern;
  const share = shown && !!c.v.update_ok_at && !(await appSettings()).checkUpdates;
  const noteId = newId();
  await visitNotes.insert({ id: noteId, visit_id: id, user_id: c.me.id, text, private: !shown, concern, original: null, ok_by: null, ok_at: share ? now() : null, created_at: now() });
  if (concern) await followUp("concern", c.v, c.me, text, noteId);
  if (share) await tellNote(c.v, c.person);
  else if (concern) await notifyOffice({ title: `Concern raised about ${c.person.name}`, body: `${c.me.name} has a worry to share. Please read it now.`, url: visitUrl(c.v), icon: "alert", email: "yes", sms: true });
  else await notifyOffice({ title: shown ? "A new note is ready to check" : "A new note for the office", body: `${c.me.name} added it after visiting ${c.person.name}.`, url: visitUrl(c.v), icon: "pencil" });
  refresh();
  return { ok: true, message: share ? say("Sent to the family") : say("Sent to the office") };
}

const tellNote = async (v: Visit, person: Person) =>
  notify(await followers(person), (t) => ({ title: t("A new note about {name}’s visit", { name: firstName(person.name) }), body: t("Your visitor remembered something else to tell you."), url: visitUrl(v), icon: "heartCheck", email: "quiet" }));

export async function noAnswer(id: string, note: string): Promise<Result> {
  const c = await myVisit(id);
  if (!c) return no("This isn’t one of your visits.");
  const text = cleanMultiline(note, 600);
  if (!(await visits.update(id, { ...step(c.v, "no_answer"), update: { mood: "", note: "", photos: [], private_note: text, concern: true } }, { in: { status: ["confirmed", "on_way", "arrived"] } }))) return no("This visit has already moved on.");
  await settle(id, c.me.name, "Reported no answer at the door");
  await followUp("no_answer", c.v, c.me, text);
  await cameraIsOff(id, c.me);
  await notifyOffice({ title: `No answer at ${c.person.name}’s door`, body: `${c.me.name} couldn’t reach them. Please act on this now.${text ? ` “${text}”` : ""}`, url: visitUrl(c.v), icon: "alert", email: "yes", sms: true });
  await notify(await followers(c.person), (t) => ({ title: t("No answer at {name}’s door yet", { name: firstName(c.person.name) }), body: t("Our team is looking into it and will be in touch with you."), url: visitUrl(c.v), icon: "door", email: "yes", tag: c.v.id }));
  refresh();
  return { ok: true };
}

export async function needHelp(id: string | null, note: string): Promise<Result> {
  const me = await requireUser("staff");
  const c = id ? await myVisit(id) : null;
  if (await rateLimited(me.id, 10, 60 * 60_000, "app-help")) return no("The office has your messages. In danger? Call 999.");
  await followUp("help", c?.v ?? null, me, cleanMultiline(note, 300));
  await notifyOffice({ title: `${me.name} needs help now`, body: `${c ? `At ${c.person.name}’s, ${c.person.address_line}, ${c.person.postcode}. ` : ""}${me.phone ? `Call ${me.phone}. ` : ""}${cleanMultiline(note, 300)}`, url: c ? visitUrl(c.v) : "/connect/follow-ups", icon: "alert", email: "yes", sms: true });
  return { ok: true, message: say("The office has been told. Keep your phone close.") };
}

// ---------- the office ----------
/** A visitor says they can take a visit that has nobody yet. Nothing changes for the family until the office approves. */
export async function offerVisit(id: string): Promise<Result> {
  const me = await requireUser("staff");
  if (await rateLimited(me.id, 40, 60 * 60_000, "app-offer")) return no("That’s a lot at once. Please try again a little later.");
  const found = await openVisitFor(me, clean(id, 40));
  if (!found) {
    refresh();
    return no("Sorry, this visit isn’t available any more.");
  }
  if (found.clash) return no("You already have a visit at {time} that day.", { time: clock(found.clash.starts_at) });
  const { visit: v, person } = found;
  const before = await offers.list({ eq: { visit_id: v.id } });
  if (!before.some((o) => o.user_id === me.id)) {
    await offers.put({ id: offerId(v.id, me.id), visit_id: v.id, user_id: me.id, created_at: now() });
    // One email for each visit is enough: later offers show in the app.
    await notifyOffice({ title: `${firstName(me.name)} can do ${firstName(person.name)}’s visit`, body: `${friendlyTime(v.starts_at)}. Tap to approve.`, url: visitUrl(v), icon: "calendarHeart", email: before.length ? "no" : "daily", visitAt: v.starts_at });
  }
  refresh();
  return { ok: true, message: say("Thank you. We’ve told the office.") };
}

export async function takeBackOffer(id: string): Promise<Result> {
  const me = await requireUser("staff");
  const visitId = clean(id, 40);
  if ((await visits.get(visitId))?.staff_id === me.id) return no("This visit is already yours. Please message the office if you can’t go.");
  await offers.remove({ eq: { id: offerId(visitId, me.id), user_id: me.id } });
  refresh();
  return { ok: true, message: say("Offer taken back") };
}

/** The office gives a visit to someone. With `offered`, it only works while that visitor's offer still stands. */
export async function assign(id: string, staffId: string, offered = false): Promise<Result> {
  const me = await requireUser("office");
  const found = await visitFor(me, id);
  const staff = await users.get(staffId);
  if (!found || staff?.role !== "staff" || !staff.active) return refuse("Please choose a visitor.");
  const { visit: v, access } = found;
  if (!(await isCleared(staffId)) || !(await isCleared(staffId, dayKey(v.starts_at)))) return refuse(`${firstName(staff.name)} can’t be given this visit until their checks are complete.`);
  if (v.staff_id === staffId) return refuse(`${firstName(staff.name)} is already going.`);
  if (offered) {
    const offer = await offers.first({ eq: { id: offerId(v.id, staffId) } });
    // Someone else in the office, or the family, may have changed the visit since this screen was opened.
    const given = !!offer && (await visits.update(id, { staff_id: staffId, ...step(v, "confirmed"), ...onTime(v) }, { eq: { status: "requested", staff_id: null, starts_at: v.starts_at } }));
    if (!given) {
      refresh();
      return refuse("This visit or offer has just changed. Please have another look.");
    }
  } else if (!(await visits.update(id, { staff_id: staffId, ...step(v, "confirmed"), ...onTime(v) }, { in: { status: ["requested", "confirmed"] } }))) return refuse("This visit has already started.");
  await settle(id, me.name, `Gave the visit to ${firstName(staff.name)}`, ["unassigned"]);
  const who = firstName(access.person.name);
  const { town } = access.person;
  const when = (t: T) => friendlyTime(v.starts_at, t);
  await tellOfferers(v, (t) => t("Someone else is going this time"), (t) => t("{when}, {town}. Thank you for offering.", { when: when(t), town }), staffId);
  await notify([staffId], (t) => ({ title: offered ? t("The visit is yours: {name}", { name: who }) : t("New visit for you: {name}", { name: who }), body: t("{when}, {length}, {town}.", { when: when(t), length: minutesLabel(v.minutes, t), town }), url: visitUrl(v), icon: "calendarHeart", email: "quiet" }));
  await notify([v.staff_id], (t) => ({ title: t("Visit changed: {name}", { name: who }), body: t("{when}. Someone else is going now.", { when: when(t) }), url: "/connect", icon: "clock", email: "yes" }));
  await notify(await followers(access.person), (t) => ({ title: t("{name} is confirmed for {person}", { name: firstName(staff.name), person: who }), body: t("{when}. Your visit is all set.", { when: when(t) }), url: visitUrl(v), icon: "tick", email: "quiet" }));
  refresh();
  return { ok: true, message: `${firstName(staff.name)} is going` };
}

/** The office says what happened at a visit that the visitor never finished, so it doesn't stay open for ever. */
export async function closeVisit(id: string, how: "went" | "no_answer" | "nobody", raw: string): Promise<Result> {
  const me = await requireUser("office");
  const found = await visitFor(me, clean(id, 40));
  if (!found) return refuse("We couldn’t find that visit.");
  const { visit: v, access } = found;
  const open: VisitStatus[] = ["confirmed", "on_way", "arrived"];
  if (!open.includes(v.status)) return refuse("This visit is already closed.");
  if (Date.now() < dueToEnd(v)) return refuse("You can close a visit once it should have ended.");
  if (!["went", "no_answer", "nobody"].includes(how)) return refuse("Please say what happened.");
  if (how === "nobody" && v.status === "arrived") return refuse("The visitor said they arrived. Please choose another answer.");
  const text = cleanMultiline(raw, 1000);
  if (text.length < 5) return refuse("Please say how you know, so there’s a record.");
  const to = ({ went: "finished", no_answer: "no_answer", nobody: "cancelled" } as const)[how];
  const at = now();
  const patch: Partial<Visit> = {
    ...step(v, to),
    update: { mood: "", note: "", photos: [], private_note: text, concern: how === "no_answer", closed: { by: me.name, at } },
    ...(how === "went" ? { times: { ...v.times, finished: new Date(dueToEnd(v)).toISOString() }, update_ok_at: at } : {}),
    ...(how === "nobody" ? { cancel_reason: say("Our visitor couldn’t come") } : {}),
  };
  if (!(await visits.update(v.id, patch, { eq: { status: v.status, starts_at: v.starts_at } }))) return refuse("Someone else just changed this visit. Please have another look.");
  await settle(v.id, me.name, { went: "Closed the visit: it went ahead", no_answer: "Closed the visit: nobody answered the door", nobody: "Closed the visit: nobody went" }[how]);
  await cameraIsOff(v.id, me);
  const { person } = access;
  const name = firstName(person.name);
  if (how === "no_answer") {
    await followUp("no_answer", v, me, text);
    await notify(await followers(person), (t) => ({ title: t("No answer at {name}’s door yet", { name }), body: t("Our team is looking into it and will be in touch with you."), url: visitUrl(v), icon: "door", email: "yes", tag: v.id }));
  }
  if (how === "nobody") await notify(await followers(person), (t) => ({ title: t("{name}’s visit is cancelled", { name }), body: `${friendlyTime(v.starts_at, t)}. ${t("Our visitor couldn’t come")}.`, url: visitUrl(v), icon: "close", email: "yes" }));
  const link = how === "nobody" && v.pay_token && !v.series_id ? await getPaymentLink(v.pay_token) : null;
  const paid = link?.status === "paid" && (await getPlan(link.plan_id))?.kind === "one-off";
  refresh();
  return { ok: true, message: paid ? "Visit closed. It was paid for, so please call the family about the payment." : "Visit closed" };
}

export async function approveUpdate(id: string, mood: string, note: string): Promise<Result> {
  const me = await requireUser("office");
  const found = await visitFor(me, id);
  if (!found?.visit.update || found.visit.status !== "finished") return refuse("There’s no update to share.");
  const text = cleanMultiline(note, 1500);
  if (text.length < 10 || !moods.some((m) => m.id === mood)) return refuse("Please keep a sentence or two for the family.");
  const was = found.visit.update;
  // Changing the visitor's words keeps what they first wrote, for the office.
  const changed = was.mood !== mood || was.note !== text ? { original: { mood: was.mood, note: was.note }, edited: { by: me.name, at: now() } } : {};
  const first = await visits.update(id, { update: { ...was, mood, note: text, ...changed }, update_ok_at: now() }, { eq: { update_ok_at: null } });
  if (!first) return refuse("This update has already been shared.");
  const who = firstName(found.access.person.name);
  await notify(await followers(found.access.person), (t) => ({ title: t("{name}’s visit update is ready", { name: who }), body: t("See how the visit went."), url: visitUrl(found.visit), icon: "heartCheck", email: "quiet" }));
  refresh();
  return { ok: true, message: "Shared with the family" };
}

/** The office reads a note added after a visit: share it with the family, or keep it for the office. */
export async function checkNote(noteId: string, raw: string, share: boolean): Promise<Result> {
  const me = await requireUser("office");
  const n = await visitNotes.get(clean(noteId, 40));
  const found = n && (await visitFor(me, n.visit_id));
  if (!n || !found) return refuse("We couldn’t find that note.");
  const { visit: v, access } = found;
  if (share && !v.update_ok_at) return refuse("Please share the visit update first.");
  const text = cleanMultiline(raw, 1500);
  if (share && text.length < 5) return refuse("Please keep a few words for the family.");
  const patch = share ? { text, original: text === n.text ? null : n.text, ok_by: me.name, ok_at: now() } : { private: true, ok_by: me.name };
  if (!(await visitNotes.update(n.id, patch, { eq: { ok_at: null, private: false } }))) return refuse("Someone has already dealt with this note.");
  if (share) await tellNote(v, access.person);
  refresh();
  return { ok: true, message: share ? "Shared with the family" : "Kept for the office" };
}

export async function saveVisitor(f: FormData): Promise<Result> {
  const me = await requireUser("staff", "office");
  const id = str(f, "id", 40);
  const pick = (k: string, max = 12) => [...new Set(f.getAll(k).map((x) => clean(x, 40)).filter(Boolean))].slice(0, max);
  const words = (k: string) => str(f, k, 300).split(",").map((x) => x.trim()).filter(Boolean).slice(0, 8);
  const old = id ? await users.get(id) : null;
  if (id && old?.role !== "staff") return no("We couldn’t find that visitor.");
  // Visitors change their own profile. Only the office can say which checks have been done.
  if (me.role === "staff" && id !== me.id) return no("You can only change your own profile.");
  const profile: Profile = {
    about: cleanMultiline(f.get("about"), 500),
    interests: words("interests"),
    languages: words("languages"),
    days: pick("days").map(Number).filter((d) => d >= 1 && d <= 7).sort(),
    // The main ticks come from the recorded checks. Only extra training can be ticked by hand.
    checks: [...(old?.profile.checks ?? []).filter((c) => me.role !== "office" || !extraChecks.includes(c)), ...(me.role === "office" ? pick("checks").filter((c) => extraChecks.includes(c)) : [])],
  };
  if (me.role === "staff") {
    await users.update(id, { profile });
    refresh();
    return { ok: true, message: say("Profile saved") };
  }
  const name = str(f, "name", 80);
  const rawPhone = str(f, "phone", 30);
  const phone = rawPhone ? normalisePhone(/^0/.test(rawPhone) ? `+44${rawPhone.slice(1)}` : rawPhone) : null;
  if (name.length < 2) return no("Please add their name.");
  if (rawPhone && !phone) return no("That phone number doesn’t look right.");
  if (old) {
    await users.update(id, { name, phone, profile });
    refresh();
    return { ok: true, go: `/connect/visitors/${id}`, message: say("Saved") };
  }
  const made = await addTeamMember({ role: "staff", email: str(f, "email", 160), name, phone, profile, by: me.name });
  if ("error" in made) return no(made.error);
  refresh();
  return { ok: true, go: `/connect/visitors/${made.user.id}`, message: made.sent ? "Added, and invited by email" : "Added, but the invite email didn’t go. Send it again from Team in the website admin." };
}

/** Gives a client their account and tells them how to sign in. */
async function addUser(rawEmail: string, name: string, phone: string | null): Promise<{ id: string } | { error: string }> {
  const email = rawEmail.toLowerCase();
  if (!EMAIL_RE.test(email)) return { error: "Please check the email address." };
  if ((await getAdminUserByEmail(email))?.active) return { error: "That email belongs to an office login. Please use a different one." };
  if (await users.first({ eq: { email } })) return { error: "Someone is already using that email in the app." };
  const user = await users.insert(blankUser({ email, name, role: "client", phone }));
  await notify([user.id], (t) => ({ title: t("Your AngelCheck Connect account is ready"), body: t("Open AngelCheck Connect and sign in with this email address ({email}). We’ll send you a code, so there’s no password to remember.", { email }), url: "/connect", icon: "halo", email: "yes" }));
  refresh();
  return { id: user.id };
}

export async function addClient(f: FormData): Promise<Result> {
  await requireUser("office");
  const name = str(f, "name", 80);
  const rawPhone = str(f, "phone", 30);
  const phone = rawPhone ? normalisePhone(/^0/.test(rawPhone) ? `+44${rawPhone.slice(1)}` : rawPhone) : null;
  if (name.length < 2) return refuse("Please add their name.");
  if (rawPhone && !phone) return refuse("That phone number doesn’t look right.");
  const made = await addUser(str(f, "email", 160), name, phone);
  return "error" in made ? refuse(made.error) : { ok: true, go: `/connect/family/new?owner=${made.id}` };
}

export async function setActive(id: string, active: boolean): Promise<Result> {
  await requireUser("office");
  const u = await users.get(id);
  if (!u || u.role === "office") return refuse("Office people are looked after in the website admin.");
  const problem = await switchAccess(u, active);
  if (problem) return refuse(problem);
  refresh();
  return { ok: true, message: active ? "Switched on" : "Switched off" };
}

export async function setCheckUpdates(on: boolean): Promise<Result> {
  await requireUser("office");
  await saveAppSettings({ checkUpdates: on });
  refresh();
  return { ok: true };
}

/** The number behind the visitors' "Call the office" button, and the phones that get urgent alerts by text. */
export async function saveOfficePhones(f: FormData): Promise<Result> {
  await requireUser("office");
  const read = (k: string) => (str(f, k, 30) ? readPhone(str(f, k, 30)) : "");
  const [office, one, two] = ["office", "alert1", "alert2"].map(read);
  if (office === null) return refuse("The office number doesn’t look right. Please check it, or leave it empty.");
  if (one === null || two === null) return refuse("A number for text alerts doesn’t look right. Please check it, or leave it empty.");
  await saveAppSettings({ officePhone: office, alertPhones: [...new Set([one, two].filter(Boolean))] });
  refresh();
  return { ok: true, message: "Saved" };
}

// ---------- messages ----------
export async function sendMessage(personId: string, raw: string): Promise<Result> {
  const me = await requireUser();
  const a = await personFor(me, personId);
  if (!a) return no("You can’t write in this chat.");
  const text = cleanMultiline(raw, 1500);
  if (!text) return no("Please write a message first.");
  if (await rateLimited(me.id, 60, 10 * 60_000, "app-message")) return no("Please slow down a little and try again.");
  await messages.insert({ id: newId(), person_id: personId, from_id: me.id, text, created_at: now() });
  await markRead(personId);
  // Whoever is visiting this week is part of the chat, along with the family and the office.
  const near = await visits.list({ eq: { person_id: personId }, gte: { starts_at: new Date(Date.now() - 2 * 86400_000).toISOString() }, lt: { starts_at: new Date(Date.now() + 7 * 86400_000).toISOString() } });
  const staff = near.filter((v) => v.status !== "cancelled").flatMap((v) => v.staff_id ?? []);
  const url = `/connect/messages/${personId}`;
  const note = (t: T) => ({ title: `${firstName(me.name)} · ${t("{name}’s chat", { name: firstName(a.person.name) })}`, body: text.length > 120 ? `${text.slice(0, 117)}…` : text, url, icon: "chat", tag: `chat-${personId}` });
  const to = [...(await followers(a.person)), ...staff].filter((x) => x && x !== me.id);
  // Emails don't quote the message, and go only to people without pop-ups.
  after(async () => {
    const list = await users.list({ in: { id: to as string[] } });
    const { sendAppEmail } = await import("@/lib/email");
    const { siteUrl } = await import("@/lib/stripe");
    for (const u of list.filter((x) => x.active)) {
      const t = await tFor(langOf(u));
      const popped = u.prefs.push === false ? 0 : await push(u.id, note(t));
      if (!popped && u.prefs.email !== false && !(await rateLimited(`${u.id}:${personId}`, 1, 30 * 60_000, "app-message-mail"))) await sendAppEmail({ to: u.email, name: u.name, title: t("New message from {name}", { name: firstName(me.name) }), text: t("You have a new message in {name}’s chat.", { name: firstName(a.person.name) }), url: `${siteUrl()}${url}`, button: t("Read the message"), t });
    }
  });
  if (me.role === "client") {
    const office = await users.list({ eq: { role: "office", active: true } });
    // With nobody visiting to answer, and no office phone taking the pop-up, the team hears about it by email.
    after(async () => {
      const popped = (await Promise.all(office.map((u) => (u.prefs.push === false ? 0 : push(u.id, note(inEnglish)))))).some(Boolean);
      if (popped || staff.length || (await rateLimited(personId, 1, 30 * 60_000, "app-message-team"))) return;
      const { sendAppTeamEmail } = await import("@/lib/email");
      const { siteUrl } = await import("@/lib/stripe");
      await sendAppTeamEmail({ title: `New message from ${me.name}`, text: `In ${a.person.name}’s chat.`, url: `${siteUrl()}${url}` });
    });
  }
  refresh();
  return { ok: true };
}

export async function markRead(personId: string) {
  const me = await requireUser();
  if (!(await personFor(me, personId))) return;
  await reads.put({ id: `${me.id}:${personId}`, user_id: me.id, person_id: personId, read_at: now() });
}

/** Swiping a chat. Marking it unread goes back to just before the last message someone else wrote. */
export async function markChat(personId: string, unread: boolean): Promise<Result> {
  const me = await requireUser();
  const id = clean(personId, 40);
  if (!(await personFor(me, id))) return no("We couldn’t find that person.");
  if (!unread) await markRead(id);
  else {
    const heard = (await messages.list({ eq: { person_id: id }, order: ["created_at", "desc"], limit: 600 })).find((m) => m.from_id !== me.id);
    if (heard) await reads.put({ id: `${me.id}:${id}`, user_id: me.id, person_id: id, read_at: new Date(Date.parse(heard.created_at) - 1).toISOString() });
  }
  refresh();
  return { ok: true };
}

// ---------- notifications ----------
/** One that was opened, or all of them. */
export async function readNotices(id?: string): Promise<Result> {
  const me = await requireUser();
  const eq = { user_id: me.id, read_at: null };
  if (id) await notices.update(clean(id, 40), { read_at: now() }, { eq });
  else await Promise.all((await notices.list({ eq })).map((n) => notices.update(n.id, { read_at: now() })));
  refresh();
  return { ok: true };
}

/** What swiping a notification does. Archiving one also counts as having read it. */
export async function tidyNotice(id: string, how: "archive" | "back" | "delete"): Promise<Result> {
  const me = await requireUser();
  const mine = { user_id: me.id };
  const n = await notices.get(clean(id, 40));
  if (n?.user_id !== me.id) return no("We couldn’t find that notification.");
  if (how === "delete") await notices.remove({ eq: { id: n.id, ...mine } });
  else await notices.update(n.id, how === "archive" ? { archived_at: now(), read_at: n.read_at ?? now() } : { archived_at: null }, { eq: mine });
  refresh();
  return { ok: true, message: how === "delete" ? say("Notification deleted") : how === "archive" ? say("Moved to Archived") : say("Back in your notifications") };
}

export async function savePush(sub: { endpoint: string; keys: { p256dh: string; auth: string } }): Promise<Result> {
  const me = await requireUser(...everyone);
  const endpoint = clean(sub?.endpoint, 1000);
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return no("Your phone didn’t give us what we need. Please try again.");
  }
  // Our server will send to this address, so only the phone makers' own push services are accepted.
  if (url.protocol !== "https:" || !/(^|\.)(googleapis\.com|push\.apple\.com|mozilla\.com|windows\.com|mozaws\.net)$/.test(url.hostname)) return no("This browser’s notifications aren’t supported.");
  await pushes.put({ id: pushId(endpoint), user_id: me.id, endpoint, p256dh: clean(sub.keys?.p256dh, 200), auth: clean(sub.keys?.auth, 100), created_at: now() });
  await users.update(me.id, { prefs: { ...me.prefs, push: true } });
  const t = await getAppT();
  after(() => push(me.id, { title: t("Notifications are on"), body: t("We’ll let you know here when something happens."), url: "/connect" }));
  refresh();
  return { ok: true };
}
