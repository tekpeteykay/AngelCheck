import { addressSearchEnabled, resolveAddress } from "@/lib/address-lookup";
import { clientIp, rateLimited } from "@/lib/spam";

// The full address for a chosen suggestion: first line, town and postcode.
export async function GET(req: Request, ctx: RouteContext<"/api/address/[id]">) {
  if (!addressSearchEnabled()) return Response.json({ enabled: false }, { status: 404 });
  const { id } = await ctx.params;
  if (!/^[\w|:.-]{1,120}$/.test(id)) return Response.json({ error: "bad id" }, { status: 400 });
  if (await rateLimited(clientIp(req), 40, 10 * 60_000, "address-pick")) return Response.json({ error: "busy" }, { status: 429 });
  try {
    const a = await resolveAddress(id);
    return a ? Response.json(a, { headers: { "Cache-Control": "no-store" } }) : Response.json({ error: "not found" }, { status: 404 });
  } catch (e) {
    console.error("[address]", e);
    return Response.json({ error: "unavailable" }, { status: 502 });
  }
}
