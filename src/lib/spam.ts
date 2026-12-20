import "server-only";
import crypto from "crypto";
import { recordHit } from "./db";

// Basic spam controls: honeypot, minimum fill time and per-IP rate limiting.
const hits = new Map<string, number[]>();

/**
 * Too many attempts from this visitor? Counted in Supabase so the limit holds on Vercel,
 * where each request can land on a different server. Falls back to memory locally.
 * IP addresses are stored only as a one-way hash.
 */
export async function rateLimited(ip: string, limit = 8, windowMs = 10 * 60 * 1000, scope = "form"): Promise<boolean> {
  const hashed = crypto.createHash("sha256").update(`${ip}::${process.env.ADMIN_SESSION_SECRET || process.env.ADMIN_PASSWORD || "angelcheck"}`).digest("hex").slice(0, 32);
  try {
    const n = await recordHit(`${scope}:${hashed}`, windowMs);
    if (n !== null) return n > limit;
  } catch (e) {
    console.error("[rate]", e);
  }
  return memoryLimited(`${scope}:${hashed}`, limit, windowMs);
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
  if (Number.isFinite(started) && started > 0 && Date.now() - started < 2500) {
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

/** Checks a Cloudflare Turnstile token. Passes when Turnstile isn't set up (no secret key). */
export async function humanCheck(token: unknown, ip: string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return true;
  if (typeof token !== "string" || !token) return false;
  try {
    const body = new URLSearchParams({ secret, response: token });
    if (ip && ip !== "local") body.set("remoteip", ip);
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body });
    const json = (await res.json()) as { success?: boolean };
    return !!json.success;
  } catch (e) {
    console.error("[turnstile]", e);
    return false;
  }
}
