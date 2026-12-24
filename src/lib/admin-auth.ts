import "server-only";
import crypto from "crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getAdminUser, type AdminRole } from "./db";

/**
 * Admin sign-in.
 * - Website logins (email + password) live in the admin_users table, hashed with scrypt.
 * - ADMIN_PASSWORD is the owner's master password: sign in with the username "owner"
 *   to set up the first logins or recover access. Keep it secret.
 */

export const ADMIN_COOKIE = "ac_admin";
const MAX_AGE = 60 * 60 * 12; // 12 hours
export const OWNER_LOGIN = "owner";

function master() {
  return process.env.ADMIN_PASSWORD || "";
}

function secret() {
  return (process.env.ADMIN_SESSION_SECRET || master()) + "::angelcheck-admin";
}

function sign(value: string) {
  return crypto.createHmac("sha256", secret()).update(value).digest("hex");
}

function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

export function adminConfigured() {
  return master().length >= 8;
}

export function masterPasswordMatches(pw: string) {
  return adminConfigured() && safeEqual(pw, master());
}

export function hashPassword(pw: string) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(pw, salt, 64).toString("hex");
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(pw: string, stored: string) {
  const [kind, salt, hash] = stored.split("$");
  if (kind !== "scrypt" || !salt || !hash) return false;
  const test = crypto.scryptSync(pw, salt, 64).toString("hex");
  return safeEqual(test, hash);
}

export function passwordProblem(pw: string) {
  if (pw.length < 10) return "Use at least 10 characters.";
  if (!/[a-zA-Z]/.test(pw) || !/[0-9]/.test(pw)) return "Use letters and at least one number.";
  return null;
}

// ---------- password reset links ----------
// The link is signed and includes a fingerprint of the current password, so it stops
// working once the password is changed, and expires after an hour.
const RESET_TTL = 60 * 60 * 1000;

export function resetToken(id: string, passwordHash: string) {
  const exp = (Date.now() + RESET_TTL).toString();
  const sig = sign(`reset.${id}.${exp}.${passwordHash}`);
  return Buffer.from(`${id}.${exp}.${sig}`).toString("base64url");
}

export function readResetToken(token: string): { id: string; exp: number; sig: string } | null {
  try {
    const [id, exp, sig] = Buffer.from(token, "base64url").toString().split(".");
    if (!id || !exp || !sig || Number(exp) < Date.now()) return null;
    return { id, exp: Number(exp), sig };
  } catch {
    return null;
  }
}

export function resetTokenMatches(t: { id: string; exp: number; sig: string }, passwordHash: string) {
  return safeEqual(sign(`reset.${t.id}.${t.exp}.${passwordHash}`), t.sig);
}

export type AdminSession = { id: string; name: string; email: string; role: AdminRole; master: boolean };

/** Changes whenever the password does, so a new password signs out every other device. */
const fingerprint = (credential: string) => sign(`session.${credential}`).slice(0, 32);

/** passwordHash: the login's stored hash. Leave it out for the master login. */
export async function startSession(id: string, role: AdminRole, passwordHash = master()) {
  const issued = Date.now().toString();
  const body = `${id}.${role}.${issued}.${fingerprint(passwordHash)}`;
  const jar = await cookies();
  jar.set(ADMIN_COOKIE, `${body}.${sign(body)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  });
}

// ---------- known devices ----------
// A long-lived signed cookie remembers that this browser has signed in to this login before.
// It never signs anyone in. It decides whether to send a "new sign-in" email.
const deviceCookie = (id: string) => `ac_known_${sign(`device-name.${id}`).slice(0, 12)}`;

export async function knownDevice(id: string) {
  const v = (await cookies()).get(deviceCookie(id))?.value;
  return !!v && safeEqual(v, sign(`device.${id}`));
}

export async function rememberDevice(id: string) {
  (await cookies()).set(deviceCookie(id), sign(`device.${id}`), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/admin",
    maxAge: 60 * 60 * 24 * 365,
  });
}

export async function endSession() {
  const jar = await cookies();
  jar.delete(ADMIN_COOKIE);
}

/** The signed-in admin, or null. Website logins are re-checked so a deactivated login stops working at once. */
export async function getAdminSession(): Promise<AdminSession | null> {
  if (!adminConfigured()) return null;
  const jar = await cookies();
  const v = jar.get(ADMIN_COOKIE)?.value;
  if (!v) return null;
  const parts = v.split(".");
  if (parts.length !== 5) return null;
  const [id, role, issued, print, sig] = parts;
  if (!safeEqual(sign(`${id}.${role}.${issued}.${print}`), sig)) return null;
  if (Date.now() - Number(issued) > MAX_AGE * 1000) return null;
  if (id === OWNER_LOGIN) return !safeEqual(print, fingerprint(master())) ? null : { id, name: "Owner", email: OWNER_LOGIN, role: "owner", master: true };
  const user = await getAdminUser(id);
  if (!user || !user.active || !safeEqual(print, fingerprint(user.password_hash))) return null;
  return { id: user.id, name: user.name, email: user.email, role: user.role, master: false };
}

export async function isAdmin() {
  return !!(await getAdminSession());
}

/** Use at the top of admin pages and actions. Owners can do everything; editors can edit content and handle requests. */
export async function requireAdmin(role: AdminRole = "editor"): Promise<AdminSession> {
  const s = await getAdminSession();
  if (!s) redirect("/admin/login");
  if (role === "owner" && s.role !== "owner") redirect("/admin?denied=1");
  return s;
}
