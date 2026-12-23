import "server-only";
import crypto from "crypto";
import { countHits, recordHit } from "./db";

// Basic spam controls: honeypot, minimum fill time and per-IP rate limiting.
const hits = new Map<string, number[]>();

/**
 * Too many attempts from this visitor? Counted in Supabase so the limit holds on Vercel,
 * where each request can land on a different server. Falls back to memory locally.
 * IP addresses are stored only as a one-way hash.
 */
export async function rateLimited(ip: string, limit = 8, windowMs = 10 * 60 * 1000, scope = "form"): Promise<boolean> {
  const bucket = bucketFor(ip, scope);
  try {
    const n = await recordHit(bucket, windowMs);
    if (n !== null) return n > limit;
  } catch (e) {
    console.error("[rate]", e);
  }
  return memoryLimited(bucket, limit, windowMs);
}

const bucketFor = (who: string, scope: string) =>
  `${scope}:${crypto.createHash("sha256").update(`${who}::${process.env.ADMIN_SESSION_SECRET || process.env.ADMIN_PASSWORD || "angelcheck"}`).digest("hex").slice(0, 32)}`;

/** Has this person already reached the limit? Only looks; use rateLimited() to count an attempt. */
export async function atLimit(who: string, limit: number, windowMs: number, scope: string): Promise<boolean> {
  const bucket = bucketFor(who, scope);
  try {
    const n = await countHits(bucket, windowMs);
    if (n !== null) return n >= limit;
  } catch (e) {
    console.error("[rate]", e);
  }
  return (hits.get(bucket) ?? []).filter((t) => Date.now() - t < windowMs).length >= limit;
}

function memoryLimited(ip: string, limit: number, windowMs: number) {
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter((t) => now - t < windowMs);
  list.push(now);
  hits.set(ip, list);
  return list.length > limit;
}

export function looksLikeBot(body: Record<string, unknown>) {
  const hp = [body.ac_hp, body.website].find((v) => typeof v === "string" && v.trim() !== "");
  if (hp) {
    console.warn("[spam] honeypot filled; submission dropped");
    return true;
  }
  const started = Number(body._started);
  if (Number.isFinite(started) && started > 0 && Date.now() - started < 800) {
    console.warn("[spam] sent too fast after page load; submission dropped");
    return true;
  }
  return false;
}

export function clientIp(req: Request) {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "local"
  );
}

/**
 * Checks a Cloudflare Turnstile token. Passes when Turnstile isn't fully set up (it needs both keys:
 * with only the secret, no form could ever be sent) or when Cloudflare itself can't be reached,
 * so an outage there never stops a family asking for help.
 */
export async function humanCheck(token: unknown, ip: string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret || !process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY) return true;
  if (typeof token !== "string" || !token) return false;
  try {
    const body = new URLSearchParams({ secret, response: token });
    if (ip && ip !== "local") body.set("remoteip", ip);
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body, signal: AbortSignal.timeout(5000) });
    if (res.status >= 500) throw new Error(`Turnstile answered ${res.status}`);
    const json = (await res.json()) as { success?: boolean };
    return !!json.success;
  } catch (e) {
    console.error("[turnstile] could not check, letting the form through", e);
    return true;
  }
}
