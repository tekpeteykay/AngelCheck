import "server-only";
import { ignoreMissingApp } from "../db";
import { say } from "../i18n/translate";
import { cameras, cameraSettings, now, people, series, visits, type AppUser, type Camera, type CameraCheck, type Person, type Series, type Visit } from "./store";
import { dayKey, longDay } from "./time";

/**
 * Body cameras: who wanted one, what the person said at the door, when it was on, and questions about the recording.
 * The app never holds or controls the video. "On" means the visitor said so, not that the camera did.
 * Everything here is hidden until the office switches cameras on (the Body cameras page).
 * A family can ask for a camera, but no visitor is told to bring one until the office has done a risk assessment
 * for that person's home and said yes. The office can also suggest one, with the same assessment.
 */

const blank = (c: Pick<Camera, "id" | "person_id"> & Partial<Camera>): Camera => ({ visit_id: null, series_id: null, wanted: false, said: null, said_at: null, spans: [], camera: "", worn_by: null, delete_on: null, deleted_at: null, asks: [], log: [], rev: 1, created_at: now(), ...c });

const rowsFor = async (ids: string[]) => (await cameras.list({ in: { id: ids } }).catch(ignoreMissingApp)) ?? [];

/** What is known about one visit. A visit without its own answer follows its regular visits. */
export async function cameraOf(v: Pick<Visit, "id" | "person_id" | "series_id">): Promise<Camera> {
  const rows = await rowsFor([v.id, ...(v.series_id ? [v.series_id] : [])]);
  return rows.find((r) => r.id === v.id) ?? blank({ id: v.id, person_id: v.person_id, visit_id: v.id, wanted: rows.some((r) => r.wanted), rev: 0 });
}

// ---------- the office's risk assessment ----------
/** The newest risk assessment for each of these people. */
export async function cameraChecks(personIds: string[]): Promise<Map<string, CameraCheck>> {
  return new Map((await rowsFor([...new Set(personIds)])).flatMap((r) => (r.assessed ? [[r.id, r.assessed]] : [])));
}
export type CheckState = "ok" | "waiting" | "no";
/** An assessment that has run out has to be done again. */
export const checkState = (c: CameraCheck | undefined): CheckState => (!c || c.until < dayKey() ? "waiting" : c.ok ? "ok" : "no");
export const cameraCheckOf = async (personId: string) => (await cameraChecks([personId])).get(personId);

export async function saveCheck(personId: string, check: CameraCheck): Promise<string | null> {
  return changeRow(() => cameraRow(personId), check.by, () => ({ patch: { assessed: check }, what: `Risk assessment: ${check.ok ? `yes to a camera, until ${longDay(`${check.until}T12:00:00Z`)}` : "no camera"}` }));
}
const cameraRow = async (personId: string) => (await cameras.get(personId)) ?? blank({ id: personId, person_id: personId, rev: 0 });
/** The history of someone's assessments. */
export const checkHistory = async (personId: string) => (await rowsFor([personId]))[0]?.log ?? [];

/** People with a visit ahead that wants a camera, and no up-to-date risk assessment. */
export async function peopleToAssess(): Promise<Pick<Person, "id" | "name">[]> {
  if (!(await cameraSettings()).on) return [];
  const ahead = await visits.list({ in: { status: ["requested", "confirmed", "on_way", "arrived"] }, gte: { starts_at: new Date(Date.now() - 12 * 3600_000).toISOString() } });
  const asked = await askedFor(ahead);
  const ids = [...new Set(ahead.filter((v) => asked.has(v.id)).map((v) => v.person_id))];
  const checks = await cameraChecks(ids);
  return people.list({ in: { id: ids.filter((id) => checkState(checks.get(id)) === "waiting") }, eq: { archived: false }, order: ["name", "asc"] });
}

/** Which of these visits a visitor should bring a camera to: asked for, and the office has said yes for that home. */
export async function wantingCamera(list: Pick<Visit, "id" | "series_id" | "person_id">[]): Promise<Set<string>> {
  const asked = await askedFor(list);
  if (!asked.size) return asked;
  const checks = await cameraChecks(list.map((v) => v.person_id));
  return new Set(list.filter((v) => asked.has(v.id) && checkState(checks.get(v.person_id)) === "ok").map((v) => v.id));
}

/** Which of these visits the family asked for a camera at. Empty while cameras are switched off. */
export async function askedFor(list: Pick<Visit, "id" | "series_id">[]): Promise<Set<string>> {
  if (!list.length || !(await cameraSettings()).on) return new Set();
  const rows = await rowsFor([...new Set(list.flatMap((v) => [v.id, ...(v.series_id ? [v.series_id] : [])]))]);
  const wish = new Map(rows.map((r) => [r.id, r.wanted]));
  return new Set(list.filter((v) => wish.get(v.id) ?? (v.series_id && wish.get(v.series_id))).map((v) => v.id));
}

export const isOn = (c: Pick<Camera, "spans">) => !!c.spans.at(-1) && !c.spans.at(-1)!.off;
export const closeSpans = (c: Camera): Camera["spans"] => c.spans.map((s) => (s.off ? s : { ...s, off: now() }));
export const openAsks = (c: Camera) => c.asks.filter((a) => !a.replied_at);

/**
 * Changes one visit's record and adds a line to its history. `change` gets the newest version, and may refuse with
 * a sentence for the screen. Tried again if someone else changed it at the same moment, so nothing is lost.
 */
export async function changeCamera(v: Pick<Visit, "id" | "person_id" | "series_id">, by: Pick<AppUser, "name">, change: (c: Camera) => { patch: Partial<Camera>; what: string } | string): Promise<string | null> {
  return changeRow(() => cameraOf(v), by.name, change);
}
async function changeRow(from: () => Promise<Camera>, by: string, change: (c: Camera) => { patch: Partial<Camera>; what: string } | string): Promise<string | null> {
  for (let i = 0; i < 4; i++) {
    const old = await from();
    const r = change(old);
    if (typeof r === "string") return r;
    const next = { ...r.patch, rev: old.rev + 1, log: [...old.log, { at: now(), by, what: r.what }] };
    if (old.rev > 0) {
      if (await cameras.update(old.id, next, { eq: { rev: old.rev } })) return null;
      continue;
    }
    try {
      await cameras.insert({ ...old, ...next });
      return null;
    } catch (e) {
      if (!(await cameras.get(old.id))) throw e; // not a clash with someone else, so a real problem
    }
  }
  return say("Someone else just changed this. Please try again.");
}

/** Keeps the answer given while booking. Returns whether a camera is wanted. A booking never fails because of this. */
export async function wishAtBooking(wanted: boolean | undefined, to: Pick<Visit, "id" | "person_id"> | Pick<Series, "id" | "person_id">, by: AppUser, regular = false): Promise<boolean> {
  if (wanted !== true) return false;
  try {
    if (!(await cameraSettings()).on) return false;
    await cameras.insert(blank({ id: to.id, person_id: to.person_id, ...(regular ? { series_id: to.id } : { visit_id: to.id }), wanted: true, log: [{ at: now(), by: by.name, what: "Asked for a camera when booking" }] }));
    return true;
  } catch (e) {
    console.error("[connect] camera wish not saved", e);
    return false;
  }
}

/** The choice for all of someone's regular visits, including ones not in the diary yet. */
export async function wishForSeries(seriesId: string, wanted: boolean, by: Pick<AppUser, "name">) {
  const s = await series.get(seriesId);
  if (!s) return;
  const line = { at: now(), by: by.name, what: wanted ? "Asked for a camera at all regular visits" : "Asked for no camera at regular visits" };
  const old = await cameras.get(seriesId);
  if (old) await cameras.update(seriesId, { wanted, rev: old.rev + 1, log: [...old.log, line] });
  else await cameras.put(blank({ id: seriesId, person_id: s.person_id, series_id: seriesId, wanted, log: [line] }));
}

/** The visit is over, so the camera is too. Finishing a visit must never fail because of this. */
export async function cameraIsOff(visitId: string, by: AppUser) {
  try {
    const c = await cameras.get(visitId);
    if (c && isOn(c)) await changeCamera({ id: visitId, person_id: c.person_id, series_id: null }, by, (x) => ({ patch: { spans: closeSpans(x) }, what: "Camera off, visit ended" }));
  } catch (e) {
    ignoreMissingApp(e);
  }
}

/** Every recording that still exists, soonest to be deleted first. */
export async function recordings(): Promise<Camera[]> {
  // Rows without a deletion date were never recorded, and come last.
  return ((await cameras.list({ eq: { deleted_at: null }, order: ["delete_on", "asc"] }).catch(ignoreMissingApp)) ?? []).filter((c) => c.spans.length);
}
/** What the office needs to do: answer questions, and delete recordings whose day has come and that nobody is asking about. */
export async function cameraJobs(list?: Camera[]) {
  const all = list ?? (await recordings());
  const today = dayKey();
  return { asked: all.filter((c) => openAsks(c).length), due: all.filter((c) => !openAsks(c).length && !isOn(c) && c.delete_on! <= today) };
}

/** A request to see a recording must be answered within one calendar month. */
export function answerBy(at: string) {
  const [y, m, d] = dayKey(at).split("-").map(Number);
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(d, last), 12)).toISOString().slice(0, 10);
}

/** What a family may know: that it was on and when. Never which camera, the office's history, or someone else's question. */
export type FamilyCamera = { wanted: boolean; said: Camera["said"]; on: boolean; spans: Camera["spans"]; deleteOn: string | null; deleted: boolean; asks: Camera["asks"]; /** Where our own check of the home has got to. */ check: CheckState };
export const familyView = (c: Camera, me: AppUser, check: CheckState): FamilyCamera => ({ check, wanted: c.wanted, said: c.said, on: isOn(c), spans: c.spans, deleteOn: c.delete_on, deleted: !!c.deleted_at, asks: c.asks.filter((a) => a.by === me.id) });
