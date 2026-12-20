import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { promises as fs } from "fs";
import path from "path";
import crypto from "crypto";
import { defaultPlans, type Plan } from "./pricing";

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

export type PaymentLinkStatus = "pending" | "paid" | "cancelled";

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
};

type Store = {
  enquiries: Enquiry[];
  payment_links: PaymentLink[];
  plans: Plan[];
};

let supabase: SupabaseClient | null | undefined;
function sb(): SupabaseClient | null {
  if (supabase !== undefined) return supabase;
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  supabase = url && key ? createClient(url, key, { auth: { persistSession: false } }) : null;
  return supabase;
}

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
    return { enquiries: s.enquiries ?? [], payment_links: s.payment_links ?? [], plans: s.plans ?? [] };
  } catch {
    return { enquiries: [], payment_links: [], plans: [] };
  }
}
let writeQueue: Promise<void> = Promise.resolve();
async function mutateStore(fn: (s: Store) => void) {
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
export async function getPlans(): Promise<Plan[]> {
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
      }));
    }
  } else {
    overrides = (await readStore()).plans;
  }
  const map = new Map(defaultPlans.map((p) => [p.id, p]));
  for (const o of overrides) map.set(o.id, { ...map.get(o.id), ...o });
  return [...map.values()].sort((a, b) => a.sort - b.sort);
}

export async function getPlan(id: string): Promise<Plan | null> {
  return (await getPlans()).find((p) => p.id === id) ?? null;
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
      .eq("status", "paid")
      .eq("founding_offer", true);
    return count ?? 0;
  }
  return (await readStore()).payment_links.filter((p) => p.status === "paid" && p.founding_offer).length;
}
