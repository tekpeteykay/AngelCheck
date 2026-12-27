import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { promises as fs } from "fs";
import path from "path";
import crypto from "crypto";
import { defaultPlans, type Plan } from "./pricing";
import type { Signature } from "./signature";

/**
 * Data layer. Uses Supabase when SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY
 * are set. Without them (first local run) it falls back to a JSON file in
 * .data/ so every form and the admin area still work on localhost.
 */

export type EnquiryType =
  | "enquiry"
  | "booking"
  | "welfare"
  | "partnership"
  | "career"
  | "coverage-interest"
  | "newsletter"
  | "connect-interest";

export type EnquiryStatus = "new" | "screening" | "accepted" | "declined" | "closed";

export type Enquiry = {
  id: string;
  ref: string;
  type: EnquiryType;
  status: EnquiryStatus;
  full_name: string | null;
  email: string;
  phone: string | null;
  country: string | null;
  service_area: string | null;
  service: string | null;
  relationship: string | null;
  plan_id: string | null;
  message: string | null;
  marketing_opt_in: boolean;
  payload: Record<string, unknown>;
  created_at: string;
};

export type PaymentLinkStatus = "pending" | "paid" | "past_due" | "refunded" | "cancelled";

export type PaymentLink = {
  token: string;
  enquiry_id: string | null;
  plan_id: string;
  customer_email: string;
  customer_name: string | null;
  founding_offer: boolean;
  status: PaymentLinkStatus;
  stripe_session_id: string | null;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  created_at: string;
  paid_at: string | null;
  founding_reserved_until?: string | null;
  last_event?: string | null;
  last_event_at?: string | null;
  refunded_pence?: number;
};

export type CmsRow = { key: string; value: unknown; hidden: boolean; updated_by: string | null; updated_at: string };
export type CmsDraft = { key: string; value: unknown; hidden: boolean; saved_by: string | null; saved_at: string };
export type CmsRevision = { id: number; key: string; value: unknown; hidden: boolean; saved_by: string | null; saved_at: string };
export type AdminRole = "owner" | "editor";
export type AdminUser = {
  id: string;
  email: string;
  name: string;
  role: AdminRole;
  password_hash: string;
  active: boolean;
  created_at: string;
  last_login_at: string | null;
  totp_secret?: string | null;
  totp_enabled?: boolean;
  /** Email signature details, edited by that person in Admin → My signature. */
  signature?: Signature | null;
};
export type ActivityEntry = { id: number; at: string; actor: string; action: string; target: string | null; detail: Record<string, unknown> };
export type MediaItem = { name: string; url: string; size: number; created_at: string };
export type FeedbackLink = { token: string; label: string; active: boolean; created_by: string | null; created_at: string };
export type FeedbackReply = { author: string; text: string; at: string; admin: boolean };
export type FeedbackStatus = "open" | "done";
export type FeedbackNote = {
  id: string;
  number: number;
  page: string;
  page_title: string | null;
  selector: string | null;
  rel_x: number | null;
  rel_y: number | null;
  page_x: number | null;
  page_y: number | null;
  viewport_w: number | null;
  element_text: string | null;
  comment: string;
  author: string | null;
  link_token: string | null;
  status: FeedbackStatus;
  replies: FeedbackReply[];
  created_at: string;
  resolved_at: string | null;
  resolved_by: string | null;
};

type Store = {
  enquiries: Enquiry[];
  payment_links: PaymentLink[];
  plans: Plan[];
  cms: CmsRow[];
  cms_revisions: CmsRevision[];
  cms_drafts: CmsDraft[];
  admin_users: AdminUser[];
  activity_log: ActivityEntry[];
  stripe_events: { id: string; type: string; received_at: string }[];
  feedback_links: FeedbackLink[];
  feedback_notes: FeedbackNote[];
};

let supabase: SupabaseClient | null | undefined;

/**
 * Accepts the project URL however it was pasted ("https://x.supabase.co/rest/v1/", with quotes,
 * spaces or no https) and returns just "https://x.supabase.co".
 */
function supabaseOrigin(raw: string | undefined) {
  const v = (raw || "").trim().replace(/^["']|["']$/g, "");
  if (!v) return null;
  // A dashboard link (supabase.com/dashboard/project/<ref>) also works.
  const dash = v.match(/supabase\.com\/dashboard\/project\/([a-z0-9]+)/i);
  if (dash) return `https://${dash[1]}.supabase.co`;
  try {
    return new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`).origin;
  } catch {
    console.error("[db] SUPABASE_URL is not a valid address. It should look like https://your-project.supabase.co");
    return null;
  }
}
export function sb(): SupabaseClient | null {
  if (supabase !== undefined) return supabase;
  const url = supabaseOrigin(process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL);
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim().replace(/^["']|["']$/g, "");
  supabase = url && key ? createClient(url, key, { auth: { persistSession: false } }) : null;
  return supabase;
}

/** True on Vercel when the Supabase keys are missing: nothing may be saved, because Vercel wipes local files. */
export function liveWithoutDatabase() {
  return !!process.env.VERCEL && !sb();
}

export const NO_DB_MESSAGE = "The database isn’t connected on the live site, so nothing can be saved. Add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in Vercel and redeploy.";

export function storageMode(): "supabase" | "local" {
  return sb() ? "supabase" : "local";
}

// ---------- local JSON fallback ----------
// Vercel’s file system is read-only (except /tmp, which resets), so connect Supabase before going live.
const storeFile = process.env.VERCEL ? path.join("/tmp", "angelcheck-store.json") : path.join(process.cwd(), ".data", "store.json");
async function readStore(): Promise<Store> {
  try {
    const raw = await fs.readFile(storeFile, "utf8");
    const s = JSON.parse(raw) as Partial<Store>;
    return {
      enquiries: s.enquiries ?? [],
      payment_links: s.payment_links ?? [],
      plans: s.plans ?? [],
      cms: s.cms ?? [],
      cms_revisions: s.cms_revisions ?? [],
      cms_drafts: s.cms_drafts ?? [],
      admin_users: s.admin_users ?? [],
      activity_log: s.activity_log ?? [],
      stripe_events: s.stripe_events ?? [],
      feedback_links: s.feedback_links ?? [],
      feedback_notes: s.feedback_notes ?? [],
    };
  } catch {
    return { enquiries: [], payment_links: [], plans: [], cms: [], cms_revisions: [], cms_drafts: [], admin_users: [], activity_log: [], stripe_events: [], feedback_links: [], feedback_notes: [] };
  }
}
let writeQueue: Promise<void> = Promise.resolve();
async function mutateStore(fn: (s: Store) => void) {
  if (liveWithoutDatabase()) throw new Error(NO_DB_MESSAGE);
  writeQueue = writeQueue.then(async () => {
    const s = await readStore();
    fn(s);
    await fs.mkdir(path.dirname(storeFile), { recursive: true });
    await fs.writeFile(storeFile, JSON.stringify(s, null, 2));
  });
  return writeQueue;
}

function makeRef(type: EnquiryType) {
  const prefix: Record<EnquiryType, string> = {
    enquiry: "ENQ",
    booking: "BKG",
    welfare: "WFC",
    partnership: "PTN",
    career: "CAR",
    "coverage-interest": "INT",
    newsletter: "NEW",
    "connect-interest": "CON",
  };
  return `${prefix[type]}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
}

// ---------- enquiries ----------
export type NewEnquiry = Omit<Enquiry, "id" | "ref" | "status" | "created_at">;

export async function insertEnquiry(input: NewEnquiry): Promise<{ id: string; ref: string }> {
  const row: Enquiry = {
    ...input,
    id: crypto.randomUUID(),
    ref: makeRef(input.type),
    status: input.type === "welfare" ? "screening" : input.type === "booking" ? "accepted" : "new",
    created_at: new Date().toISOString(),
  };
  const client = sb();
  if (client) {
    const { error } = await client.from("enquiries").insert(row);
    if (error) throw new Error(`Supabase insert failed: ${error.message}`);
  } else {
    await mutateStore((s) => s.enquiries.unshift(row));
  }
  return { id: row.id, ref: row.ref };
}

export async function listEnquiries(): Promise<Enquiry[]> {
  const client = sb();
  if (client) {
    const { data, error } = await client
      .from("enquiries")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(500);
    if (error) throw new Error(error.message);
    return (data ?? []) as Enquiry[];
  }
  return (await readStore()).enquiries;
}

/** Requests sent between two moments. */
export async function enquiriesBetween(from: string, to: string): Promise<Enquiry[]> {
  const client = sb();
  if (client) {
    const { data, error } = await client.from("enquiries").select("*").gte("created_at", from).lt("created_at", to).order("created_at").limit(1000);
    if (error) throw new Error(error.message);
    return (data ?? []) as Enquiry[];
  }
  return (await readStore()).enquiries.filter((e) => Date.parse(e.created_at) >= Date.parse(from) && Date.parse(e.created_at) < Date.parse(to)).reverse();
}

export async function getEnquiry(id: string): Promise<Enquiry | null> {
  const client = sb();
  if (client) {
    const { data } = await client.from("enquiries").select("*").eq("id", id).maybeSingle();
    return (data as Enquiry) ?? null;
  }
  return (await readStore()).enquiries.find((e) => e.id === id) ?? null;
}

export async function updateEnquiryStatus(id: string, status: EnquiryStatus) {
  const client = sb();
  if (client) {
    const { error } = await client.from("enquiries").update({ status }).eq("id", id);
    if (error) throw new Error(error.message);
    return;
  }
  await mutateStore((s) => {
    const e = s.enquiries.find((x) => x.id === id);
    if (e) e.status = status;
  });
}

// ---------- plans (editable pricing) ----------
/** All plans. Deleted plans are left out unless asked for (old payments still need their names). */
export async function getPlans(opts: { includeDeleted?: boolean } = {}): Promise<Plan[]> {
  let overrides: Plan[] = [];
  const client = sb();
  if (client) {
    const { data, error } = await client.from("plans").select("*");
    if (!error && data) {
      overrides = data.map((r) => ({
        id: r.id,
        kind: r.kind,
        name: r.name,
        summary: r.summary,
        allowance: r.allowance,
        features: r.features ?? [],
        standardPence: r.standard_pence,
        introPence: r.intro_pence,
        highlight: r.highlight,
        active: r.active,
        sort: r.sort,
        deletedAt: r.deleted_at ?? null,
      }));
    }
  } else {
    overrides = (await readStore()).plans;
  }
  const map = new Map(defaultPlans.map((p) => [p.id, p]));
  for (const o of overrides) map.set(o.id, { ...map.get(o.id), ...o });
  return [...map.values()].filter((p) => opts.includeDeleted || !p.deletedAt).sort((a, b) => a.sort - b.sort);
}

export async function getPlan(id: string): Promise<Plan | null> {
  return (await getPlans({ includeDeleted: true })).find((p) => p.id === id) ?? null;
}

export async function savePlan(p: Plan) {
  const client = sb();
  if (client) {
    const { error } = await client.from("plans").upsert({
      id: p.id,
      kind: p.kind,
      name: p.name,
      summary: p.summary,
      allowance: p.allowance,
      features: p.features,
      standard_pence: p.standardPence,
      intro_pence: p.introPence,
      highlight: !!p.highlight,
      active: p.active,
      sort: p.sort,
      deleted_at: p.deletedAt ?? null,
      updated_at: new Date().toISOString(),
    });
    if (error) throw new Error(error.message);
    return;
  }
  await mutateStore((s) => {
    const i = s.plans.findIndex((x) => x.id === p.id);
    if (i >= 0) s.plans[i] = p;
    else s.plans.push(p);
  });
}

// ---------- payment links (created only after screening/acceptance) ----------
export async function createPaymentLink(
  input: Pick<PaymentLink, "enquiry_id" | "plan_id" | "customer_email" | "customer_name" | "founding_offer">,
): Promise<PaymentLink> {
  const row: PaymentLink = {
    ...input,
    token: crypto.randomBytes(18).toString("base64url"),
    status: "pending",
    stripe_session_id: null,
    stripe_customer_id: null,
    stripe_subscription_id: null,
    created_at: new Date().toISOString(),
    paid_at: null,
  };
  const client = sb();
  if (client) {
    const { error } = await client.from("payment_links").insert(row);
    if (error) throw new Error(error.message);
  } else {
    await mutateStore((s) => s.payment_links.unshift(row));
  }
  return row;
}

export async function getPaymentLink(token: string): Promise<PaymentLink | null> {
  const client = sb();
  if (client) {
    const { data } = await client.from("payment_links").select("*").eq("token", token).maybeSingle();
    return (data as PaymentLink) ?? null;
  }
  return (await readStore()).payment_links.find((p) => p.token === token) ?? null;
}

export async function listPaymentLinks(): Promise<PaymentLink[]> {
  const client = sb();
  if (client) {
    const { data } = await client
      .from("payment_links")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(500);
    return (data ?? []) as PaymentLink[];
  }
  return (await readStore()).payment_links;
}

export async function updatePaymentLink(token: string, patch: Partial<PaymentLink>) {
  const client = sb();
  if (client) {
    const { error } = await client.from("payment_links").update(patch).eq("token", token);
    if (error) throw new Error(error.message);
    return;
  }
  await mutateStore((s) => {
    const p = s.payment_links.find((x) => x.token === token);
    if (p) Object.assign(p, patch);
  });
}

export async function countFoundingCustomers(): Promise<number> {
  const client = sb();
  if (client) {
    const { count } = await client
      .from("payment_links")
      .select("token", { count: "exact", head: true })
      .in("status", ["paid", "past_due"])
      .eq("founding_offer", true);
    return count ?? 0;
  }
  return (await readStore()).payment_links.filter((p) => (p.status === "paid" || p.status === "past_due") && p.founding_offer).length;
}

/**
 * Claims (or re-confirms) a founding place for this payment link, one customer at a time.
 * Paid places and places held by someone on the payment page right now both count.
 */
export async function claimFoundingPlace(token: string, limit: number): Promise<boolean> {
  const client = sb();
  if (client) {
    const { data, error } = await client.rpc("claim_founding_place", { p_token: token, p_limit: limit });
    if (error) throw new Error(error.message);
    return data === true;
  }
  let ok = false;
  await mutateStore((s) => {
    const now = Date.now();
    const taken = s.payment_links.filter(
      (p) => p.founding_offer && p.token !== token && (p.status === "paid" || p.status === "past_due" || (p.status === "pending" && p.founding_reserved_until && Date.parse(p.founding_reserved_until) > now)),
    ).length;
    const link = s.payment_links.find((p) => p.token === token);
    if (!link) return;
    ok = taken < limit;
    link.founding_offer = ok;
    link.founding_reserved_until = ok ? new Date(now + 35 * 60_000).toISOString() : null;
  });
  return ok;
}

/** Finds the payment link behind a Stripe subscription or customer. */
export async function findPaymentLink(by: { subscription?: string | null; customer?: string | null }): Promise<PaymentLink | null> {
  const client = sb();
  for (const [col, val] of [["stripe_subscription_id", by.subscription], ["stripe_customer_id", by.customer]] as const) {
    if (!val) continue;
    if (client) {
      const { data } = await client.from("payment_links").select("*").eq(col, val).order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (data) return data as PaymentLink;
    } else {
      const hit = (await readStore()).payment_links.find((p) => p[col] === val);
      if (hit) return hit;
    }
  }
  return null;
}

/** Records a Stripe event id. Returns false if it was already handled (Stripe sometimes sends twice). */
export async function firstTimeStripeEvent(id: string, type: string): Promise<boolean> {
  const client = sb();
  if (client) {
    const { error } = await client.from("stripe_events").insert({ id, type });
    if (error) {
      if (error.code === "23505") return false;
      throw new Error(error.message);
    }
    return true;
  }
  let fresh = false;
  await mutateStore((s) => {
    if (s.stripe_events.some((e) => e.id === id)) return;
    fresh = true;
    s.stripe_events.unshift({ id, type, received_at: new Date().toISOString() });
    s.stripe_events.length = Math.min(s.stripe_events.length, 2000);
  });
  return fresh;
}

// ---------- activity log ----------
/** What the system does by itself is logged under this target. */
export const AUTOMATION = "automation";
export async function logActivity(actor: string, action: string, target: string | null = null, detail: Record<string, unknown> = {}) {
  try {
    const client = sb();
    if (client) {
      await client.from("activity_log").insert({ actor, action, target, detail });
      return;
    }
    if (liveWithoutDatabase()) return;
    await mutateStore((s) => {
      s.activity_log.unshift({ id: (s.activity_log[0]?.id ?? 0) + 1, at: new Date().toISOString(), actor, action, target, detail });
      s.activity_log.length = Math.min(s.activity_log.length, 5000);
    });
  } catch (e) {
    console.error("[activity]", e);
  }
}

export async function listActivity(opts: { target?: string; /** Leaves out what the system did by itself. */ people?: boolean; limit?: number } = {}): Promise<ActivityEntry[]> {
  const limit = opts.limit ?? 50;
  const client = sb();
  if (client) {
    let q = client.from("activity_log").select("*").order("at", { ascending: false }).limit(limit);
    if (opts.target) q = q.eq("target", opts.target);
    if (opts.people) q = q.or(`target.is.null,target.neq.${AUTOMATION}`);
    const { data } = await q;
    return (data ?? []) as ActivityEntry[];
  }
  return (await readStore()).activity_log.filter((a) => (!opts.target || a.target === opts.target) && !(opts.people && a.target === AUTOMATION)).slice(0, limit);
}

// ---------- personal data (GDPR requests) ----------
export async function findPersonData(email: string): Promise<{ enquiries: Enquiry[]; payments: PaymentLink[] }> {
  const e = email.trim().toLowerCase();
  const client = sb();
  if (client) {
    const pat = e.replace(/[\\%_]/g, (m) => `\\${m}`); // exact match, not a wildcard search
    const [a, b] = await Promise.all([
      client.from("enquiries").select("*").ilike("email", pat).order("created_at", { ascending: false }),
      client.from("payment_links").select("*").ilike("customer_email", pat).order("created_at", { ascending: false }),
    ]);
    return { enquiries: (a.data ?? []) as Enquiry[], payments: (b.data ?? []) as PaymentLink[] };
  }
  const s = await readStore();
  return {
    enquiries: s.enquiries.filter((x) => x.email.toLowerCase() === e),
    payments: s.payment_links.filter((x) => x.customer_email.toLowerCase() === e),
  };
}

/** Before migration 0010 is run the app has no tables, and so no data. Anything else is a real problem. */
export function ignoreMissingApp(e: unknown) {
  if (!/app_\w+.*(does not exist|schema cache)/i.test(e instanceof Error ? e.message : String(e))) throw e;
  return null;
}

/**
 * Erases a person: their requests and their app account are deleted. Payment records are kept for the accounts
 * (tax law) but their name and email are removed.
 */
export async function erasePerson(email: string, worriesToo = false): Promise<{ enquiries: number; payments: number }> {
  await import("./app/store").then((app) => app.eraseAppData(email.trim().toLowerCase(), worriesToo)).catch((e) => ignoreMissingApp(e));
  const { enquiries, payments } = await findPersonData(email);
  const ids = enquiries.map((x) => x.id);
  const tokens = payments.map((x) => x.token);
  const client = sb();
  if (client) {
    if (tokens.length) {
      const { error } = await client.from("payment_links").update({ customer_email: "erased", customer_name: null, enquiry_id: null }).in("token", tokens);
      if (error) throw new Error(error.message);
    }
    if (ids.length) {
      const { error } = await client.from("enquiries").delete().in("id", ids);
      if (error) throw new Error(error.message);
    }
  } else {
    await mutateStore((s) => {
      s.enquiries = s.enquiries.filter((x) => !ids.includes(x.id));
      for (const p of s.payment_links) if (tokens.includes(p.token)) Object.assign(p, { customer_email: "erased", customer_name: null, enquiry_id: null });
    });
  }
  return { enquiries: ids.length, payments: tokens.length };
}

/** Deletes closed or declined requests older than the given number of months. Returns how many. */
export async function purgeOldEnquiries(months: number): Promise<number> {
  if (!(months > 0)) return 0;
  const cutoff = new Date();
  cutoff.setMonth(cutoff.getMonth() - months);
  const iso = cutoff.toISOString();
  const client = sb();
  if (client) {
    const { data, error } = await client.from("enquiries").delete().in("status", ["closed", "declined"]).lt("created_at", iso).select("id");
    if (error) throw new Error(error.message);
    await client.from("rate_hits").delete().lt("hit_at", new Date(Date.now() - 2 * 86400_000).toISOString());
    return data?.length ?? 0;
  }
  let n = 0;
  await mutateStore((s) => {
    const before = s.enquiries.length;
    s.enquiries = s.enquiries.filter((x) => !((x.status === "closed" || x.status === "declined") && x.created_at < iso));
    n = before - s.enquiries.length;
  });
  return n;
}

// ---------- backups & health ----------
/** Everything the website stores, for the owner's backup download. Password hashes and 2-step secrets are left out. */
export async function exportAll(): Promise<Record<string, unknown[]>> {
  const client = sb();
  const app = await (await import("./app/store")).exportAppData();
  const strip = (u: AdminUser) => ({ ...u, password_hash: undefined, totp_secret: undefined });
  if (client) {
    const all = async (table: string, order: string) => {
      const rows: unknown[] = [];
      for (let from = 0; ; from += 1000) {
        const { data, error } = await client.from(table).select("*").order(order).range(from, from + 999);
        if (error) throw new Error(`${table}: ${error.message}`);
        rows.push(...(data ?? []));
        if (!data || data.length < 1000) break;
      }
      return rows;
    };
    const [enquiries, payment_links, plans, cms_content, cms_revisions, admin_users, activity_log] = await Promise.all([
      all("enquiries", "created_at"),
      all("payment_links", "created_at"),
      all("plans", "id"),
      all("cms_content", "key"),
      all("cms_revisions", "id"),
      all("admin_users", "created_at"),
      all("activity_log", "id"),
    ]);
    return { enquiries, payment_links, plans, cms_content, cms_revisions, admin_users: (admin_users as AdminUser[]).map(strip), activity_log, ...app };
  }
  const s = await readStore();
  return {
    enquiries: s.enquiries,
    payment_links: s.payment_links,
    plans: s.plans,
    cms_content: s.cms,
    cms_revisions: s.cms_revisions,
    admin_users: s.admin_users.map(strip),
    activity_log: s.activity_log,
    ...app,
  };
}

/** Quick database check for the health endpoint. */
export async function databaseOk(): Promise<boolean> {
  const client = sb();
  if (!client) return !liveWithoutDatabase();
  const { error } = await client.from("plans").select("id", { head: true, count: "exact" }).limit(1);
  return !error;
}

// ---------- rate limits (shared across server instances) ----------
/** Records one attempt and returns how many happened in the window, or null without Supabase. */
export async function recordHit(bucket: string, windowMs: number): Promise<number | null> {
  const client = sb();
  if (!client) return null;
  const since = new Date(Date.now() - windowMs).toISOString();
  const { error } = await client.from("rate_hits").insert({ bucket });
  if (error) {
    console.error("[rate] could not record:", error.message);
    return null;
  }
  const { count } = await client.from("rate_hits").select("id", { count: "exact", head: true }).eq("bucket", bucket).gte("hit_at", since);
  // Tidy up old rows now and then.
  if (Math.random() < 0.05) await client.from("rate_hits").delete().lt("hit_at", new Date(Date.now() - 2 * 86400000).toISOString());
  return count ?? null;
}

/** How many attempts a bucket has had, without adding one. Null when there is no database to ask. */
export async function countHits(bucket: string, windowMs: number): Promise<number | null> {
  const client = sb();
  if (!client) return null;
  const since = new Date(Date.now() - windowMs).toISOString();
  const { count, error } = await client.from("rate_hits").select("id", { count: "exact", head: true }).eq("bucket", bucket).gte("hit_at", since);
  return error ? null : count ?? null;
}

// ---------- CMS content (one row per page section) ----------
export async function listCmsRows(): Promise<CmsRow[]> {
  const client = sb();
  if (client) {
    const { data, error } = await client.from("cms_content").select("*");
    if (error) {
      console.error("[cms] could not read cms_content:", error.message);
      return [];
    }
    return (data ?? []) as CmsRow[];
  }
  return (await readStore()).cms;
}

export async function saveCmsRow(key: string, value: unknown, hidden: boolean, by: string) {
  const now = new Date().toISOString();
  const client = sb();
  if (client) {
    const { error } = await client.from("cms_content").upsert({ key, value, hidden, updated_by: by, updated_at: now });
    if (error) throw new Error(error.message);
    await client.from("cms_revisions").insert({ key, value, hidden, saved_by: by, saved_at: now });
    return;
  }
  await mutateStore((s) => {
    const row = { key, value, hidden, updated_by: by, updated_at: now };
    const i = s.cms.findIndex((r) => r.key === key);
    if (i >= 0) s.cms[i] = row;
    else s.cms.push(row);
    const id = (s.cms_revisions[0]?.id ?? 0) + 1;
    s.cms_revisions.unshift({ id, key, value, hidden, saved_by: by, saved_at: now });
    s.cms_revisions = s.cms_revisions.slice(0, 2000);
  });
}

export async function deleteCmsRow(key: string, by: string) {
  const client = sb();
  if (client) {
    const { error } = await client.from("cms_content").delete().eq("key", key);
    if (error) throw new Error(error.message);
    await client.from("cms_revisions").insert({ key, value: null, hidden: false, saved_by: `${by} (reset)`, saved_at: new Date().toISOString() });
    return;
  }
  await mutateStore((s) => {
    s.cms = s.cms.filter((r) => r.key !== key);
    const id = (s.cms_revisions[0]?.id ?? 0) + 1;
    s.cms_revisions.unshift({ id, key, value: null, hidden: false, saved_by: `${by} (reset)`, saved_at: new Date().toISOString() });
  });
}

// ---------- CMS drafts (saved, not yet on the website) ----------
export async function listCmsDrafts(): Promise<CmsDraft[]> {
  const client = sb();
  if (client) {
    const { data, error } = await client.from("cms_drafts").select("*");
    if (error) {
      console.error("[cms] could not read cms_drafts:", error.message);
      return [];
    }
    return (data ?? []) as CmsDraft[];
  }
  return (await readStore()).cms_drafts;
}

export async function saveCmsDraft(key: string, value: unknown, hidden: boolean, by: string) {
  const row: CmsDraft = { key, value, hidden, saved_by: by, saved_at: new Date().toISOString() };
  const client = sb();
  if (client) {
    const { error } = await client.from("cms_drafts").upsert(row);
    if (error) throw new Error(error.message);
    return row;
  }
  await mutateStore((s) => {
    s.cms_drafts = [...s.cms_drafts.filter((d) => d.key !== key), row];
  });
  return row;
}

export async function deleteCmsDraft(key: string) {
  const client = sb();
  if (client) {
    const { error } = await client.from("cms_drafts").delete().eq("key", key);
    if (error) throw new Error(error.message);
    return;
  }
  await mutateStore((s) => {
    s.cms_drafts = s.cms_drafts.filter((d) => d.key !== key);
  });
}

export async function listCmsRevisions(key: string, limit = 20): Promise<CmsRevision[]> {
  const client = sb();
  if (client) {
    const { data } = await client.from("cms_revisions").select("*").eq("key", key).order("saved_at", { ascending: false }).limit(limit);
    return (data ?? []) as CmsRevision[];
  }
  return (await readStore()).cms_revisions.filter((r) => r.key === key).slice(0, limit);
}

export async function getCmsRevision(id: number): Promise<CmsRevision | null> {
  const client = sb();
  if (client) {
    const { data } = await client.from("cms_revisions").select("*").eq("id", id).maybeSingle();
    return (data as CmsRevision) ?? null;
  }
  return (await readStore()).cms_revisions.find((r) => r.id === id) ?? null;
}

export async function recentCmsChanges(limit = 8): Promise<CmsRevision[]> {
  const client = sb();
  if (client) {
    const { data } = await client.from("cms_revisions").select("*").order("saved_at", { ascending: false }).limit(limit);
    return (data ?? []) as CmsRevision[];
  }
  return (await readStore()).cms_revisions.slice(0, limit);
}

// ---------- admin users ----------
export async function listAdminUsers(): Promise<AdminUser[]> {
  const client = sb();
  if (client) {
    const { data, error } = await client.from("admin_users").select("*").order("created_at");
    if (error) {
      console.error("[admin] could not read admin_users:", error.message);
      return [];
    }
    return (data ?? []) as AdminUser[];
  }
  return (await readStore()).admin_users;
}

export async function getAdminUserByEmail(email: string): Promise<AdminUser | null> {
  return (await listAdminUsers()).find((u) => u.email.toLowerCase() === email.toLowerCase()) ?? null;
}

export async function getAdminUser(id: string): Promise<AdminUser | null> {
  const client = sb();
  if (client) {
    const { data } = await client.from("admin_users").select("*").eq("id", id).maybeSingle();
    return (data as AdminUser) ?? null;
  }
  return (await readStore()).admin_users.find((u) => u.id === id) ?? null;
}

export async function createAdminUser(input: Pick<AdminUser, "email" | "name" | "role" | "password_hash">): Promise<AdminUser> {
  const row: AdminUser = { ...input, email: input.email.toLowerCase(), id: crypto.randomUUID(), active: true, created_at: new Date().toISOString(), last_login_at: null };
  const client = sb();
  if (client) {
    const { error } = await client.from("admin_users").insert(row);
    if (error) throw new Error(error.message);
  } else {
    await mutateStore((s) => s.admin_users.push(row));
  }
  return row;
}

export async function updateAdminUser(id: string, patch: Partial<AdminUser>) {
  const client = sb();
  if (client) {
    const { error } = await client.from("admin_users").update(patch).eq("id", id);
    if (error) throw new Error(error.message);
    return;
  }
  await mutateStore((s) => {
    const u = s.admin_users.find((x) => x.id === id);
    if (u) Object.assign(u, patch);
  });
}

export async function deleteAdminUser(id: string) {
  const client = sb();
  if (client) {
    const { error } = await client.from("admin_users").delete().eq("id", id);
    if (error) throw new Error(error.message);
    return;
  }
  await mutateStore((s) => {
    s.admin_users = s.admin_users.filter((u) => u.id !== id);
  });
}

// ---------- media library (Supabase Storage bucket "media", or .data/media locally) ----------
const BUCKET = "media";
const localMediaDir = process.env.VERCEL ? path.join("/tmp", "angelcheck-media") : path.join(process.cwd(), ".data", "media");
export function localMediaPath(name: string) {
  return path.join(localMediaDir, path.basename(name));
}

let bucketReady = false;
async function ensureBucket(client: SupabaseClient) {
  if (bucketReady) return;
  const { data } = await client.storage.getBucket(BUCKET);
  if (!data) await client.storage.createBucket(BUCKET, { public: true, fileSizeLimit: 50 * 1024 * 1024 });
  bucketReady = true;
}

export async function uploadMedia(name: string, bytes: Buffer, contentType: string): Promise<MediaItem> {
  const client = sb();
  if (client) {
    await ensureBucket(client);
    const { error } = await client.storage.from(BUCKET).upload(name, bytes, { contentType, upsert: false, cacheControl: "31536000" });
    if (error) throw new Error(error.message);
    const { data } = client.storage.from(BUCKET).getPublicUrl(name);
    return { name, url: data.publicUrl, size: bytes.length, created_at: new Date().toISOString() };
  }
  if (liveWithoutDatabase()) throw new Error(NO_DB_MESSAGE);
  await fs.mkdir(localMediaDir, { recursive: true });
  await fs.writeFile(localMediaPath(name), bytes);
  return { name, url: `/api/media/${encodeURIComponent(name)}`, size: bytes.length, created_at: new Date().toISOString() };
}

/**
 * A one-time address the browser can upload a large file (a film) to directly,
 * so it never passes through the website's own servers. Null when Supabase isn't set up.
 */
export async function mediaUploadTicket(name: string): Promise<{ uploadUrl: string; url: string } | null> {
  const client = sb();
  if (!client) return null;
  await ensureBucket(client);
  const { data, error } = await client.storage.from(BUCKET).createSignedUploadUrl(name);
  if (error || !data) throw new Error(error?.message || "Could not start the upload.");
  return { uploadUrl: data.signedUrl, url: client.storage.from(BUCKET).getPublicUrl(name).data.publicUrl };
}

export async function listMedia(): Promise<MediaItem[]> {
  const client = sb();
  if (client) {
    await ensureBucket(client);
    const { data } = await client.storage.from(BUCKET).list("", { limit: 500, sortBy: { column: "created_at", order: "desc" } });
    return (data ?? [])
      .filter((f) => f.name && !f.name.startsWith("."))
      .map((f) => ({ name: f.name, url: client.storage.from(BUCKET).getPublicUrl(f.name).data.publicUrl, size: (f.metadata?.size as number) ?? 0, created_at: f.created_at ?? "" }));
  }
  try {
    const names = await fs.readdir(localMediaDir);
    const items = await Promise.all(
      names.map(async (n) => {
        const st = await fs.stat(path.join(localMediaDir, n));
        return { name: n, url: `/api/media/${encodeURIComponent(n)}`, size: st.size, created_at: st.mtime.toISOString() };
      }),
    );
    return items.sort((a, b) => b.created_at.localeCompare(a.created_at));
  } catch {
    return [];
  }
}

export async function deleteMedia(name: string) {
  const client = sb();
  if (client) {
    const { error } = await client.storage.from(BUCKET).remove([name]);
    if (error) throw new Error(error.message);
    return;
  }
  await fs.rm(localMediaPath(name), { force: true });
}

// ---------- client feedback (pinned notes on pages) ----------
export async function listFeedbackLinks(): Promise<FeedbackLink[]> {
  const client = sb();
  if (client) {
    const { data, error } = await client.from("feedback_links").select("*").order("created_at", { ascending: false });
    if (error) {
      console.error("[feedback] could not read links:", error.message);
      return [];
    }
    return (data ?? []) as FeedbackLink[];
  }
  return (await readStore()).feedback_links;
}

export async function getFeedbackLink(token: string): Promise<FeedbackLink | null> {
  if (!token || token.length < 16) return null;
  const client = sb();
  if (client) {
    const { data } = await client.from("feedback_links").select("*").eq("token", token).maybeSingle();
    return (data as FeedbackLink) ?? null;
  }
  return (await readStore()).feedback_links.find((l) => l.token === token) ?? null;
}

export async function createFeedbackLink(label: string, by: string): Promise<FeedbackLink> {
  const row: FeedbackLink = { token: crypto.randomBytes(18).toString("base64url"), label, active: true, created_by: by, created_at: new Date().toISOString() };
  const client = sb();
  if (client) {
    const { error } = await client.from("feedback_links").insert(row);
    if (error) throw new Error(error.message);
  } else {
    await mutateStore((s) => s.feedback_links.unshift(row));
  }
  return row;
}

export async function setFeedbackLinkActive(token: string, active: boolean) {
  const client = sb();
  if (client) {
    const { error } = await client.from("feedback_links").update({ active }).eq("token", token);
    if (error) throw new Error(error.message);
    return;
  }
  await mutateStore((s) => {
    const l = s.feedback_links.find((x) => x.token === token);
    if (l) l.active = active;
  });
}

export async function listFeedback(opts: { page?: string } = {}): Promise<FeedbackNote[]> {
  const client = sb();
  if (client) {
    let q = client.from("feedback_notes").select("*").order("created_at", { ascending: true }).limit(2000);
    if (opts.page) q = q.eq("page", opts.page);
    const { data, error } = await q;
    if (error) {
      console.error("[feedback] could not read notes:", error.message);
      return [];
    }
    return (data ?? []) as FeedbackNote[];
  }
  const all = (await readStore()).feedback_notes;
  return all.filter((n) => !opts.page || n.page === opts.page).sort((a, b) => a.created_at.localeCompare(b.created_at));
}

export async function getFeedback(id: string): Promise<FeedbackNote | null> {
  const client = sb();
  if (client) {
    if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
    const { data } = await client.from("feedback_notes").select("*").eq("id", id).maybeSingle();
    return (data as FeedbackNote) ?? null;
  }
  return (await readStore()).feedback_notes.find((n) => n.id === id) ?? null;
}

export type NewFeedback = Omit<FeedbackNote, "id" | "number" | "status" | "replies" | "created_at" | "resolved_at" | "resolved_by">;

export async function insertFeedback(input: NewFeedback): Promise<FeedbackNote> {
  const client = sb();
  const base = { ...input, id: crypto.randomUUID(), status: "open" as const, replies: [], created_at: new Date().toISOString(), resolved_at: null, resolved_by: null };
  if (client) {
    const { data: last } = await client.from("feedback_notes").select("number").order("number", { ascending: false }).limit(1).maybeSingle();
    const row: FeedbackNote = { ...base, number: ((last as { number?: number } | null)?.number ?? 0) + 1 };
    const { error } = await client.from("feedback_notes").insert(row);
    if (error) throw new Error(error.message);
    return row;
  }
  let row!: FeedbackNote;
  await mutateStore((s) => {
    row = { ...base, number: s.feedback_notes.reduce((m, n) => Math.max(m, n.number), 0) + 1 };
    s.feedback_notes.push(row);
  });
  return row;
}

export async function updateFeedback(id: string, patch: Partial<Pick<FeedbackNote, "status" | "replies" | "resolved_at" | "resolved_by" | "comment">>) {
  const client = sb();
  if (client) {
    const { error } = await client.from("feedback_notes").update(patch).eq("id", id);
    if (error) throw new Error(error.message);
    return;
  }
  await mutateStore((s) => {
    const n = s.feedback_notes.find((x) => x.id === id);
    if (n) Object.assign(n, patch);
  });
}

export async function deleteFeedback(id: string) {
  const client = sb();
  if (client) {
    const { error } = await client.from("feedback_notes").delete().eq("id", id);
    if (error) throw new Error(error.message);
    return;
  }
  await mutateStore((s) => {
    s.feedback_notes = s.feedback_notes.filter((x) => x.id !== id);
  });
}

export async function countOpenFeedback(): Promise<number> {
  const client = sb();
  if (client) {
    const { count } = await client.from("feedback_notes").select("id", { count: "exact", head: true }).eq("status", "open");
    return count ?? 0;
  }
  return (await readStore()).feedback_notes.filter((n) => n.status === "open").length;
}
