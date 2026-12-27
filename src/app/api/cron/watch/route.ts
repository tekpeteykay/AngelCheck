import crypto from "crypto";
import { watchVisits } from "@/lib/app/followups";
import { runAutomations } from "@/lib/automations";
import { watchSetup } from "@/lib/app/store";

export const maxDuration = 60;

// Called by the database every 5 minutes (supabase/migrations/0014_follow_ups.sql), because Vercel's own timer may
// only run once a day. The key is made by the app and kept in the locked app_config table.
export async function POST(req: Request) {
  const key = (await watchSetup())?.key;
  const sent = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${key}`);
  if (!key || sent.length !== want.length || !crypto.timingSafeEqual(sent, want)) return new Response("Not allowed", { status: 401 });
  // Late visits always come first.
  const watched = await watchVisits();
  return Response.json({ ok: true, ...watched, jobs: await runAutomations() });
}
