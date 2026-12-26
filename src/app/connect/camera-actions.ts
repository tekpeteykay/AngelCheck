"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/app/auth";
import { askedFor, cameraCheckOf, cameraOf, changeCamera, checkState, closeSpans, isOn, openAsks, saveCheck, wishForSeries } from "@/lib/app/camera";
import { notify, notifyOffice } from "@/lib/app/notify";
import { cameras, cameraSettings, now, people, saveCameraSettings, visits } from "@/lib/app/store";
import { addDays, dayKey, friendlyTime, longDay } from "@/lib/app/time";
import { followers, visitFor } from "@/lib/app/visits";
import { cameraKeep, cameraReady, cameraWhy, checkMonths, checkTicks, checkWhy, firstName, openStatuses } from "@/lib/app/words";
import { ignoreMissingApp } from "@/lib/db";
import { say, type Vars } from "@/lib/i18n/translate";
import { rateLimited } from "@/lib/spam";
import { clean, cleanMultiline } from "@/lib/validation";
import type { Result } from "./actions";

// The body camera buttons. As in actions.ts, each one checks who is asking and what they may touch.

const no = (error: string) => ({ ok: false as const, error });
/** The office's screens are always in English, so these words aren't translated. */
const refuse = no;
const refresh = () => revalidatePath("/connect", "layout");
const url = (id: string) => `/connect/visits/${id}`;
const NOT_YET = say("The office hasn’t said yes to a camera at this home. Please keep it off.");
const OFF = say("Body cameras are switched off at the moment.");

// ---------- the family's choice ----------
/** `all` also changes the rest of someone's regular visits. */
export async function chooseCamera(id: string, wanted: boolean, all = false): Promise<Result> {
  const me = await requireUser("client", "office");
  const found = await visitFor(me, clean(id, 40));
  if (!found?.access.canBook) return no("You can’t change this visit.");
  const { visit: v, access } = found;
  if (!openStatuses.includes(v.status)) return no("This visit is over, so the camera can’t be changed.");
  const want = wanted === true;
  if (want && !(await cameraSettings()).on) return no(OFF);
  const before = await cameraOf(v);
  // Until the office has done its risk assessment, the visitor isn't told to bring one.
  const state = checkState(await cameraCheckOf(v.person_id));
  const problem = await changeCamera(v, me, (c) => ({ patch: { wanted: want, ...(want || isOn(c) ? {} : { said: null }) }, what: want ? "Asked for a camera" : "Asked for no camera" }));
  if (problem) return no(problem);
  const who = firstName(access.person.name);
  const team = new Set(v.staff_id ? [v.staff_id] : []);
  if (all === true && v.series_id) {
    await wishForSeries(v.series_id, want, me);
    // Visits that already had an answer of their own follow the new one too.
    const rest = (await visits.list({ eq: { series_id: v.series_id }, in: { status: ["requested", "confirmed"] }, gte: { starts_at: now() } })).filter((x) => x.id !== v.id);
    const own = await cameras.list({ in: { id: rest.map((x) => x.id) } });
    for (const x of rest) {
      if (own.some((c) => c.id === x.id && c.wanted !== want)) await changeCamera(x, me, () => ({ patch: { wanted: want }, what: want ? "Asked for a camera" : "Asked for no camera" }));
      if (x.staff_id) team.add(x.staff_id);
    }
  }
  if (!want && isOn(before)) await notify([v.staff_id], (t) => ({ title: t("Please turn the camera off now"), body: t("{name}’s family has asked for no camera.", { name: who }), url: url(v.id), icon: "camera", tag: v.id }));
  else if (want && state === "waiting") {
    if (me.role === "client") await notifyOffice({ title: "Body camera: check needed", body: `${access.person.name}’s family would like a camera. Please do the risk assessment.`, url: `/connect/cameras/check/${v.person_id}`, icon: "camera", email: "daily", visitAt: v.starts_at });
  } else if (state === "ok" && (before.wanted !== want || all))
    await notify([...team], (t) => {
      const when = friendlyTime(v.starts_at, t);
      const body = [all && v.series_id ? t("{when}, and the regular visits after it.", { when }) : `${when}.`, want ? t("Ask {name} at the door before you turn it on.", { name: who }) : ""];
      return { title: want ? t("Camera wanted: {name}", { name: who }) : t("No camera now: {name}", { name: who }), body: body.filter(Boolean).join(" "), url: url(v.id), icon: "camera" };
    });
  refresh();
  return { ok: true, message: !want ? say("No camera") : state === "ok" ? say("Camera added") : state === "no" ? say("We looked into this before, and a camera isn’t right for this home. Please message us to talk about it.") : say("Thank you. We’ll check it’s right for the home first.") };
}

/** A family asks about a recording. The office answers in the app, within a month. */
export async function askRecording(id: string, raw: string): Promise<Result> {
  const me = await requireUser("client");
  const found = await visitFor(me, clean(id, 40));
  if (!found) return no("We couldn’t find that visit.");
  const note = cleanMultiline(raw, 600);
  if (note.length < 5) return no("Please tell us what you’d like to know.");
  if (await rateLimited(me.id, 10, 86400_000, "app-camera-ask")) return no("That’s a lot of questions today. Please send our team a message.");
  const problem = await changeCamera(found.visit, me, (c) => {
    if (!c.spans.length) return say("There’s no recording of this visit.");
    if (c.deleted_at) return say("This recording has been deleted.");
    if (openAsks(c).some((a) => a.by === me.id)) return say("We already have your question. We’ll answer it here.");
    return { patch: { asks: [...c.asks, { at: now(), by: me.id, note }] }, what: "Asked about the recording" };
  });
  if (problem) return no(problem);
  await notifyOffice({ title: "A question about a recording", body: `${me.name} asked about ${found.access.person.name}’s visit, ${friendlyTime(found.visit.starts_at)}. Please don’t delete the recording until you’ve answered.`, url: url(found.visit.id), icon: "camera", email: "yes" });
  refresh();
  return { ok: true, message: say("Sent. We’ll answer you here.") };
}

// ---------- the visitor ----------
async function atTheVisit(id: string) {
  const me = await requireUser("staff");
  const found = await visitFor(me, clean(id, 40));
  return found?.visit.status === "arrived" ? { me, v: found.visit, person: found.access.person } : null;
}

/** What the person being visited said. Their no always wins, whatever the family chose. */
export async function cameraAnswer(id: string, yes: boolean, rawCamera = ""): Promise<Result> {
  const c = await atTheVisit(id);
  if (!c) return no("You can do this once you’ve arrived.");
  const s = await cameraSettings();
  const camera = clean(rawCamera, 40);
  const agreed = yes === true;
  if (agreed && !s.on) return no(OFF);
  if (agreed && checkState(await cameraCheckOf(c.v.person_id)) !== "ok") return no(NOT_YET);
  if (agreed && !s.cameras.includes(camera)) return no("Please choose which camera you’re wearing.");
  let news = false;
  let vars: Vars | undefined;
  const problem = await changeCamera(c.v, c.me, (x) => {
    if (agreed && !x.wanted) return say("The family has asked for no camera. Please keep it off.");
    if (agreed && isOn(x)) return say("The camera is already on.");
    // A different camera would lose track of the first one's recording.
    if (agreed && x.spans.length && x.camera !== camera) {
      vars = { camera: x.camera };
      return say("Please use {camera}, the camera you started with.");
    }
    news = !agreed && x.said !== "no";
    return agreed
      ? { patch: { said: "yes", said_at: now(), spans: [...x.spans, { on: now(), off: null }], camera, worn_by: c.me.id, delete_on: [addDays(dayKey(), s.keepDays), x.delete_on ?? ""].sort().at(-1)! }, what: `They said yes. ${camera} on` }
      : { patch: { said: "no", said_at: now(), spans: closeSpans(x) }, what: "They said no. Camera off" };
  });
  if (problem) return { ok: false, error: problem, vars };
  if (news) await notify(await followers(c.person), (t) => ({ title: t("No camera at {name}’s visit", { name: firstName(c.person.name) }), body: t("We asked at the visit, and the answer was no. The visit carries on as normal."), url: url(c.v.id), icon: "camera" }));
  refresh();
  return { ok: true, message: agreed ? say("Camera on") : say("Camera off") };
}

/** Off for a private moment, and on again. Turning it off is always allowed. */
export async function cameraPause(id: string, on: boolean): Promise<Result> {
  const c = await atTheVisit(id);
  if (!c) return no("You can do this during the visit.");
  const back = on === true;
  if (back && !(await cameraSettings()).on) return no(OFF);
  if (back && checkState(await cameraCheckOf(c.v.person_id)) !== "ok") return no(NOT_YET);
  const problem = await changeCamera(c.v, c.me, (x) => {
    // Turned off because the family changed their mind: if they change it back, the visitor asks again.
    if (!back) return { patch: { spans: closeSpans(x), ...(x.wanted ? {} : { said: null }) }, what: "Camera off" };
    if (!x.wanted || x.said !== "yes") return say("Please ask again before you turn it on.");
    if (isOn(x)) return say("The camera is already on.");
    return { patch: { spans: [...x.spans, { on: now(), off: null }] }, what: "Camera on again" };
  });
  if (problem) return no(problem);
  refresh();
  return { ok: true, message: back ? say("Camera on") : say("Camera off") };
}

// ---------- the office ----------
/** The risk assessment for one person's home. It covers all their visits until it runs out. */
export async function assessCamera(personId: string, ok: boolean, a: { why: string[]; ticks: string[]; note: string; months: number }): Promise<Result> {
  const me = await requireUser("office");
  const person = await people.get(clean(personId, 40));
  if (!person) return refuse("We couldn’t find that person.");
  const yes = ok === true;
  const why = checkWhy.filter((w) => Array.isArray(a.why) && a.why.includes(w));
  const note = cleanMultiline(a.note, 1000);
  if (!why.length) return refuse("Please choose why a camera was asked for.");
  if (note.length < 10) return refuse("Please write a sentence or two about what you decided and why.");
  if (yes && !checkTicks.every((x) => Array.isArray(a.ticks) && a.ticks.includes(x.key))) return refuse("Please tick everything on the list before you say yes.");
  if (!checkMonths.includes(a.months)) return refuse("Please choose when to look at it again.");
  const problem = await saveCheck(person.id, { ok: yes, why, note, by: me.name, at: now(), until: addDays(dayKey(), Math.round(a.months * 30.4)) });
  if (problem) return refuse(problem);
  // Everyone who has been waiting to hear.
  const first = firstName(person.name);
  const ahead = await visits.list({ eq: { person_id: person.id }, in: { status: openStatuses }, gte: { starts_at: new Date(Date.now() - 12 * 3600_000).toISOString() }, order: ["starts_at", "asc"] });
  const asked = await askedFor(ahead);
  const theirs = ahead.filter((v) => asked.has(v.id));
  if (theirs.length) {
    const to = url(theirs[0].id);
    await notify(await followers(person), (t) => ({ title: yes ? t("Yes to a camera for {name}", { name: first }) : t("No camera for {name}", { name: first }), body: yes ? t("We’ve checked it’s right for their home. The visitor will still ask at the door each time.") : t("We looked into it, and a camera isn’t right for this home. Please message us if you’d like to talk about it."), url: to, icon: "camera", email: "quiet" }));
    for (const v of theirs) if (v.staff_id) {
      if (yes) await notify([v.staff_id], (t) => ({ title: t("Camera wanted: {name}", { name: first }), body: `${friendlyTime(v.starts_at, t)}. ${t("Ask {name} at the door before you turn it on.", { name: first })}`, url: url(v.id), icon: "camera" }));
      else if (isOn(await cameraOf(v))) await notify([v.staff_id], (t) => ({ title: t("Please turn the camera off now"), body: t("There should be no camera at this visit."), url: url(v.id), icon: "camera", tag: v.id }));
    }
  }
  refresh();
  return { ok: true, go: "/connect/cameras", swap: true, message: yes ? "Saved. The visitor will be asked to bring a camera" : "Saved. No camera will be used" };
}

async function recorded(id: string) {
  const me = await requireUser("office");
  const found = await visitFor(me, clean(id, 40));
  return found ? { me, v: found.visit, person: found.access.person } : null;
}
const NONE = "There’s no recording of this visit.";
const GONE = "This recording has already been deleted.";

export async function answerAsk(id: string, at: string, raw: string): Promise<Result> {
  const c = await recorded(id);
  if (!c) return refuse(NONE);
  const reply = cleanMultiline(raw, 1000);
  if (reply.length < 5) return refuse("Please write a sentence or two.");
  let to = "";
  const problem = await changeCamera(c.v, c.me, (x) => {
    const ask = x.asks.find((a) => a.at === at);
    if (!ask || ask.replied_at) return "This has already been answered.";
    to = ask.by;
    return { patch: { asks: x.asks.map((a) => (a === ask ? { ...a, reply, replied_at: now() } : a)) }, what: "Answered a question about the recording" };
  });
  if (problem) return refuse(problem);
  await notify([to], (t) => ({ title: t("We’ve answered your question"), body: t("About the recording of {name}’s visit.", { name: firstName(c.person.name) }), url: url(c.v.id), icon: "camera", email: "quiet" }));
  refresh();
  return { ok: true, message: "Answer sent" };
}

/** Writes down who is opening the camera system and why, then hands over the link. */
export async function openRecording(id: string, why: string): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  const c = await recorded(id);
  if (!c) return refuse(NONE);
  if (!cameraWhy.includes(why)) return refuse("Please choose a reason.");
  const problem = await changeCamera(c.v, c.me, (x) => (!x.spans.length ? NONE : x.deleted_at ? GONE : { patch: {}, what: `Opened the camera system: ${why.toLowerCase()}` }));
  if (problem) return refuse(problem);
  refresh();
  return { ok: true, url: (await cameraSettings()).url };
}

export async function recordingDeleted(id: string): Promise<Result> {
  const c = await recorded(id);
  if (!c) return refuse(NONE);
  const problem = await changeCamera(c.v, c.me, (x) => {
    if (!x.spans.length) return NONE;
    if (x.deleted_at) return GONE;
    if (isOn(x)) return "The camera is still on.";
    if (openAsks(x).length) return "Please answer the family’s question first.";
    return { patch: { deleted_at: now() }, what: "Marked the recording as deleted" };
  });
  if (problem) return refuse(problem);
  refresh();
  return { ok: true, message: "Marked as deleted" };
}

export async function keepLonger(id: string, days: number, rawWhy: string): Promise<Result> {
  const c = await recorded(id);
  if (!c) return refuse(NONE);
  const why = clean(rawWhy, 200);
  if (!cameraKeep.includes(days)) return refuse("Please choose how long.");
  if (why.length < 5) return refuse("Please say why it’s needed.");
  const until = addDays(dayKey(), days);
  const problem = await changeCamera(c.v, c.me, (x) => (!x.spans.length ? NONE : x.deleted_at ? GONE : until <= x.delete_on! ? `It’s already kept until ${longDay(x.delete_on!)}.` : { patch: { delete_on: until }, what: `Keeping it until ${longDay(until)}: ${why}` }));
  if (problem) return refuse(problem);
  refresh();
  return { ok: true, message: "New date saved" };
}

export async function saveCameras(f: FormData): Promise<Result> {
  await requireUser("office");
  const s = await cameraSettings();
  const list = [...new Set(String(f.get("cameras") ?? "").split(/[\n,]/).map((x) => clean(x, 40)).filter(Boolean))].slice(0, 60);
  const link = clean(f.get("url"), 300);
  const keepDays = Number(f.get("keepDays"));
  if (link && !(URL.canParse(link) && new URL(link).protocol === "https:")) return refuse("The link should start with https://");
  if (!cameraKeep.includes(keepDays)) return refuse("Please choose how long to keep recordings.");
  if (s.on && !list.length) return refuse("Please keep at least one camera, or switch cameras off first.");
  await saveCameraSettings({ ...s, cameras: list, url: link, keepDays });
  refresh();
  return { ok: true, message: "Saved" };
}

/** The walk-through with made-up people. Families and visitors never see it, and it doesn't switch cameras on. */
export async function showCameraDemo(on: boolean): Promise<Result> {
  await requireUser("office");
  await saveCameraSettings({ ...(await cameraSettings()), demo: on === true });
  refresh();
  return { ok: true, message: on === true ? "The demo is showing" : "The demo is hidden" };
}

/** Switching on needs every item ticked. Switching off hides the choice at once, and keeps what was recorded. */
export async function switchCameras(on: boolean, ticks: string[] = []): Promise<Result> {
  const me = await requireUser("office");
  const s = await cameraSettings();
  if (on !== true) {
    await saveCameraSettings({ ...s, on: false });
    refresh();
    return { ok: true, message: "Cameras are switched off" };
  }
  if (!cameraReady.every((r) => Array.isArray(ticks) && ticks.includes(r.key))) return refuse("Please tick everything on the list first.");
  if (!s.cameras.length) return refuse("Please add your cameras first.");
  // Without its table (migration 0013) nothing could be saved.
  if (!(await cameras.list({ limit: 1 }).catch(ignoreMissingApp))) return refuse("This isn’t set up yet. The database needs its camera update first.");
  await saveCameraSettings({ ...s, on: true, ready: { by: me.name, at: now() } });
  refresh();
  return { ok: true, message: "Cameras are switched on" };
}
