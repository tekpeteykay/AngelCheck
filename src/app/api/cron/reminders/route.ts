import { followers } from "@/lib/app/visits";
import { notify } from "@/lib/app/notify";
import { now, people, users, visits } from "@/lib/app/store";
import { addDays, clock, dayKey, ukTime } from "@/lib/app/time";
import { firstName } from "@/lib/app/words";
import { teamSummary } from "@/lib/app/summary";
import { ignoreMissingApp } from "@/lib/db";

export const maxDuration = 60;

// Runs every afternoon on Vercel (see vercel.json) and reminds families and visitors about tomorrow's visits.
// It also sends the team one summary of the day, in place of an email for each piece of everyday news.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Not allowed", { status: 401 });
  const reminded = await remind().catch(ignoreMissingApp);
  const summary = await teamSummary().catch((e) => {
    console.error("[connect] summary failed", e);
    return false;
  });
  return Response.json({ ok: true, reminded, summary });
}

async function remind() {
  const tomorrow = addDays(dayKey(), 1);
  const due = await visits.list({ eq: { status: "confirmed", reminded_at: null }, gte: { starts_at: ukTime(tomorrow, "00:00").toISOString() }, lt: { starts_at: ukTime(addDays(tomorrow, 1), "00:00").toISOString() } });
  let sent = 0;
  for (const v of due) {
    // Marked first, so running this twice never reminds anyone twice.
    if (!(await visits.update(v.id, { reminded_at: now() }, { eq: { reminded_at: null } }))) continue;
    const [person, staff] = await Promise.all([people.get(v.person_id), v.staff_id ? users.get(v.staff_id) : null]);
    if (!person) continue;
    const url = `/connect/visits/${v.id}`;
    const time = clock(v.starts_at);
    await notify(await followers(person), { title: `${firstName(person.name)} has a visit tomorrow`, body: `${staff ? firstName(staff.name) : "Your visitor"} is coming at ${time}.`, url, icon: "diary", email: "quiet", button: "See the visit" });
    await notify([staff?.id], { title: "You have a visit tomorrow", body: `${firstName(person.name)} at ${time}.`, url, icon: "diary", email: "quiet", button: "See the visit" });
    sent++;
  }
  return sent;
}
