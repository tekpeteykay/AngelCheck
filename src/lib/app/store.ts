import "server-only";
import crypto from "crypto";
import { promises as fs } from "fs";
import path from "path";
import * as webpush from "web-push";
import { ignoreMissingApp, liveWithoutDatabase, NO_DB_MESSAGE, sb } from "../db";
import type { Lang } from "../i18n/config";
import type { VetKey, VisitStatus } from "./words";

/**
 * Data for AngelCheck Connect (the app at /connect). Like the website's data layer, it uses Supabase
 * when the keys are set and a JSON file in .data/ on a developer's computer.
 */

/** `org` is someone at an organisation that refers people to us. They have their own screens (/connect/org) and can open no others. */
export type Role = "client" | "staff" | "office" | "org";
export type Profile = {
  about?: string;
  interests?: string[];
  languages?: string[];
  /** Ticked by the office only. */
  checks?: string[];
  /** Weekdays the visitor works: 1 = Monday … 7 = Sunday. */
  days?: number[];
};
export type AppUser = {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  role: Role;
  /** Only for role `org`: the organisation they belong to. */
  org_id?: string | null;
  photo: string | null;
  profile: Profile;
  prefs: {
    /** The language they chose in the app. */
    lang?: Lang;
    /** The language their phone last showed the app in, for messages to people who never chose one. */
    shown?: Lang;
    push?: boolean;
    email?: boolean;
    /** Runs visits in the app without a website login. Only an owner can set this, in Admin > Team. */
    office?: boolean;
    /** A join link that hasn't been used yet. */
    invite?: { key: string; by: string; until: string };
    /** Tips of the first-time guide they have seen (lib/app/guide.ts). */
    guide?: string[];
  };
  active: boolean;
  session_version: number;
  created_at: string;
  last_seen_at: string | null;
};
export type Person = {
  id: string;
  /** The client who added them. Empty for someone an organisation referred. */
  owner_id: string | null;
  name: string;
  relationship: string;
  photo: string | null;
  phone: string | null;
  address_line: string;
  town: string;
  postcode: string;
  lat: number | null;
  lng: number | null;
  likes: string;
  good_to_know: string;
  entry_notes: string;
  emergency_name: string;
  emergency_phone: string;
  archived: boolean;
  created_at: string;
};
export type Family = { id: string; person_id: string; email: string; name: string; can_book: boolean; created_at: string };
export type Series = {
  id: string;
  person_id: string;
  booked_by: string | null;
  plan_id: string;
  pay_token: string;
  days: number[];
  time: string;
  every_weeks: number;
  starts_on: string;
  minutes: number;
  want_staff_id: string | null;
  tasks: string[];
  ask: string;
  paused: boolean;
  filled_to: string | null;
  created_at: string;
};
export type Task = { label: string; done_at: string | null };
export type VisitUpdate = {
  mood: string;
  note: string;
  photos: string[];
  /** For the office only. Never sent to the family. */
  private_note: string;
  concern: boolean;
  /** The visitor's own words, kept when the office changed them before sharing. For the office only. */
  original?: { mood: string; note: string };
  edited?: { by: string; at: string };
  /** The office closed the visit, because the visitor never did. Then there are no words for the family, and `private_note` is the office's. */
  closed?: { by: string; at: string };
};
export type Visit = {
  id: string;
  ref: string;
  person_id: string;
  booked_by: string | null;
  staff_id: string | null;
  want_staff_id: string | null;
  series_id: string | null;
  plan_id: string | null;
  pay_token: string | null;
  minutes: number;
  starts_at: string;
  status: VisitStatus;
  eta_minutes: number | null;
  tasks: Task[];
  ask: string;
  times: Partial<Record<VisitStatus, string>>;
  place: { near: boolean; metres: number } | null;
  update: VisitUpdate | null;
  update_ok_at: string | null;
  rating: number | null;
  rating_note: string | null;
  cancel_reason: string | null;
  reminded_at: string | null;
  /** The organisation that pays for it, and the price in pence when it was booked. Missing on all other visits. */
  org_id?: string | null;
  org_price?: number | null;
  /** Set when the visitor says they're running late. Missing until migration 0017 has been run. */
  delay?: Delay | null;
  created_at: string;
};
/** `due` is when they now expect to arrive. The reason and note are for the office only. */
export type Delay = { at: string; due: string; reason: string; note: string };
/** Something a visitor added after the visit had finished. */
export type VisitNote = { id: string; visit_id: string; user_id: string | null; text: string; private: boolean; concern: boolean; original: string | null; ok_by: string | null; ok_at: string | null; created_at: string };
/** A visitor saying they can take a visit that has nobody yet. */
export type Offer = { id: string; visit_id: string; user_id: string; created_at: string };
/** One tap on the heart: a family member thanking the visitor for a visit. */
export type Thanks = { id: string; visit_id: string; user_id: string; staff_id: string; created_at: string };
export type Message = { id: string; person_id: string; from_id: string | null; text: string; created_at: string };
export type Read = { id: string; user_id: string; person_id: string; read_at: string };
export type Notice = { id: string; user_id: string; title: string; body: string; url: string; icon: string; read_at: string | null; /** Missing until migration 0015 has been run. */ archived_at?: string | null; created_at: string };
export type Push = { id: string; user_id: string; endpoint: string; p256dh: string; auth: string; created_at: string };
export type Code = { id: string; code_hash: string; tries: number; expires_at: string };

/** `on` is the day it was done, or the date on the certificate. */
export type VetRecord = { how: string; on: string; until?: string; note: string; by: string; at: string };
export type VetDetails = {
  legal_name?: string;
  birth?: string;
  address?: string;
  postcode?: string;
  id_photo?: string;
  work_route?: string;
  share_code?: string;
  dbs?: string;
  referees?: { name: string; how: string; contact: string }[];
  sent_at?: string;
  /** Where their postcode is, looked up once they're approved. Empty when nobody knows. */
  spot?: { lat: number; lng: number } | null;
};
export type Vetting = {
  id: string;
  status: "collecting" | "sent" | "approved" | "declined";
  details: VetDetails;
  checks: Partial<Record<VetKey, VetRecord>>;
  log: { at: string; by: string; what: string }[];
  ask: string;
  work_until: string | null;
  warned: number | null;
  rev: number;
  created_at: string;
};

/** `at` also tells one question from another. `reply` is filled in once the office has answered. */
export type CameraAsk = { at: string; by: string; note: string; reply?: string; replied_at?: string };
/** The office's risk assessment, made before a camera is used in someone's home. */
export type CameraCheck = { ok: boolean; why: string[]; note: string; by: string; at: string; until: string };
/** Body camera choices for one visit, or for a set of regular visits (then only `wanted` is used). Never the video.
 *  A row with the person's own id holds only `assessed`, which covers all their visits. */
export type Camera = {
  id: string;
  person_id: string;
  visit_id: string | null;
  series_id: string | null;
  wanted: boolean;
  said: "yes" | "no" | null;
  said_at: string | null;
  spans: { on: string; off: string | null }[];
  camera: string;
  worn_by: string | null;
  delete_on: string | null;
  deleted_at: string | null;
  asks: CameraAsk[];
  log: { at: string; by: string; what: string }[];
  /** Missing until migration 0016 has been run. */
  assessed?: CameraCheck | null;
  rev: number;
  created_at: string;
};

type Line = { at: string; by: string; what: string };
export type OrgSettings = {
  /** How often they get a bill. */
  billing: "week" | "2weeks" | "4weeks" | "month";
  /** The first day of the first bill, when it isn't monthly. */
  billing_from: string;
  /** Pence for a visit of 30, 60, 90 or 120 minutes. */
  rates: Record<string, number>;
  charge_no_answer: boolean;
  po: string;
  /** Where the money comes from. For the office only. */
  funding: "unknown" | "public" | "person" | "other";
  /** Whether they may see how people felt, for those who agreed. */
  wellbeing: boolean;
  /** Someone who won't share their visits: can they still have them? "each" leaves it to the office every time. */
  without_sharing: "yes" | "no" | "each";
  contact_name: string;
  contact_phone: string;
  /** Tell their people when last month's report, or a finished bill, is ready. */
  tell_report: boolean;
  tell_bill: boolean;
};
export type Org = { id: string; name: string; kind: string; active: boolean; settings: OrgSettings; paid: { from: string; to: string; total: number; by: string; at: string }[]; log: Line[]; rev: number; created_at: string };
export type ReferralDetails = { name: string; phone: string; address_line: string; town: string; postcode: string; contact_name: string; contact_phone: string; own_ref: string; group: string; reason: string; wish: string; needs: string };
/** What the person agreed to. `by` is who gave the answer: themselves, or someone allowed to decide for them. */
export type Agreement = { by: "person" | "other"; other: string; asked_by: string; asked_on: string; how: string; share: boolean; wellbeing: boolean };
export type Referral = { id: string; ref: string; org_id: string; person_id: string | null; status: "new" | "accepted" | "declined" | "ended"; details: ReferralDetails; agreement: Agreement; reason: string; log: Line[]; rev: number; created_by: string | null; created_at: string };

/** Something the office must follow up. The history only ever grows. */
export type FollowUp = {
  id: string;
  kind: "concern" | "no_answer" | "help" | "late" | "overdue" | "unassigned";
  visit_id: string | null;
  person_id: string | null;
  /** The person's name, kept only once their own details have been erased. */
  about?: string | null;
  staff_id: string | null;
  note: string;
  status: "open" | "handling" | "closed";
  owner_id: string | null;
  outcome: string[];
  log: { at: string; by: string; what: string }[];
  again_at: string | null;
  closed_at: string | null;
  rev: number;
  created_at: string;
};

type Tables = {
  app_orgs: Org;
  app_referrals: Referral;
  app_followups: FollowUp;
  app_cameras: Camera;
  app_vetting: Vetting;
  app_users: AppUser;
  app_people: Person;
  app_family: Family;
  app_series: Series;
  app_visits: Visit;
  app_visit_notes: VisitNote;
  app_offers: Offer;
  app_thanks: Thanks;
  app_messages: Message;
  app_reads: Read;
  app_notices: Notice;
  app_push: Push;
  app_codes: Code;
};
type Local = { [K in keyof Tables]?: Tables[K][] } & { config?: Record<string, unknown> };

// ---------- local JSON file ----------
const file = path.join(process.cwd(), ".data", "connect.json");
const photoDir = path.join(process.cwd(), ".data", "connect-photos");

async function readLocal(): Promise<Local> {
  try {
    return JSON.parse(await fs.readFile(file, "utf8")) as Local;
  } catch {
    return {};
  }
}
let queue: Promise<unknown> = Promise.resolve();
function changeLocal<R>(fn: (s: Local) => R): Promise<R> {
  if (liveWithoutDatabase()) return Promise.reject(new Error(NO_DB_MESSAGE));
  const run = queue.then(async () => {
    const s = await readLocal();
    const out = fn(s);
    await fs.mkdir(path.dirname(file), { recursive: true });
    // Written beside the real file then swapped in, so a page reading at the same moment never sees half a file.
    await fs.writeFile(`${file}.tmp`, JSON.stringify(s, null, 1));
    await fs.rename(`${file}.tmp`, file);
    return out;
  });
  queue = run.catch(() => {});
  return run;
}
export const localIsEmpty = async () => !(await readLocal()).app_users?.length;
export const fillLocal = (data: Local) => changeLocal((s) => void Object.assign(s, data));

// ---------- one small helper for every table ----------
type Query<T> = {
  eq?: Partial<T>;
  in?: { [K in keyof T]?: T[K][] };
  gte?: { [K in keyof T]?: string };
  lt?: { [K in keyof T]?: string };
  order?: [keyof T & string, "asc" | "desc"];
  limit?: number;
};

// Postgres may write the same moment as "+00:00"; the app always works with the "Z" form.
const tidyTime = <T,>(row: T): T => {
  const r = row as Record<string, unknown>;
  for (const [k, v] of Object.entries(r)) if (typeof v === "string" && /_at$/.test(k) && v.includes("+00")) r[k] = new Date(v).toISOString();
  return row;
};

function table<K extends keyof Tables>(name: K) {
  type T = Tables[K];
  const fits = (r: T, q: Query<T>) => {
    const row = r as Record<string, unknown>;
    return (
      Object.entries(q.eq ?? {}).every(([k, v]) => (row[k] ?? null) === v) &&
      Object.entries(q.in ?? {}).every(([k, v]) => (v as unknown[]).includes(row[k])) &&
      Object.entries(q.gte ?? {}).every(([k, v]) => String(row[k]) >= String(v)) &&
      Object.entries(q.lt ?? {}).every(([k, v]) => String(row[k]) < String(v))
    );
  };
  const rowsOf = (s: Local) => ((s[name] as T[] | undefined) ?? ((s as Record<string, unknown>)[name] = [])) as T[];

  async function list(q: Query<T> = {}): Promise<T[]> {
    if (Object.values(q.in ?? {}).some((v) => !(v as unknown[]).length)) return [];
    const client = sb();
    if (client) {
      let sel = client.from(name).select("*");
      for (const [k, v] of Object.entries(q.eq ?? {})) sel = v === null ? sel.is(k, null) : sel.eq(k, v as string);
      for (const [k, v] of Object.entries(q.in ?? {})) sel = sel.in(k, v as string[]);
      for (const [k, v] of Object.entries(q.gte ?? {})) sel = sel.gte(k, v as string);
      for (const [k, v] of Object.entries(q.lt ?? {})) sel = sel.lt(k, v as string);
      if (q.order) sel = sel.order(q.order[0], { ascending: q.order[1] === "asc" });
      const { data, error } = await sel.limit(q.limit ?? 1000);
      if (error) throw new Error(`${name}: ${error.message}`);
      return ((data ?? []) as T[]).map(tidyTime);
    }
    let rows = ((await readLocal())[name] as T[] | undefined) ?? [];
    rows = rows.filter((r) => fits(r, q));
    if (q.order) {
      const [col, dir] = q.order;
      rows.sort((a, b) => String(a[col]).localeCompare(String(b[col])) * (dir === "asc" ? 1 : -1));
    }
    return rows.slice(0, q.limit ?? 1000);
  }

  return {
    list,
    async get(id: string | null | undefined): Promise<T | null> {
      if (!id) return null;
      // A mistyped address must read as "not found", not as a database error.
      if (!["app_reads", "app_push", "app_codes", "app_offers", "app_thanks", "app_followups"].includes(name) && !/^[0-9a-f-]{36}$/i.test(id)) return null;
      return (await list({ eq: { id } as Partial<T>, limit: 1 }))[0] ?? null;
    },
    async first(q: Query<T>): Promise<T | null> {
      return (await list({ ...q, limit: 1 }))[0] ?? null;
    },
    async insert(row: T): Promise<T> {
      const client = sb();
      if (client) {
        const { error } = await client.from(name).insert(row as never);
        if (error) throw new Error(`${name}: ${error.message}`);
        return row;
      }
      await changeLocal((s) => void rowsOf(s).push(row));
      return row;
    },
    /** Adds the row, or replaces the one with the same id. */
    async put(row: T): Promise<T> {
      const client = sb();
      if (client) {
        const { error } = await client.from(name).upsert(row as never);
        if (error) throw new Error(`${name}: ${error.message}`);
        return row;
      }
      await changeLocal((s) => {
        const rows = rowsOf(s);
        const i = rows.findIndex((r) => r.id === row.id);
        if (i >= 0) rows[i] = row;
        else rows.push(row);
      });
      return row;
    },
    /** Changes one row. `only` makes it happen just if the row still looks like that; returns whether it did. */
    async update(id: string, patch: Partial<T>, only: Query<T> = {}): Promise<boolean> {
      const client = sb();
      if (client) {
        let sel = client.from(name).update(patch as never).eq("id", id);
        for (const [k, v] of Object.entries(only.eq ?? {})) sel = v === null ? sel.is(k, null) : sel.eq(k, v as string);
        for (const [k, v] of Object.entries(only.in ?? {})) sel = sel.in(k, v as string[]);
        const { data, error } = await sel.select("id");
        if (error) throw new Error(`${name}: ${error.message}`);
        return !!data?.length;
      }
      return changeLocal((s) => {
        const row = rowsOf(s).find((r) => r.id === id && fits(r, only));
        if (row) Object.assign(row, patch);
        return !!row;
      });
    },
    async remove(q: Pick<Query<T>, "in" | "gte"> & { eq: Partial<T> }): Promise<void> {
      if (!Object.keys(q.eq).length && !Object.keys(q.in ?? {}).length) throw new Error(`${name}: say which rows to delete`);
      const client = sb();
      if (client) {
        let sel = client.from(name).delete();
        for (const [k, v] of Object.entries(q.eq)) sel = sel.eq(k, v as string);
        for (const [k, v] of Object.entries(q.in ?? {})) sel = sel.in(k, v as string[]);
        for (const [k, v] of Object.entries(q.gte ?? {})) sel = sel.gte(k, v as string);
        const { error } = await sel;
        if (error) throw new Error(`${name}: ${error.message}`);
        return;
      }
      await changeLocal((s) => void ((s as Record<string, unknown>)[name] = rowsOf(s).filter((r) => !fits(r, q))));
    },
  };
}

export const users = table("app_users");
export const people = table("app_people");
export const family = table("app_family");
export const series = table("app_series");
export const visits = table("app_visits");
export const visitNotes = table("app_visit_notes");
export const offers = table("app_offers");
export const thanks = table("app_thanks");
export const messages = table("app_messages");
export const reads = table("app_reads");
export const notices = table("app_notices");
export const pushes = table("app_push");
export const codes = table("app_codes");
export const vetting = table("app_vetting");
export const cameras = table("app_cameras");
export const followUps = table("app_followups");
export const orgs = table("app_orgs");
export const referrals = table("app_referrals");

export const newId = () => crypto.randomUUID();
export const now = () => new Date().toISOString();

/** Counts one attempt at a sign-in code and returns how many there have been. */
export async function countCodeTry(email: string): Promise<number> {
  const client = sb();
  if (client) {
    const { data, error } = await client.rpc("app_try_code", { p_email: email });
    if (error) throw new Error(error.message);
    return Number(data ?? 99);
  }
  return changeLocal((s) => {
    const c = s.app_codes?.find((x) => x.id === email);
    return c ? ++c.tries : 99;
  });
}

// ---------- settings ----------
async function readConfig<T>(key: string): Promise<T | null> {
  const client = sb();
  if (client) {
    const { data, error } = await client.from("app_config").select("value").eq("key", key).maybeSingle();
    if (error) throw new Error(`app_config: ${error.message}`);
    return (data?.value as T) ?? null;
  }
  return ((await readLocal()).config?.[key] as T) ?? null;
}
async function writeConfig(key: string, value: unknown, keepExisting = false) {
  const client = sb();
  if (client) {
    const { error } = await client.from("app_config").upsert({ key, value, updated_at: now() }, { ignoreDuplicates: keepExisting });
    if (error) throw new Error(`app_config: ${error.message}`);
    return;
  }
  await changeLocal((s) => {
    s.config ??= {};
    if (!keepExisting || s.config[key] === undefined) s.config[key] = value;
  });
}

export type Keys = { session: string; vapidPublic: string; vapidPrivate: string };
let keys: Keys | undefined;
/**
 * The app's own secrets: one signs people in, the other pair lets it send notifications.
 * Made once, on first use, and kept in the locked settings table, so there is nothing to set up in Vercel.
 */
export async function appKeys(): Promise<Keys> {
  if (keys) return keys;
  let k = await readConfig<Keys>("keys");
  if (!k) {
    const v = webpush.generateVAPIDKeys();
    await writeConfig("keys", { session: crypto.randomBytes(32).toString("hex"), vapidPublic: v.publicKey, vapidPrivate: v.privateKey }, true);
    k = await readConfig<Keys>("keys"); // another server may have made them first
  }
  return (keys = k!);
}

/**
 * `checkUpdates`: the office reads each visit update before the family sees it.
 * `officePhone`: the number behind the visitors' "Call the office" button. `alertPhones`: who gets urgent alerts by text.
 */
export type AppSettings = { checkUpdates: boolean; officePhone: string; alertPhones: string[] };
export async function appSettings(): Promise<AppSettings> {
  return { checkUpdates: true, officePhone: "", alertPhones: [], ...(await readConfig<Partial<AppSettings>>("settings")) };
}
export const saveAppSettings = async (s: Partial<AppSettings>) => writeConfig("settings", { ...(await appSettings()), ...s });

/** Body cameras. Off until the office switches them on. `url` is the camera supplier's own system. */
export type CameraSettings = { on: boolean; keepDays: number; url: string; cameras: string[]; ready: { by: string; at: string } | null; /** Shows the office a walk-through with made-up people. It has nothing to do with `on`. */ demo: boolean };
export async function cameraSettings(): Promise<CameraSettings> {
  return { on: false, keepDays: 30, url: "", cameras: [], ready: null, demo: true, ...(await readConfig<Partial<CameraSettings>>("cameras")) };
}
export const saveCameraSettings = (s: CameraSettings) => writeConfig("cameras", s);

/** What the database's timer needs to call the app (migration 0014). `since` is when it was set up. */
export type Watch = { url: string; key: string; since: string };
export const watchSetup = () => readConfig<Watch>("watch");
export const watchRan = () => writeConfig("watch_ran", { at: now() });
/** Sets the timer up on the live site, and says whether it has stopped, so the office never relies on alerts that aren't running. */
export async function watchStopped(url: string): Promise<boolean> {
  if (process.env.VERCEL_ENV !== "production") return false;
  let w = await watchSetup();
  if (!w) {
    await writeConfig("watch", { url, key: crypto.randomBytes(32).toString("hex"), since: now() }, true);
    w = await watchSetup();
  } else if (w.url !== url) await writeConfig("watch", { ...w, url });
  const ran = (await readConfig<{ at: string }>("watch_ran"))?.at ?? "";
  return Date.now() - Date.parse([ran, w?.since ?? now()].sort().at(-1)!) > 20 * 60_000;
}

/** Jobs the system does by itself. The office switches them on and off in Admin > Automations. */
export type AutomationSwitch = "autoReply" | "weekly" | "monthly" | "chase" | "suggest" | "renewals" | "hours" | "followUp";
export type AutomationSettings = Record<AutomationSwitch, boolean> & {
  /** How many years until a DBS check or safeguarding training is due again. 0 means never. */
  dbsYears: number;
  trainingYears: number;
  /** Old visit notes, photos and messages are deleted after this many months. 0, as it starts, means never. */
  keepMonths: number;
};
export async function automationSettings(): Promise<AutomationSettings> {
  return { autoReply: true, weekly: true, monthly: true, chase: true, suggest: true, renewals: true, hours: true, followUp: true, dbsYears: 3, trainingYears: 3, keepMonths: 0, ...(await readConfig<Partial<AutomationSettings>>("automations")) };
}
export const saveAutomationSettings = async (s: Partial<AutomationSettings>) => writeConfig("automations", { ...(await automationSettings()), ...s });

/** Marks a job as done. False if it already was, so two servers at once never do the same job twice. */
export async function claimJob(job: string): Promise<boolean> {
  const key = `auto:${job}`;
  const client = sb();
  if (client) {
    const { error } = await client.from("app_config").insert({ key, value: { at: now() }, updated_at: now() });
    if (error && error.code !== "23505") throw new Error(`app_config: ${error.message}`);
    return !error;
  }
  return changeLocal((s) => {
    s.config ??= {};
    if (s.config[key]) return false;
    s.config[key] = { at: now() };
    return true;
  });
}
/** Lets a job that failed be tried again. */
export async function releaseJob(job: string) {
  const client = sb();
  if (client) await client.from("app_config").delete().eq("key", `auto:${job}`);
  else await changeLocal((s) => void delete s.config?.[`auto:${job}`]);
}
/** Forgets marks too old to matter. */
export async function tidyJobs() {
  await sb()?.from("app_config").delete().like("key", "auto:%").lt("updated_at", new Date(Date.now() - 120 * 86400_000).toISOString());
}

/** False until the app's tables exist (migration 0010). */
export async function appReady(): Promise<boolean> {
  try {
    await appKeys();
    return true;
  } catch (e) {
    console.error("[connect] not ready:", e instanceof Error ? e.message : e);
    return false;
  }
}

// ---------- private photos ----------
const BUCKET = "app-photos";
/** Photo names start with what they belong to (u = user, p = person, v = visit, d = ID photo a visitor sent), which decides who may see them. */
export const PHOTO_NAME = /^([upvd])_([0-9a-f-]{36})_[0-9a-f]{16}\.jpg$/;

export async function savePhoto(kind: "u" | "p" | "v" | "d", id: string, bytes: Buffer): Promise<string> {
  const name = `${kind}_${id}_${crypto.randomBytes(8).toString("hex")}.jpg`;
  const client = sb();
  if (client) {
    const { error } = await client.storage.from(BUCKET).upload(name, bytes, { contentType: "image/jpeg" });
    if (error) throw new Error(error.message);
    return name;
  }
  if (liveWithoutDatabase()) throw new Error(NO_DB_MESSAGE);
  await fs.mkdir(photoDir, { recursive: true });
  await fs.writeFile(path.join(photoDir, name), bytes);
  return name;
}
export async function readPhoto(name: string): Promise<Buffer | null> {
  if (!PHOTO_NAME.test(name)) return null;
  const client = sb();
  if (client) {
    const { data } = await client.storage.from(BUCKET).download(name);
    return data ? Buffer.from(await data.arrayBuffer()) : null;
  }
  return fs.readFile(path.join(photoDir, name)).catch(() => null);
}
/** Returns whether they're gone. */
export async function deletePhotos(names: (string | null | undefined)[]): Promise<boolean> {
  const list = names.filter((n): n is string => !!n && PHOTO_NAME.test(n));
  if (!list.length) return true;
  const client = sb();
  if (client) return !(await client.storage.from(BUCKET).remove(list)).error;
  await Promise.all(list.map((n) => fs.rm(path.join(photoDir, n), { force: true })));
  return true;
}

// ---------- personal data requests and backups ----------
/** Everything the app holds about one email address, for a "what do you hold on me" request. */
export async function appDataFor(email: string) {
  const user = await users.first({ eq: { email } });
  const invited = await family.list({ eq: { email } });
  if (!user) return invited.length ? { invited } : null;
  const ownPeople = await people.list({ eq: { owner_id: user.id } });
  const ids = ownPeople.map((p) => p.id);
  const [visitRows, sent, inbox, offered, thanked, checks, filmed, followed] = await Promise.all([
    visits.list({ in: { person_id: ids } }),
    messages.list({ eq: { from_id: user.id } }),
    notices.list({ eq: { user_id: user.id } }),
    offers.list({ eq: { user_id: user.id } }).catch(ignoreMissingApp),
    thanks.list({ eq: { user_id: user.id } }).catch(ignoreMissingApp),
    vetting.get(user.id).catch(ignoreMissingApp),
    cameras.list({ in: { person_id: ids } }).catch(ignoreMissingApp),
    followUps.list({ in: { person_id: ids } }).catch(ignoreMissingApp),
  ]);
  // Notes this person wrote as a visitor, and ones about the people they added.
  const noted = (await Promise.all([visitNotes.list({ eq: { user_id: user.id } }), visitNotes.list({ in: { visit_id: visitRows.map((v) => v.id) } })]).catch(ignoreMissingApp))?.flat() ?? [];
  return { user, people: ownPeople, visits: visitRows, messages: sent, notifications: inbox, offers: offered ?? [], thanks: thanked ?? [], vetting: checks, cameras: filmed ?? [], followUps: followed ?? [], visitNotes: noted, invited };
}

/** Kinds of follow-up that are about someone's safety, not about the diary. */
const worries: FollowUp["kind"][] = ["concern", "no_answer", "help"];

/**
 * Deletes a person's app account, with everyone they added, those visits, messages and photos.
 * Worries about the people they added stay on the office's record, with only a name, unless `worriesToo`.
 */
export async function eraseAppData(email: string, worriesToo = false): Promise<boolean> {
  await family.remove({ eq: { email } });
  await codes.remove({ eq: { id: email } });
  const user = await users.first({ eq: { email } });
  if (!user) return false;
  const own = await people.list({ eq: { owner_id: user.id } });
  const their = await visits.list({ in: { person_id: own.map((p) => p.id) } });
  const checks = await vetting.get(user.id).catch(ignoreMissingApp);
  // The app can't delete video in the camera supplier's system, and is about to forget where it is, so the office is told first.
  const filmed = ((await cameras.list({ in: { person_id: own.map((p) => p.id) } }).catch(ignoreMissingApp)) ?? []).filter((c) => c.spans.length && !c.deleted_at);
  if (filmed.length) {
    const { notifyOffice } = await import("./notify");
    const { friendlyTime } = await import("./time");
    await notifyOffice({ title: "Delete these recordings too", body: `Someone’s details were erased. Please delete their recordings in your camera system: ${filmed.map((c) => `${c.camera}, ${friendlyTime(c.spans[0].on)}`).join("; ")}.`, url: "/connect/cameras", icon: "camera", email: "yes" });
  }
  await deletePhotos([user.photo, checks?.details.id_photo, ...own.map((p) => p.photo), ...their.flatMap((v) => v.update?.photos ?? [])]);
  // Before the people go, because the database then forgets who each follow-up was about.
  for (const f of (await followUps.list({ in: { person_id: own.map((p) => p.id) } }).catch(ignoreMissingApp)) ?? []) {
    if (worriesToo || !worries.includes(f.kind)) await followUps.remove({ eq: { id: f.id } });
    else if (!(await followUps.update(f.id, { about: own.find((p) => p.id === f.person_id)!.name, person_id: null, visit_id: null }))) throw new Error("A worry could not be kept, so nothing was erased.");
  }
  // A visitor's own calls for help belong to no client, so nothing else would clear them.
  for (const f of (await followUps.list({ eq: { staff_id: user.id, person_id: null, kind: "help" } }).catch(ignoreMissingApp)) ?? []) if (!f.about) await followUps.remove({ eq: { id: f.id } });
  if (!sb()) {
    // Supabase clears the linked rows by itself; the local file needs telling.
    for (const p of own) {
      for (const t of [visits, series, messages, family, reads, cameras] as const) await (t as typeof visits).remove({ eq: { person_id: p.id } });
    }
    await people.remove({ eq: { owner_id: user.id } });
    await vetting.remove({ eq: { id: user.id } });
    for (const v of their) for (const t of [offers, visitNotes, thanks] as const) await (t as typeof offers).remove({ eq: { visit_id: v.id } });
    for (const t of [notices, pushes, reads, offers, thanks] as const) await (t as typeof notices).remove({ eq: { user_id: user.id } });
  }
  await users.remove({ eq: { id: user.id } });
  return true;
}

export async function exportAppData(): Promise<Record<string, unknown[]>> {
  const all = { app_users: users, app_people: people, app_family: family, app_series: series, app_visits: visits, app_visit_notes: visitNotes, app_thanks: thanks, app_messages: messages, app_vetting: vetting, app_cameras: cameras, app_followups: followUps, app_orgs: orgs, app_referrals: referrals };
  const out: Record<string, unknown[]> = {};
  const client = sb();
  for (const [name, t] of Object.entries(all)) {
    if (!client) {
      out[name] = await (t as typeof users).list({ limit: 100000 });
      continue;
    }
    const rows: unknown[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await client.from(name).select("*").order("id").range(from, from + 999);
      if (error) {
        ignoreMissingApp(new Error(error.message)); // a table that isn't there yet mustn't stop the rest being backed up
        break;
      }
      rows.push(...(data ?? []));
      if (!data || data.length < 1000) break;
    }
    out[name] = rows;
  }
  return out;
}
