"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath, updateTag } from "next/cache";
import {
  OWNER_LOGIN,
  endSession,
  hashPassword,
  masterPasswordMatches,
  passwordProblem,
  readResetToken,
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
import { mergeValue, templateOf } from "@/lib/cms/merge";
import { fieldKind } from "@/lib/cms/schema";
import { rateLimited } from "@/lib/spam";
import { sendPasswordReset } from "@/lib/email";

// ---------- sign in ----------

export async function login(formData: FormData) {
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (await rateLimited(ip, 10, 15 * 60 * 1000, "login")) redirect("/admin/login?error=wait");
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const password = String(formData.get("password") || "");
  if (email === OWNER_LOGIN) {
    if (!masterPasswordMatches(password)) redirect("/admin/login?error=1");
    await startSession(OWNER_LOGIN, "owner");
    redirect("/admin");
  }
  const user = email ? await getAdminUserByEmail(email) : null;
  if (!user || !user.active || !verifyPassword(password, user.password_hash)) redirect("/admin/login?error=1");
  await updateAdminUser(user.id, { last_login_at: new Date().toISOString() });
  await startSession(user.id, user.role);
  redirect("/admin");
}

export async function requestPasswordReset(formData: FormData) {
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (await rateLimited(ip, 5, 60 * 60 * 1000, "reset")) redirect("/admin/forgot?sent=1");
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const user = email && email !== OWNER_LOGIN ? await getAdminUserByEmail(email) : null;
  if (user && user.active) {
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
  refreshSite();
  return { ok: true, savedAt: new Date().toISOString(), value: def, hidden: false };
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
};

/**
 * Start uploading a film or captions file. With Supabase the browser sends the file straight to storage
 * (films are too big to pass through the site); without it the file goes to the local admin upload route.
 */
export async function startFileUpload(
  kind: "video" | "captions",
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

export async function setStatus(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id"));
  const status = String(formData.get("status")) as EnquiryStatus;
  if (!["new", "screening", "accepted", "declined", "closed"].includes(status)) return;
  await updateEnquiryStatus(id, status);
  revalidatePath("/admin/requests");
  revalidatePath("/admin");
}

export async function makePaymentLink(formData: FormData) {
  await requireAdmin();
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
  redirect(`/admin/payments?created=${link.token}`);
}

// ---------- plans & prices ----------

export async function updatePlan(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id"));
  const plan = await getPlan(id);
  if (!plan) return;
  const pounds = (v: FormDataEntryValue | null) => {
    const n = Math.round(parseFloat(String(v ?? "").replace(/[£,\s]/g, "")) * 100);
    return Number.isFinite(n) && n > 0 ? n : null;
  };
  const standard = pounds(formData.get("standard")) ?? plan.standardPence;
  const intro = pounds(formData.get("intro"));
  const features = String(formData.get("features") ?? "")
    .split("\n")
    .map((f) => f.trim())
    .filter(Boolean)
    .slice(0, 20)
    .map((f) => f.slice(0, 200));
  const sort = Number(formData.get("sort"));
  await savePlan({
    ...plan,
    name: String(formData.get("name") || plan.name).slice(0, 80),
    allowance: String(formData.get("allowance") ?? plan.allowance).slice(0, 120),
    summary: String(formData.get("summary") ?? plan.summary).slice(0, 300),
    features: formData.has("features") ? features : plan.features,
    standardPence: standard,
    introPence: intro && intro < standard ? intro : null,
    active: formData.get("active") === "on",
    highlight: formData.get("highlight") === "on",
    sort: Number.isFinite(sort) && formData.get("sort") !== "" ? sort : plan.sort,
  });
  revalidatePath("/", "layout");
  redirect("/admin/plans?saved=" + encodeURIComponent(id));
}

// ---------- team logins ----------

export async function createUser(formData: FormData) {
  await requireAdmin("owner");
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const name = String(formData.get("name") || "").trim().slice(0, 80);
  const role = (formData.get("role") === "owner" ? "owner" : "editor") as AdminRole;
  const password = String(formData.get("password") || "");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !name) redirect("/admin/users?error=" + encodeURIComponent("Enter a name and a valid email."));
  const problem = passwordProblem(password);
  if (problem) redirect("/admin/users?error=" + encodeURIComponent(problem));
  if (await getAdminUserByEmail(email)) redirect("/admin/users?error=" + encodeURIComponent("That email already has a login."));
  await createAdminUser({ email, name, role, password_hash: hashPassword(password) });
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
  revalidatePath("/admin/users");
  redirect("/admin/users?saved=" + encodeURIComponent(`Saved ${name}.`));
}

export async function resetUserPassword(formData: FormData) {
  await requireAdmin("owner");
  const id = String(formData.get("id"));
  const password = String(formData.get("password") || "");
  const problem = passwordProblem(password);
  if (problem) redirect("/admin/users?error=" + encodeURIComponent(problem));
  await updateAdminUser(id, { password_hash: hashPassword(password) });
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
  await updateAdminUser(me.id, { password_hash: hashPassword(next) });
  redirect("/admin/account?saved=1");
}
