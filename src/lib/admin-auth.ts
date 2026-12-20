import "server-only";
import crypto from "crypto";
import { cookies } from "next/headers";

const COOKIE = "ac_admin";

function secret() {
  return process.env.ADMIN_PASSWORD || "";
}

function sign(value: string) {
  return crypto.createHmac("sha256", secret() + "::angelcheck").update(value).digest("hex");
}

export function adminConfigured() {
  return secret().length >= 8;
}

export function passwordMatches(pw: string) {
  const a = Buffer.from(pw);
  const b = Buffer.from(secret());
  return adminConfigured() && a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function sessionValue() {
  const issued = Date.now().toString();
  return `${issued}.${sign(issued)}`;
}

export async function isAdmin() {
  if (!adminConfigured()) return false;
  const jar = await cookies();
  const v = jar.get(COOKIE)?.value;
  if (!v) return false;
  const [issued, sig] = v.split(".");
  if (!issued || !sig || sign(issued) !== sig) return false;
  return Date.now() - Number(issued) < 1000 * 60 * 60 * 12;
}

export const ADMIN_COOKIE = COOKIE;
