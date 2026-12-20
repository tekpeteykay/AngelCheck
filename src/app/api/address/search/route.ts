import { addressSearchEnabled, searchAddresses } from "@/lib/address-lookup";
import { clientIp, rateLimited } from "@/lib/spam";

// Address suggestions while someone types. Rate-limited per visitor so nobody can use up the lookup credits.
export async function GET(req: Request) {
  if (!addressSearchEnabled()) return Response.json({ enabled: false, hits: [] }, { status: 404 });
  const q = (new URL(req.url).searchParams.get("q") || "").trim().slice(0, 100);
  if (q.length < 3) return Response.json({ hits: [] });
  if (await rateLimited(clientIp(req), 120, 10 * 60_000, "address")) return Response.json({ error: "busy", hits: [] }, { status: 429 });
  try {
    return Response.json({ hits: await searchAddresses(q) }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("[address]", e);
    return Response.json({ error: "unavailable", hits: [] }, { status: 502 });
  }
}
