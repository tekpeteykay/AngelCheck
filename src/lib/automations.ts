import "server-only";
import { AUTOMATION, enquiriesBetween, ignoreMissingApp, logActivity } from "./db";
import { sendAutoReply, sendOfficeReport, siteBase, type Incoming } from "./email";
import { notify, notifyOffice } from "./app/notify";
import { finishedReports, needAnswer, officeReportFile, type ReportDays } from "./app/office-report";
import { billData } from "./app/org-bill";
import { billOf, edges, outcomeOf } from "./app/org-report";
import { allOrgs, orgPeople, orgVisits, visitsBetween } from "./app/orgs";
import { automationSettings, claimJob, releaseJob, tidyJobs, type Org } from "./app/store";
import { ago, addDays, clock, dayKey, weekday } from "./app/time";

/**
 * Jobs the system does by itself: replies to emails, the office's reports, and telling organisations that something is
 * ready. The office switches them on and off in Admin > Automations, where what they did is listed. That list never
 * holds anyone's name or email address.
 */

const note = (what: string, detail: Record<string, unknown> = {}) => logActivity("Automation", what, AUTOMATION, detail);

// ---------- replies ----------
export async function replyToEmail(m: Incoming) {
  try {
    if (!(await automationSettings()).autoReply) return;
    const { sent, why } = await sendAutoReply(m);
    await note(sent ? "Replied to an email" : `Left an email without an automatic reply: ${why}`);
  } catch (e) {
    console.error("[automation] reply failed", e);
  }
}

// ---------- website requests nobody has answered ----------
/** Requests from the last two weeks that have been waiting for more than a day, for the team's daily summary. */
export async function waitingRequests(): Promise<string[]> {
  if (!(await automationSettings()).chase) return [];
  const before = (days: number) => new Date(Date.now() - days * 86400_000).toISOString();
  return (await enquiriesBetween(before(14), before(1)))
    .filter((e) => needAnswer[e.type] && (e.status === "new" || (e.type === "welfare" && e.status === "screening")))
    .map((e) => `${needAnswer[e.type]} from ${e.full_name || e.email}, ${ago(e.created_at)} (${e.ref})`);
}

// ---------- reports ----------
export async function emailReport(days: ReportDays, key?: string): Promise<boolean> {
  const { pdf, filename, title, label, rows, look } = await officeReportFile(days);
  return sendOfficeReport({ title, label, rows, look, url: `${siteBase()}/admin/automations`, pdf: { filename, content: pdf.toString("base64") }, key });
}

/** Does a job once. If it fails, it is tried again the next hour rather than every few minutes. */
async function once(job: string, run: () => Promise<boolean>): Promise<number> {
  if (!(await claimJob(job))) return 0;
  try {
    // One try an hour. The mark stays while this hour's try is used up.
    if ((await claimJob(`${job}:try:${dayKey()}T${clock(new Date()).slice(0, 2)}`)) && (await run())) return 1;
  } catch (e) {
    console.error(`[automation] ${job} failed`, e);
  }
  await releaseJob(job);
  return 0;
}

async function tellOrg(org: Org, title: string, body: string, url: string, button: string): Promise<boolean> {
  const team = await orgPeople(org.id);
  if (!team.length) return false;
  await notify(team.map((u) => u.id), () => ({ title, body, url, icon: "card", email: "yes", button }));
  return true;
}

/** How long after its last day a bill can still be sent, so switching this on doesn't send every old one. */
const BILL_DAYS = 14;

/** Tells an organisation about last month's report and any bill that has just finished. */
async function organisation(org: Org, today: string): Promise<number> {
  const source = { org, mode: "org" as const };
  let told = 0;
  const [month] = finishedReports("monthly", 1, today);
  if (org.settings.tell_report && today.slice(8) <= "03") {
    const { from, to } = edges(month);
    if ((await visitsBetween(org.id, from, to)).length)
      told += await once(`org-report:${org.id}:${month.from}`, async () => {
        const ok = await tellOrg(org, `Your AngelCheck report for ${month.label} is ready`, "Sign in to read it, print it or download it.", `/connect/org?from=${month.from}&to=${month.to}`, "Open the report");
        if (ok) await note("Told an organisation its report is ready", { org: org.id });
        return ok;
      });
  }
  if (!org.settings.tell_bill) return told;
  const { periods } = await billData(source, "");
  for (const period of periods.filter((p) => p.to <= addDays(today, -2) && p.to >= addDays(today, -BILL_DAYS))) {
    if (org.paid.some((p) => p.from === period.from)) continue;
    const list = await orgVisits(source, period);
    const bill = billOf(list, period, org, today);
    const left = list.filter((v) => outcomeOf(v) === "ahead").length;
    if (bill.unpriced || left) {
      told += await once(`org-bill-held:${org.id}:${period.from}`, async () => {
        await notifyOffice({ title: `${org.name}’s bill needs a look`, body: `${period.label}. ${[bill.unpriced ? "Some visits have no price" : "", left ? "Some visits were never closed" : ""].filter(Boolean).join(", and ")}. We’ll tell them it’s ready once that’s sorted, up to ${BILL_DAYS} days after its last day.`, url: `/connect/orgs/${org.id}?bill=${period.from}`, icon: "card", email: "yes" });
        await note("Held back a bill that needs a look", { org: org.id });
        return true;
      });
      continue;
    }
    if (!bill.visits) continue;
    told += await once(`org-bill:${org.id}:${period.from}`, async () => {
      const ok = await tellOrg(org, "Your AngelCheck bill is ready", `${period.label}. Sign in to see each visit, print it or download it.`, `/connect/org/statement?bill=${period.from}`, "Open the bill");
      if (ok) await note("Told an organisation its bill is ready", { org: org.id });
      return ok;
    });
  }
  return told;
}

/**
 * Called every few minutes. Each job runs once, in the day, soon after 8 in the morning. A report can be up to two days
 * late, so a timer that stopped for a while still catches up. Never throws, so the alerts that share the timer are safe.
 */
export async function runAutomations(at = new Date()): Promise<number> {
  const hour = Number(clock(at).slice(0, 2));
  if (hour < 8 || hour >= 20) return 0;
  const today = dayKey(at);
  let done = 0;
  try {
    const s = await automationSettings();
    const due = [...(s.weekly && weekday(today) <= 3 ? finishedReports("weekly", 1, today) : []), ...(s.monthly && today.slice(8) <= "03" ? finishedReports("monthly", 1, today) : [])];
    for (const days of due)
      done += await once(`${days.kind}:${days.from}`, async () => {
        const ok = await emailReport(days, `office-report/${days.kind}/${days.from}`);
        if (ok) await note(`Emailed the ${days.kind} report`, { from: days.from });
        return ok;
      });
    if (await claimJob(`orgs:${today}T${hour}`)) {
      for (const org of await allOrgs()) {
        if (!org.active || !(org.settings.tell_report || org.settings.tell_bill)) continue;
        // A problem with one organisation mustn't stop the others.
        done += await organisation(org, today).catch((e) => {
          console.error("[automation] organisation failed", e);
          return 0;
        });
      }
      await tidyJobs();
    }
  } catch (e) {
    try {
      ignoreMissingApp(e);
    } catch {
      console.error("[automation] failed", e);
    }
  }
  return done;
}
