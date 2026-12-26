"use server";

import { headers } from "next/headers";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { revalidatePath, updateTag } from "next/cache";
import {
  OWNER_LOGIN,
  endSession,
  hashPassword,
  knownDevice,
  masterPasswordMatches,
  passwordProblem,
  readResetToken,
  rememberDevice,
  requireAdmin,
  resetToken,
  resetTokenMatches,
  startSession,
  verifyPassword,
} from "@/lib/admin-auth";
import {
  createAdminUser,
  createPaymentLink,
  deleteAdminUser,
  deleteCmsRow,
  deleteCmsDraft,
  getPlans,
  ignoreMissingApp,
  listCmsDrafts,
  saveCmsDraft,
  deleteMedia,
  getAdminUser,
  getAdminUserByEmail,
  getCmsRevision,
  getEnquiry,
  getPlan,
  listAdminUsers,
  listCmsRevisions,
  listCmsRows,
  listMedia,
  erasePerson,
  logActivity,
  purgeOldEnquiries,
  liveWithoutDatabase,
  mediaUploadTicket,
  NO_DB_MESSAGE,
  savePlan,
  saveCmsRow,
  updateAdminUser,
  updateEnquiryStatus,
  uploadMedia,
  type AdminRole,
  type CmsRevision,
  type EnquiryStatus,
  type MediaItem,
} from "@/lib/db";
import { defaults } from "@/lib/cms/defaults";
import { inApp } from "@/lib/app/team";
import { getContent } from "@/lib/cms";
import { mergeValue, templateOf } from "@/lib/cms/merge";
import { fieldKind, imageOnly } from "@/lib/cms/schema";
import { mediaKind } from "@/lib/media-kind";
import { atLimit, rateLimited } from "@/lib/spam";
import { sendPasswordReset, sendSecurityNotice } from "@/lib/email";
import { newTotpSecret, verifyTotp } from "@/lib/totp";

// ---------- sign in ----------

// Wrong passwords for one login, from anywhere in the world. Stops guessing spread over many computers.
// A browser that has signed in to this login before is let past, so an attacker can't lock its owner out.
const MAX_WRONG = 20;
const WRONG_WINDOW = 15 * 60 * 1000;

/** Tell someone about a change to their login. Runs after the page has answered, so nobody waits for the email. */
function tellOwner(to: { email: string; name: string } | null, what: string) {
  after(() => sendSecurityNotice(to, what));
}

export async function login(formData: FormData) {
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (await rateLimited(ip, 10, 15 * 60 * 1000, "login")) redirect("/admin/login?error=wait");
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const password = String(formData.get("password") || "");
  const code = String(formData.get("code") || "");
  const wrong = async (error: string): Promise<never> => {
    await rateLimited(email, MAX_WRONG, WRONG_WINDOW, "login-wrong");
    redirect(`/admin/login?error=${error}`);
  };
  if (email === OWNER_LOGIN) {
    if (!(await knownDevice(OWNER_LOGIN)) && (await atLimit(email, MAX_WRONG, WRONG_WINDOW, "login-wrong"))) redirect("/admin/login?error=wait");
    if (!masterPasswordMatches(password)) return wrong("1");
    // Once a named owner uses two-step login, the shared master password stops working
    // (set ADMIN_ALLOW_MASTER=1 in the server settings to get back in if every owner loses their phone).
    if (process.env.ADMIN_ALLOW_MASTER !== "1" && (await listAdminUsers()).some((u) => u.role === "owner" && u.active && u.totp_enabled))
      redirect("/admin/login?error=master-off");
    await logActivity("Owner (master password)", "Signed in");
    if (!(await knownDevice(OWNER_LOGIN))) tellOwner(null, "Someone signed in to the website admin with the master owner password, on a device it hasn’t been used on before.");
    await rememberDevice(OWNER_LOGIN);
    await startSession(OWNER_LOGIN, "owner");
    redirect("/admin");
  }
  const user = email ? await getAdminUserByEmail(email) : null;
  if (!(user && (await knownDevice(user.id))) && (await atLimit(email, MAX_WRONG, WRONG_WINDOW, "login-wrong"))) redirect("/admin/login?error=wait");
  if (!user || !user.active || !verifyPassword(password, user.password_hash)) return wrong("1");
  if (user.totp_enabled && user.totp_secret && !verifyTotp(user.totp_secret, code)) return code ? wrong("code") : redirect("/admin/login?error=need-code");
  await updateAdminUser(user.id, { last_login_at: new Date().toISOString() });
  await logActivity(user.name || user.email, "Signed in");
  if (!(await knownDevice(user.id))) tellOwner(user, "Someone signed in to your AngelCheck admin login on a device it hasn’t been used on before.");
  await rememberDevice(user.id);
  await startSession(user.id, user.role, user.password_hash);
  redirect("/admin");
}

export async function requestPasswordReset(formData: FormData) {
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (await rateLimited(ip, 5, 60 * 60 * 1000, "reset")) redirect("/admin/forgot?sent=1");
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const user = email && email !== OWNER_LOGIN ? await getAdminUserByEmail(email) : null;
  if (user && user.active && !(await rateLimited(user.email, 3, 60 * 60 * 1000, "reset-to"))) {
    const base = (process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000")).replace(/\/$/, "");
    await sendPasswordReset(user.email, user.name, `${base}/admin/reset?token=${resetToken(user.id, user.password_hash)}`);
  }
  // Same answer either way, so the form can't be used to discover which emails have logins.
  redirect("/admin/forgot?sent=1");
}

export async function completePasswordReset(formData: FormData) {
  const token = String(formData.get("token") || "");
  const password = String(formData.get("password") || "");
  const t = readResetToken(token);
  const user = t ? await getAdminUser(t.id) : null;
  if (!t || !user || !user.active || !resetTokenMatches(t, user.password_hash)) redirect("/admin/reset?invalid=1");
  const problem = passwordProblem(password);
  if (problem) redirect(`/admin/reset?token=${encodeURIComponent(token)}&error=${encodeURIComponent(problem)}`);
  await updateAdminUser(user.id, { password_hash: hashPassword(password) });
  await logActivity(user.name || user.email, "Password reset by email link");
  tellOwner(user, "The password for your AngelCheck admin login was changed using a reset link.");
  redirect("/admin/login?reset=1");
}

export async function logout() {
  await endSession();
  redirect("/admin/login");
}

// ---------- website content ----------

type Defaults = Record<string, Record<string, unknown>>;

function sectionDefault(key: string) {
  const [page, section, extra] = key.split(".");
  if (extra !== undefined) return undefined;
  return (defaults as Defaults)[page]?.[section];
}

function refreshSite() {
  updateTag("cms");
  revalidatePath("/", "layout");
}

const MEDIA_OK = /^(\/(?!\/)|https:\/\/([a-z0-9-]+\.supabase\.co\/storage\/v1\/object\/public\/|images\.pexels\.com\/))/i;
const LINK_OK = /^(\/|#|https?:\/\/|mailto:|tel:)/i;

/** Keep image addresses to ones the site can show, and links to safe kinds. Bad values fall back to the default. */
function tidy(def: unknown, val: unknown, key = ""): unknown {
  if (Array.isArray(def) && Array.isArray(val)) {
    const tpl = templateOf(def);
    return val.map((v, i) => tidy(def[i] ?? tpl, v, key));
  }
  if (def && typeof def === "object" && val && typeof val === "object") {
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(val as object)) out[k] = tidy((def as Record<string, unknown>)[k], (val as Record<string, unknown>)[k], k);
    return out;
  }
  if (typeof val === "string" && typeof def === "string") {
    const v = val.trim();
    const kind = fieldKind(key, def);
    if ((kind === "image" || kind === "video" || kind === "captions") && v && !MEDIA_OK.test(v)) return def;
    if (kind === "image" && v && imageOnly(key) && mediaKind(v) === "video") return def;
    if (kind === "link" && v && !LINK_OK.test(v)) return def;
    return val;
  }
  return val;
}

export type SaveResult = { ok: true; savedAt: string; value: unknown; hidden: boolean } | { ok: false; error: string };

/** Save one section. The value is checked against the default's shape before it is stored. */
export async function saveSection(key: string, value: unknown, hidden: boolean): Promise<SaveResult> {
  const me = await requireAdmin();
  const def = sectionDefault(key);
  if (def === undefined) return { ok: false, error: "Unknown section." };
  const clean = tidy(def, mergeValue(def, value));
  if (JSON.stringify(clean).length > 400_000) return { ok: false, error: "This section is too large to save." };
  try {
    await saveCmsRow(key, clean, !!hidden, me.name || me.email);
    await deleteCmsDraft(key).catch(() => undefined);
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not save." };
  }
  refreshSite();
  return { ok: true, savedAt: new Date().toISOString(), value: clean, hidden: !!hidden };
}

/** Show or hide a section without touching its text. */
export async function setSectionHidden(key: string, hidden: boolean): Promise<SaveResult> {
  await requireAdmin();
  const def = sectionDefault(key);
  if (def === undefined) return { ok: false, error: "Unknown section." };
  const row = (await listCmsRows()).find((r) => r.key === key);
  return saveSection(key, row ? row.value : def, hidden);
}

/** Go back to the original wording (the section stays visible). */
export async function resetSection(key: string): Promise<SaveResult> {
  const me = await requireAdmin();
  const def = sectionDefault(key);
  if (def === undefined) return { ok: false, error: "Unknown section." };
  await deleteCmsRow(key, me.name || me.email);
  await deleteCmsDraft(key).catch(() => undefined);
  refreshSite();
  return { ok: true, savedAt: new Date().toISOString(), value: def, hidden: false };
}

export type DraftResult = { ok: true; savedAt: string; value: unknown; hidden: boolean } | { ok: false; error: string };

/** Save work in progress without changing the website. Publish puts it live. */
export async function saveDraft(key: string, value: unknown, hidden: boolean): Promise<DraftResult> {
  const me = await requireAdmin();
  const def = sectionDefault(key);
  if (def === undefined) return { ok: false, error: "Unknown section." };
  const clean = tidy(def, mergeValue(def, value));
  if (JSON.stringify(clean).length > 400_000) return { ok: false, error: "This section is too large to save." };
  try {
    const row = await saveCmsDraft(key, clean, !!hidden, me.name || me.email);
    return { ok: true, savedAt: row.saved_at, value: clean, hidden: !!hidden };
  } catch (e) {
    const m = e instanceof Error ? e.message : "";
    return { ok: false, error: /cms_drafts/.test(m) ? "Drafts need the latest database update (migration 0008)." : m || "Could not save the draft." };
  }
}

/** Throw away the draft; the website keeps what is published. */
export async function discardDraft(key: string): Promise<{ ok: boolean }> {
  await requireAdmin();
  if (sectionDefault(key) === undefined) return { ok: false };
  await deleteCmsDraft(key);
  return { ok: true };
}

/** Put every saved draft live at once. */
export async function publishAllDrafts() {
  const me = await requireAdmin();
  const drafts = await listCmsDrafts();
  let n = 0;
  for (const d of drafts) {
    const def = sectionDefault(d.key);
    if (def === undefined) {
      await deleteCmsDraft(d.key);
      continue;
    }
    await saveCmsRow(d.key, tidy(def, mergeValue(def, d.value)), !!d.hidden, me.name || me.email);
    await deleteCmsDraft(d.key);
    n++;
  }
  refreshSite();
  redirect(`/admin/content?published=${n}`);
}

export async function sectionHistory(key: string): Promise<CmsRevision[]> {
  await requireAdmin();
  return listCmsRevisions(key, 30);
}

export async function restoreRevision(id: number): Promise<SaveResult> {
  await requireAdmin();
  const rev = await getCmsRevision(id);
  if (!rev) return { ok: false, error: "That version no longer exists." };
  if (rev.value === null) return resetSection(rev.key);
  return saveSection(rev.key, rev.value, rev.hidden);
}

// ---------- media ----------

const IMAGE_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "image/avif": "avif" };

export async function uploadImage(formData: FormData): Promise<{ ok: true; item: MediaItem } | { ok: false; error: string }> {
  await requireAdmin();
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "Choose an image first." };
  const ext = IMAGE_TYPES[file.type];
  if (!ext) return { ok: false, error: "Please upload a JPG, PNG, WebP, GIF or AVIF image." };
  if (file.size > 4 * 1024 * 1024) return { ok: false, error: "That image is over 4 MB. Please use a smaller photo." };
  const base =
    file.name
      .replace(/\.[^.]+$/, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 50) || "image";
  const name = `${base}-${Date.now().toString(36)}.${ext}`;
  try {
    const item = await uploadMedia(name, Buffer.from(await file.arrayBuffer()), file.type);
    revalidatePath("/admin/media");
    return { ok: true, item };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Upload failed." };
  }
}

const FILE_TYPES = {
  video: { exts: ["mp4", "webm"], max: 50 * 1024 * 1024, error: "Please upload an MP4 or WebM film of 50 MB or less." },
  captions: { exts: ["vtt"], max: 1024 * 1024, error: "Please upload a WebVTT captions file (.vtt) of 1 MB or less." },
  gif: { exts: ["gif"], max: 20 * 1024 * 1024, error: "Please upload a GIF of 20 MB or less. For anything longer, a short MP4 video looks better and loads faster." },
};

/**
 * Start uploading a film or captions file. With Supabase the browser sends the file straight to storage
 * (films are too big to pass through the site); without it the file goes to the local admin upload route.
 */
export async function startFileUpload(
  kind: "video" | "captions" | "gif",
  fileName: string,
  size: number,
): Promise<{ ok: true; mode: "direct"; uploadUrl: string; url: string } | { ok: true; mode: "local"; name: string } | { ok: false; error: string }> {
  await requireAdmin();
  const rule = FILE_TYPES[kind];
  if (!rule) return { ok: false, error: "Unknown file type." };
  const ext = (fileName.match(/\.([a-z0-9]+)$/i)?.[1] || "").toLowerCase();
  if (!rule.exts.includes(ext) || !(size > 0) || size > rule.max) return { ok: false, error: rule.error };
  const base =
    fileName
      .replace(/\.[^.]+$/, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 50) || kind;
  const name = `${base}-${Date.now().toString(36)}.${ext}`;
  try {
    const ticket = await mediaUploadTicket(name);
    if (ticket) return { ok: true, mode: "direct", ...ticket };
    if (liveWithoutDatabase()) return { ok: false, error: NO_DB_MESSAGE };
    return { ok: true, mode: "local", name };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Upload failed." };
  }
}

export async function listImages(): Promise<MediaItem[]> {
  await requireAdmin();
  return listMedia();
}

export async function removeImage(name: string) {
  await requireAdmin();
  if (!/^[a-z0-9._-]+$/i.test(name)) return;
  await deleteMedia(name);
  revalidatePath("/admin/media");
}

// ---------- requests & payments ----------

const who = (me: { name: string; email: string }) => me.name || me.email;

export async function setStatus(formData: FormData) {
  const me = await requireAdmin();
  const id = String(formData.get("id"));
  const status = String(formData.get("status")) as EnquiryStatus;
  if (!["new", "screening", "accepted", "declined", "closed"].includes(status)) return;
  await updateEnquiryStatus(id, status);
  await logActivity(who(me), `Status changed to ${status}`, id);
  revalidatePath("/admin/requests");
  revalidatePath("/admin");
}

export async function makePaymentLink(formData: FormData) {
  // Only owners can ask customers for money.
  const me = await requireAdmin("owner");
  const id = String(formData.get("id"));
  const planId = String(formData.get("plan_id"));
  const founding = formData.get("founding") === "on";
  const enquiry = await getEnquiry(id);
  const plan = await getPlan(planId);
  if (!enquiry || !plan) redirect("/admin/requests?error=link");
  // Payment links only after the request has been screened and accepted.
  if (enquiry.status !== "accepted") await updateEnquiryStatus(id, "accepted");
  const link = await createPaymentLink({
    enquiry_id: enquiry.id,
    plan_id: plan.id,
    customer_email: enquiry.email,
    customer_name: enquiry.full_name,
    founding_offer: founding,
  });
  await logActivity(who(me), `Payment link created for ${plan.name}${founding ? " (founding offer)" : ""}`, enquiry.id);
  redirect(`/admin/payments?created=${link.token}`);
}

// ---------- plans & prices ----------

const PLAN_KINDS = ["subscription", "international", "one-off"] as const;

/** Save a plan, or create one when the id is "new". */
export async function updatePlan(formData: FormData) {
  // Prices are owner-only.
  const me = await requireAdmin("owner");
  const id = String(formData.get("id"));
  const isNew = id === "new";
  const name = String(formData.get("name") || "").trim().slice(0, 80);
  const kindIn = String(formData.get("kind") || "");
  const kind = (PLAN_KINDS as readonly string[]).includes(kindIn) ? (kindIn as (typeof PLAN_KINDS)[number]) : null;
  let plan = isNew ? null : await getPlan(id);
  if (!isNew && !plan) return;
  if (isNew) {
    if (!name || !kind) redirect("/admin/plans?error=" + encodeURIComponent("Give the new plan a name and a type."));
    const all = await getPlans({ includeDeleted: true });
    const base = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "plan";
    let newId = base;
    for (let n = 2; all.some((p) => p.id === newId); n++) newId = `${base}-${n}`;
    plan = { id: newId, kind: kind!, name, summary: "", allowance: "", features: [], standardPence: 0, introPence: null, active: false, sort: Math.max(0, ...all.map((p) => p.sort)) + 1 };
  }
  const p = plan!;
  const pounds = (v: FormDataEntryValue | null) => {
    const n = Math.round(parseFloat(String(v ?? "").replace(/[£,\s]/g, "")) * 100);
    return Number.isFinite(n) && n > 0 ? n : null;
  };
  const standard = pounds(formData.get("standard")) ?? p.standardPence;
  if (!standard) redirect("/admin/plans?error=" + encodeURIComponent("Please enter a standard price above £0.") + (isNew ? "" : `&open=${encodeURIComponent(id)}`));
  const intro = pounds(formData.get("intro"));
  const features = String(formData.get("features") ?? "")
    .split("\n")
    .map((f) => f.trim())
    .filter(Boolean)
    .slice(0, 20)
    .map((f) => f.slice(0, 200));
  const sort = Number(formData.get("sort"));
  const next = {
    ...p,
    kind: kind ?? p.kind,
    name: name || p.name,
    allowance: String(formData.get("allowance") ?? p.allowance).slice(0, 120),
    summary: String(formData.get("summary") ?? p.summary).slice(0, 300),
    features: formData.has("features") ? features : p.features,
    standardPence: standard,
    introPence: intro && intro < standard ? intro : null,
    active: formData.get("active") === "on",
    highlight: formData.get("highlight") === "on",
    sort: Number.isFinite(sort) && formData.get("sort") !== "" && formData.get("sort") !== null ? sort : p.sort,
    deletedAt: null,
  };
  await savePlan(next);
  updateTag("plans");
  await logActivity(who(me), `${isNew ? "Plan created" : "Plan updated"}: ${next.name}`, `plan:${next.id}`, { standard, intro: next.introPence, was: isNew ? null : { standard: p.standardPence, intro: p.introPence } });
  revalidatePath("/", "layout");
  redirect("/admin/plans?saved=" + encodeURIComponent(next.name));
}

/** Delete a plan. It disappears from the admin and the website; old payments keep working. It can be restored. */
export async function deletePlan(formData: FormData) {
  const me = await requireAdmin("owner");
  const id = String(formData.get("id"));
  const plan = await getPlan(id);
  if (!plan) return;
  await savePlan({ ...plan, active: false, highlight: false, deletedAt: new Date().toISOString() });
  updateTag("plans");
  await logActivity(who(me), `Plan deleted: ${plan.name}`, `plan:${id}`);
  revalidatePath("/", "layout");
  redirect("/admin/plans?deleted=" + encodeURIComponent(id) + (plan.active ? "&was=on" : ""));
}

/** Undo a delete. The plan comes back switched off, so you can check it before showing it again. */
export async function restorePlan(formData: FormData) {
  const me = await requireAdmin("owner");
  const id = String(formData.get("id"));
  const plan = await getPlan(id);
  if (!plan) return;
  await savePlan({ ...plan, deletedAt: null, active: formData.get("show") === "on" ? true : plan.active });
  updateTag("plans");
  await logActivity(who(me), `Plan restored: ${plan.name}`, `plan:${id}`);
  revalidatePath("/", "layout");
  redirect("/admin/plans?saved=" + encodeURIComponent(plan.name) + "&open=" + encodeURIComponent(id));
}

// ---------- team logins ----------

export async function createUser(formData: FormData) {
  const me = await requireAdmin("owner");
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const name = String(formData.get("name") || "").trim().slice(0, 80);
  const role = (formData.get("role") === "owner" ? "owner" : "editor") as AdminRole;
  const password = String(formData.get("password") || "");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !name) redirect("/admin/users?error=" + encodeURIComponent("Enter a name and a valid email."));
  const problem = passwordProblem(password);
  if (problem) redirect("/admin/users?error=" + encodeURIComponent(problem));
  if (await getAdminUserByEmail(email)) redirect("/admin/users?error=" + encodeURIComponent("That email already has a login."));
  await createAdminUser({ email, name, role, password_hash: hashPassword(password) });
  await logActivity(who(me), `Login created (${role})`, email);
  revalidatePath("/admin/users");
  redirect("/admin/users?saved=" + encodeURIComponent(`Login created for ${name}.`));
}

async function ownersLeft(exceptId: string) {
  return (await listAdminUsers()).filter((u) => u.role === "owner" && u.active && u.id !== exceptId).length;
}

export async function updateUser(formData: FormData) {
  const me = await requireAdmin("owner");
  const id = String(formData.get("id"));
  const user = await getAdminUser(id);
  if (!user) redirect("/admin/users");
  const role = (formData.get("role") === "owner" ? "owner" : "editor") as AdminRole;
  const active = formData.get("active") === "on";
  const name = String(formData.get("name") || user.name).trim().slice(0, 80);
  if (user.id === me.id && (!active || role !== "owner")) redirect("/admin/users?error=" + encodeURIComponent("You can’t remove your own owner access."));
  await updateAdminUser(id, { role, active, name });
  await logActivity(who(me), `Login updated: ${role}${active ? "" : ", turned off"}`, user.email);
  revalidatePath("/admin/users");
  redirect("/admin/users?saved=" + encodeURIComponent(`Saved ${name}.`));
}

export async function resetUserPassword(formData: FormData) {
  const me = await requireAdmin("owner");
  const id = String(formData.get("id"));
  const user = await getAdminUser(id);
  if (!user) redirect("/admin/users");
  const password = String(formData.get("password") || "");
  const problem = passwordProblem(password);
  if (problem) redirect("/admin/users?error=" + encodeURIComponent(problem));
  const password_hash = hashPassword(password);
  await updateAdminUser(id, { password_hash });
  if (id === me.id) await startSession(id, user.role, password_hash); // stay signed in here
  await logActivity(who(me), "Password changed for a team member", user.email);
  tellOwner(user, `${who(me)} set a new password for your AngelCheck admin login.`);
  redirect("/admin/users?saved=" + encodeURIComponent("Password changed. Share it with them privately."));
}

export async function removeUser(formData: FormData) {
  const me = await requireAdmin("owner");
  const id = String(formData.get("id"));
  if (id === me.id) redirect("/admin/users?error=" + encodeURIComponent("You can’t delete your own login."));
  const user = await getAdminUser(id);
  if (user?.role === "owner" && (await ownersLeft(id)) === 0 && !me.master)
    redirect("/admin/users?error=" + encodeURIComponent("Keep at least one owner login."));
  await deleteAdminUser(id);
  await logActivity(who(me), "Login deleted", user?.email ?? id);
  revalidatePath("/admin/users");
  redirect("/admin/users?saved=" + encodeURIComponent("Login deleted."));
}

export async function changeMyPassword(formData: FormData) {
  const me = await requireAdmin();
  if (me.master) redirect("/admin/account?error=" + encodeURIComponent("The master owner password is set in ADMIN_PASSWORD on the server."));
  const user = await getAdminUser(me.id);
  const current = String(formData.get("current") || "");
  const next = String(formData.get("password") || "");
  if (!user || !verifyPassword(current, user.password_hash)) redirect("/admin/account?error=" + encodeURIComponent("Your current password is wrong."));
  const problem = passwordProblem(next);
  if (problem) redirect("/admin/account?error=" + encodeURIComponent(problem));
  const password_hash = hashPassword(next);
  await updateAdminUser(me.id, { password_hash });
  await startSession(me.id, user.role, password_hash); // stay signed in here; every other device is signed out
  await logActivity(who(me), "Changed their password");
  tellOwner(user, "The password for your AngelCheck admin login was changed.");
  redirect("/admin/account?saved=" + encodeURIComponent("Password changed. Any other device using this login has been signed out."));
}

// ---------- privacy (GDPR) ----------

/** Erase everything about one person. Payments are kept for the accounts but their name and email are removed. */
export async function erasePersonAction(formData: FormData) {
  const me = await requireAdmin("owner");
  const email = String(formData.get("email") || "").trim().toLowerCase();
  if (!/@/.test(email)) redirect("/admin/privacy?error=" + encodeURIComponent("Enter the person’s email."));
  if (formData.get("confirm") !== "on") redirect(`/admin/privacy?email=${encodeURIComponent(email)}&error=${encodeURIComponent("Tick the box to confirm the erasure.")}`);
  const app = await inApp(email).catch(ignoreMissingApp);
  if (app?.stop) redirect(`/admin/privacy?email=${encodeURIComponent(email)}&error=${encodeURIComponent(app.stop)}`);
  const n = await erasePerson(email, formData.get("worries") === "on");
  await logActivity(who(me), `Erased a person’s data (${n.enquiries} requests, ${n.payments} payments anonymised${app ? ", and their app details" : ""})`, "privacy");
  revalidatePath("/admin", "layout");
  redirect("/admin/privacy?saved=" + encodeURIComponent(`Erased: ${n.enquiries} requests deleted, ${n.payments} payment records anonymised${app ? ", and everything of theirs in the app deleted" : ""}.`));
}

export async function runCleanupNow() {
  const me = await requireAdmin("owner");
  const months = Number((await getContent()).settings.privacy.retentionMonths) || 0;
  const n = await purgeOldEnquiries(months);
  await logActivity(who(me), `Clean-up run: ${n} old requests deleted`, "privacy");
  redirect("/admin/privacy?saved=" + encodeURIComponent(months ? `${n} closed or declined requests older than ${months} months deleted.` : "Automatic deletion is off (0 months)."));
}

// ---------- two-step login ----------

export async function startTwoStep() {
  const me = await requireAdmin();
  if (me.master) redirect("/admin/account");
  await updateAdminUser(me.id, { totp_secret: newTotpSecret(), totp_enabled: false });
  redirect("/admin/account?setup=1");
}

export async function confirmTwoStep(formData: FormData) {
  const me = await requireAdmin();
  const user = me.master ? null : await getAdminUser(me.id);
  if (!user?.totp_secret) redirect("/admin/account");
  if (!verifyTotp(user.totp_secret, String(formData.get("code") || ""))) redirect("/admin/account?setup=1&error=" + encodeURIComponent("That code didn’t match. Check your phone’s time is set automatically and try the newest code."));
  await updateAdminUser(user.id, { totp_enabled: true });
  await logActivity(who(me), "Turned on two-step login");
  redirect("/admin/account?saved=" + encodeURIComponent("Two-step login is on. You’ll need a code from your app each time you sign in."));
}

export async function turnOffTwoStep(formData: FormData) {
  const me = await requireAdmin();
  const user = me.master ? null : await getAdminUser(me.id);
  if (!user?.totp_secret || !user.totp_enabled) redirect("/admin/account");
  if (!verifyTotp(user.totp_secret, String(formData.get("code") || ""))) redirect("/admin/account?error=" + encodeURIComponent("That code didn’t match."));
  await updateAdminUser(user.id, { totp_enabled: false, totp_secret: null });
  await logActivity(who(me), "Turned off two-step login");
  tellOwner(user, "Two-step login was turned off for your AngelCheck admin login.");
  redirect("/admin/account?saved=" + encodeURIComponent("Two-step login is off."));
}

/** Owners can turn off another person’s two-step login if they lose their phone. */
export async function resetUserTwoStep(formData: FormData) {
  const me = await requireAdmin("owner");
  const id = String(formData.get("id"));
  const user = await getAdminUser(id);
  if (!user) redirect("/admin/users");
  await updateAdminUser(id, { totp_enabled: false, totp_secret: null });
  await logActivity(who(me), "Turned off two-step login for a team member", user.email);
  tellOwner(user, `${who(me)} turned off two-step login for your AngelCheck admin login.`);
  redirect("/admin/users?saved=" + encodeURIComponent(`Two-step login turned off for ${user.name}. Ask them to set it up again.`));
}
