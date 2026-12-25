"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/app/auth";
import { notify, notifyOffice } from "@/lib/app/notify";
import { deletePhotos, now, savePhoto, users, type VetDetails, type VetRecord } from "@/lib/app/store";
import { stillBusy, switchAccess } from "@/lib/app/team";
import { dayKey, longDay } from "@/lib/app/time";
import { changeVetting, missingChecks, showChecks, tidyDetails, vettingOf } from "@/lib/app/vetting";
import { dbsAnswers, firstName, vetChecks, workRoutes } from "@/lib/app/words";
import { fullPostcode } from "@/lib/coverage";
import { say } from "@/lib/i18n/translate";
import { rateLimited } from "@/lib/spam";
import { clean, cleanMultiline, EMAIL_RE, normalisePhone } from "@/lib/validation";
import type { Result } from "./actions";

// Checking visitors before their first visit. See src/lib/app/vetting.ts for the rules.

const no = (error: string): Result => ({ ok: false, error });
/** The office's screens are always in English, so these words aren't translated. */
const refuse = no;
const refresh = () => {
  revalidatePath("/connect", "layout");
  revalidatePath("/admin/team");
};
const str = (f: FormData, k: string, max = 200) => clean(f.get(k), max);
const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().startsWith(s);
const changed = say("Someone else has just changed this. Please have another look.");
const checksUrl = (id: string) => `/connect/visitors/${id}/checks`;

// ---------- the visitor ----------
export async function saveIdPhoto(f: FormData): Promise<Result> {
  const me = await requireUser("staff");
  if (await rateLimited(me.id, 15, 60 * 60_000, "app-id-photo")) return no("That’s a lot of photos. Please wait a little while.");
  const v = await vettingOf(me.id);
  if (v.status !== "collecting") return no("We already have your details. Email us if something needs changing.");
  const file = f.get("photo");
  const bytes = file instanceof File && file.size && file.size < 3_500_000 ? Buffer.from(await file.arrayBuffer()) : null;
  if (!bytes || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) return no("We couldn’t use that photo. Please try another one.");
  const id_photo = await savePhoto("d", me.id, bytes);
  if (!(await changeVetting(v, { details: { ...v.details, id_photo } }, me, "Added a photo of their ID"))) {
    await deletePhotos([id_photo]);
    return no(changed);
  }
  await deletePhotos([v.details.id_photo]);
  refresh();
  return { ok: true, message: say("Photo added") };
}

export async function sendChecks(f: FormData): Promise<Result> {
  const me = await requireUser("staff");
  const v = await vettingOf(me.id);
  if (v.status !== "collecting") return no("We already have your details.");
  const legal_name = str(f, "legal_name", 100);
  const birth = str(f, "birth", 10);
  const address = str(f, "address", 200);
  const postcode = fullPostcode(str(f, "postcode", 12));
  const work_route = str(f, "work_route", 20);
  const share_code = str(f, "share_code", 20).toUpperCase().replace(/[^A-Z0-9]/g, "");
  const dbs = str(f, "dbs", 20);
  if (legal_name.length < 2) return no("Please add your full name.");
  if (!isDate(birth) || birth < "1920-01-01") return no("Please check your date of birth.");
  if (birth > `${Number(dayKey().slice(0, 4)) - 18}${dayKey().slice(4)}`) return no("You need to be 18 or over to visit people with AngelCheck.");
  if (address.length < 5 || !postcode) return no("Please add your home address and whole postcode.");
  if (!v.details.id_photo) return no("Please add a photo of your ID.");
  if (!workRoutes.some((r) => r.value === work_route)) return no("Please tell us how you’ll show your right to work.");
  if (work_route === "share" && !/^W[A-Z0-9]{8}$/.test(share_code)) return no("A share code for work has 9 letters and numbers and starts with W.");
  if (!dbsAnswers.some((r) => r.value === dbs)) return no("Please tell us about your DBS certificate.");
  const referees: NonNullable<VetDetails["referees"]> = [];
  for (const n of ["1", "2"]) {
    const name = str(f, `ref_name_${n}`, 80);
    const how = str(f, `ref_how_${n}`, 100);
    const typed = str(f, `ref_contact_${n}`, 160);
    const contact = EMAIL_RE.test(typed) ? typed.toLowerCase() : normalisePhone(typed.replace(/^0(?!0)/, "+44"));
    if (name.length < 2 || how.length < 2 || !contact) return no(n === "1" ? say("Please check the details of your first referee.") : say("Please check the details of your second referee."));
    if (contact === me.email || contact === me.phone) return no("A referee needs to be someone else.");
    referees.push({ name, how, contact });
  }
  if (referees[0].contact === referees[1].contact) return no("Please give us two different referees.");
  if (f.get("agreed") !== "on") return no("Please tick the box so we can start your checks.");
  const details: VetDetails = { legal_name, birth, address, postcode, id_photo: v.details.id_photo, work_route, share_code: work_route === "share" ? share_code : undefined, dbs, referees, sent_at: now() };
  if (!(await changeVetting(v, { status: "sent", details, ask: "" }, me, "Sent their details"))) return no(changed);
  await notifyOffice({ title: `${me.name} is ready for your checks`, body: "They’ve sent their details. They can’t be given visits until you approve them.", url: checksUrl(me.id), icon: "badge", email: "daily" });
  refresh();
  return { ok: true, go: "/connect", message: say("Thank you. We’ve got your details.") };
}

// ---------- the office ----------
async function open(id: string) {
  const me = await requireUser("office");
  const u = await users.get(clean(id, 40));
  return u?.role === "staff" ? { me, u, v: await vettingOf(u.id), first: firstName(u.name) } : null;
}
const gone = "We couldn’t find that visitor.";

export async function recordCheck(id: string, key: string, f: FormData): Promise<Result> {
  const c = await open(id);
  const check = vetChecks.find((x) => x.key === key);
  if (!c || !check) return refuse(gone);
  if (c.v.status === "declined") return refuse("This person isn’t going ahead. Switch their access back on to start again.");
  const how = str(f, "how", 60);
  const on = str(f, "on", 10);
  if (!(check.ways as readonly string[]).includes(how)) return refuse("Please choose one of the options.");
  if (!isDate(on) || on > dayKey() || on < "1990-01-01") return refuse("Please add a date that isn’t in the future.");
  let until: string | undefined;
  if (check.key === "work") {
    if (!["yes", "no"].includes(str(f, "limited", 5))) return refuse("Please say whether their right to work has an end date.");
    if (str(f, "limited", 5) === "yes") {
      until = str(f, "until", 10);
      if (!isDate(until) || until < dayKey()) return refuse("Please add the last day they can work. It can’t be in the past.");
    }
  }
  if (f.get("confirm") !== "on") return refuse("Please tick the box to confirm.");
  const record: VetRecord = { how, on, note: cleanMultiline(f.get("note"), 500), by: c.me.name, at: now(), ...(until ? { until } : {}) };
  const saved = await changeVetting(c.v, { checks: { ...c.v.checks, [check.key]: record }, ...(check.key === "work" ? { work_until: until ?? null, warned: null } : {}) }, c.me, `${c.v.checks[check.key] ? "Checked again" : "Checked"}: ${check.title} (${how}${until ? `, until ${longDay(until)} ${until.slice(0, 4)}` : ""})`);
  if (!saved) return refuse(changed);
  await showChecks(c.u.id, await vettingOf(c.u.id));
  refresh();
  return { ok: true, message: "Check saved" };
}

export async function undoCheck(id: string, key: string): Promise<Result> {
  const c = await open(id);
  const check = vetChecks.find((x) => x.key === key);
  if (!c || !check) return refuse(gone);
  if (c.v.status === "approved") return refuse("Pause their approval first.");
  const checks = { ...c.v.checks };
  delete checks[check.key];
  if (!(await changeVetting(c.v, { checks, ...(check.key === "work" ? { work_until: null, warned: null } : {}) }, c.me, `Took back: ${check.title}`))) return refuse(changed);
  await showChecks(c.u.id, await vettingOf(c.u.id));
  refresh();
  return { ok: true, message: "Taken back" };
}

export async function approveVisitor(id: string): Promise<Result> {
  const c = await open(id);
  if (!c) return refuse(gone);
  if (!c.u.active) return refuse("Switch their access back on first.");
  if (c.v.status === "approved") return refuse(`${c.first} is already approved.`);
  if (c.v.status === "declined") return refuse("This person isn’t going ahead.");
  const missing = missingChecks(c.v);
  if (missing.length) return refuse(`Still to do: ${missing.map((m) => m.title).join(", ")}.`);
  if (c.v.work_until && c.v.work_until < dayKey()) return refuse("Their right to work has run out. Please check it again.");
  const photo = c.v.details.id_photo;
  if (!(await changeVetting(c.v, { status: "approved", ask: "", details: tidyDetails(c.v.details) }, c.me, "Approved"))) return refuse(changed);
  await deletePhotos([photo]);
  await notify([c.u.id], (t) => ({ title: t("You’re approved. Welcome to the team"), body: t("All your checks are complete. You can see and take visits now."), url: "/connect", icon: "halo", email: "quiet" }));
  refresh();
  return { ok: true, message: `${c.first} can be given visits now` };
}

/** Sends them back to their form with a note about what to fix. */
export async function askAgain(id: string, f: FormData): Promise<Result> {
  const c = await open(id);
  if (!c) return refuse(gone);
  if (c.v.status !== "sent") return refuse("They haven’t sent their details yet.");
  const ask = cleanMultiline(f.get("ask"), 400);
  if (ask.length < 5) return refuse("Please say what they need to change.");
  if (!(await changeVetting(c.v, { status: "collecting", ask }, c.me, "Asked them to change something"))) return refuse(changed);
  await notify([c.u.id], (t) => ({ title: t("We need one more thing from you"), body: t("Please open the app and have another look at your details."), url: "/connect/checks", icon: "pencil", email: "quiet" }));
  refresh();
  return { ok: true, message: `We’ve asked ${c.first}` };
}

/** Stops an approved visitor being given visits, for example while the office looks into something. */
export async function pauseApproval(id: string): Promise<Result> {
  const c = await open(id);
  if (!c) return refuse(gone);
  if (c.v.status !== "approved") return refuse(`${c.first} isn’t approved.`);
  const busy = await stillBusy(c.u);
  if (busy) return refuse(busy);
  if (!(await changeVetting(c.v, { status: "sent" }, c.me, "Approval paused"))) return refuse(changed);
  refresh();
  return { ok: true, message: "Approval paused" };
}

export async function declineVisitor(id: string): Promise<Result> {
  const c = await open(id);
  if (!c) return refuse(gone);
  if (c.v.status === "approved") return refuse("Pause their approval first.");
  const problem = await switchAccess(c.u, false);
  if (problem) return refuse(problem);
  const photo = c.v.details.id_photo;
  if (!(await changeVetting(c.v, { status: "declined", details: {}, ask: "" }, c.me, "Not going ahead. Their details were deleted"))) return refuse(changed);
  await deletePhotos([photo]);
  refresh();
  return { ok: true, message: "Saved. They’ve been signed out and their details deleted." };
}
