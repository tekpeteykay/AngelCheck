import { CLOSEST, drawTile, inUk } from "@/lib/app/map-tiles";

// One square of the map. It holds only public streets, never a person or a pin, so it needs no sign-in and Vercel can
// keep it close by for everyone. Pins are added on the phone (components/app/MapView.tsx).
export async function GET(_req: Request, ctx: RouteContext<"/connect/map/[look]/[z]/[x]/[y]">) {
  const p = await ctx.params;
  const [z, x, y] = [p.z, p.x, p.y].map((v) => (/^\d{1,6}$/.test(v) ? Number(v) : -1));
  if ((p.look !== "light" && p.look !== "dark") || z < 5 || z > CLOSEST || x < 0 || y < 0 || x >= 2 ** z || y >= 2 ** z || !inUk(z, x, y)) return new Response("Not found", { status: 404, headers: { "Cache-Control": "public, max-age=86400" } });
  try {
    return new Response(await drawTile(p.look, z, x, y), { headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=86400, s-maxage=604800, stale-while-revalidate=2592000" } });
  } catch (e) {
    console.warn("The map couldn't be drawn", e);
    return new Response("Not available", { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
