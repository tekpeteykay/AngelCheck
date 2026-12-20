import { databaseOk } from "@/lib/db";

// For an uptime monitor (e.g. UptimeRobot, Better Stack): checks the site and the database respond.
export const dynamic = "force-dynamic";

export async function GET() {
  const db = await databaseOk().catch(() => false);
  return Response.json({ ok: db, database: db ? "ok" : "unreachable", time: new Date().toISOString() }, { status: db ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
