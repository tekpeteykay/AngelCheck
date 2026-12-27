import { followers } from "@/lib/app/visits";
import { notify, notifyOffice } from "@/lib/app/notify";
import { now, people, users, visits } from "@/lib/app/store";
import { addDays, clock, dayKey, longDay, ukTime } from "@/lib/app/time";
import { dueWorkWarnings } from "@/lib/app/vetting";
import { firstName } from "@/lib/app/words";
import { teamSummary } from "@/lib/app/summary";
import { runAutomations } from "@/lib/automations";
import { ignoreMissingApp } from "@/lib/db";

export const maxDuration = 60;

// Runs every afternoon on Vercel (see vercel.json) and reminds families and visitors about tomorrow's visits.
// It also sends the team one summary of the day, in place of an email for each piece of everyday news.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Not allowed", { status: 401 });
  const reminded = await remind().catch(ignoreMissingApp);
  const work = await warnAboutWork().catch((e) => {
    console.error("[connect] right to work reminders failed", e);
    return 0;
  });
  const summary = await teamSummary().catch((e) => {
    console.error("[connect] summary failed", e);
    return false;
  });
  // Normally done already by the database's timer. This catches up if that has stopped.
  return Response.json({ ok: true, reminded, work, summary, jobs: await runAutomations() });
}

/** Tells the office 8 weeks, 4 weeks and 1 week before a visitor's right to work runs out, and when it has. */
async function warnAboutWork() {
  const due = await dueWorkWarnings();
  for (const { user, until, ended } of due)
    await notifyOffice({
      title: ended ? `${user.name}’s right to work date has passed` : `${user.name}’s right to work needs checking again`,
      body: ended ? "They can’t be given visits until you’ve done a new check." : `It runs out after ${longDay(until)}. Do a new check before then so they can keep visiting.`,
      url: `/connect/visitors/${user.id}/checks`, icon: "alert", email: "yes",
    });
  return due.length;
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
    const who = firstName(person.name);
    await notify(await followers(person), (t) => ({ title: t("{name} has a visit tomorrow", { name: who }), body: staff ? t("{name} is coming at {time}.", { name: firstName(staff.name), time }) : t("Your visitor is coming at {time}.", { time }), url, icon: "diary", email: "quiet", button: t("See the visit") }));
    await notify([staff?.id], (t) => ({ title: t("You have a visit tomorrow"), body: t("{name} at {time}.", { name: who, time }), url, icon: "diary", email: "quiet", button: t("See the visit") }));
    sent++;
  }
  return sent;
}
