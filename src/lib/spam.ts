import "server-only";

// Basic spam controls: honeypot, minimum fill time and per-IP rate limiting.
const hits = new Map<string, number[]>();

export function rateLimited(ip: string, limit = 8, windowMs = 10 * 60 * 1000) {
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter((t) => now - t < windowMs);
  list.push(now);
  hits.set(ip, list);
  return list.length > limit;
}

export function looksLikeBot(body: Record<string, unknown>) {
  if (typeof body.website === "string" && body.website.trim() !== "") return true; // honeypot
  const started = Number(body._started);
  if (Number.isFinite(started) && started > 0 && Date.now() - started < 2500) return true;
  return false;
}

export function clientIp(req: Request) {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "local"
  );
}
