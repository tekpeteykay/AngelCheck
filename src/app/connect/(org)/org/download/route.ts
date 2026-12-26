import { billData } from "@/lib/app/org-bill";
import { billPdf, madeOn, reportPdf } from "@/lib/app/org-pdf";
import { minutesOf, outcomeLabel, outcomeOf, priceOf, readRange, reportOf } from "@/lib/app/org-report";
import { orgView, orgVisits, orgWorries, referralsOf, shares } from "@/lib/app/orgs";
import { clock, dayKey, shortDay } from "@/lib/app/time";
import { moodLabel } from "@/lib/app/words";
import { logActivity } from "@/lib/db";
import { rateLimited } from "@/lib/spam";

/** One line of a spreadsheet. Words that start like a sum get a mark in front, so opening the file can't run anything. */
const line = (cells: (string | number)[]) => cells.map((c) => (typeof c === "number" ? String(c) : `"${(/^[=+\-@\t\r]/.test(c) ? `'${c}` : c).replace(/"/g, '""')}"`)).join(",");
const pounds = (pence: number | null) => (pence === null ? "" : Number((pence / 100).toFixed(2)));

export async function GET(req: Request) {
  const q = Object.fromEntries(new URL(req.url).searchParams);
  const view = await orgView();
  if (await rateLimited(view.me.id, 60, 60 * 60_000, "app-org-file")) return new Response("That’s a lot of downloads. Please try again a little later.", { status: 429 });
  const { org, mode } = view;
  const demo = mode === "demo";
  const pdf = q.type === "pdf";
  let name: string;
  let body: Buffer | string;
  if (q.kind === "bill") {
    const { bill } = await billData(view, q.bill ?? "");
    if (!bill) return new Response("Not found", { status: 404 });
    name = `bill ${bill.period.from} to ${bill.period.to}`;
    body = pdf
      ? await billPdf({ org, bill, demo, made: madeOn() })
      : [["Date", "Time", "Person", "Your reference", "Visit", "Minutes", "What happened", "Visits", "Price"], ...bill.lines.map((l) => [dayKey(l.at), clock(l.at), l.name, l.ownRef, l.ref, l.minutes, outcomeLabel[l.outcome], 1, pounds(l.price)]), ...bill.quiet.map((l) => ["", "", "Kept private", "", "", l.minutes, outcomeLabel[l.outcome], l.n, l.price === null ? "" : pounds(l.price * l.n)]), ["Total", "", "", "", "", "", "", bill.visits, pounds(bill.total)]].map((r) => line(r)).join("\r\n");
  } else {
    const range = readRange(q);
    const [visits, all] = await Promise.all([orgVisits(view, range), referralsOf(view)]);
    const running = all.filter((r) => r.status === "accepted");
    const report = reportOf(visits, range, org.settings, running.length);
    name = `report ${range.from} to ${range.to}`;
    if (pdf) {
      const folk = running.filter(shares).flatMap((p) => {
        const mine = visits.filter((v) => v.referral === p.id);
        const done = mine.filter((v) => outcomeOf(v) === "done");
        const mood = done.filter((v) => v.mood).at(-1)?.mood;
        return mine.length ? [{ name: p.details.name, booked: mine.length, done: done.length, hours: `${(mine.reduce((n, v) => n + minutesOf(v), 0) / 60).toFixed(1)} hours`, last: done.length ? shortDay(done.at(-1)!.starts_at) : "-", mood: mood ? moodLabel(mood) : p.agreement.wellbeing ? "-" : "Not shared" }] : [];
      });
      body = await reportPdf({ org, range, r: report, worries: await orgWorries(view, visits, range), folk, demo, made: madeOn() });
    } else {
      const mood = org.settings.wellbeing;
      const quiet = visits.filter((v) => !v.referral);
      body = [
        ["Date", "Time", "Person", "Your reference", "Visit", "What happened", "Minutes planned", "Minutes together", "On time", ...(mood ? ["How they felt"] : []), "Price"],
        ...visits.filter((v) => v.referral).map((v) => [dayKey(v.starts_at), clock(v.starts_at), v.name, v.ownRef, v.ref, outcomeLabel[outcomeOf(v)], v.minutes, v.actual ?? "", v.onTime === null ? "" : v.onTime ? "Yes" : "No", ...(mood ? [v.mood ? moodLabel(v.mood) : ""] : []), pounds(priceOf(v, org.settings))]),
        ...(quiet.length ? [["", "", `Kept private: ${quiet.length} visits, ${quiet.filter((v) => outcomeOf(v) === "done").length} completed`, "", "", "", quiet.reduce((n, v) => n + v.minutes, 0), quiet.reduce((n, v) => n + minutesOf(v), 0), "", ...(mood ? [""] : []), pounds(quiet.reduce((n, v) => n + (priceOf(v, org.settings) ?? 0), 0))]] : []),
      ].map((r) => line(r)).join("\r\n");
    }
  }
  if (!demo) await logActivity(view.me.email, `Downloaded an organisation’s ${q.kind === "bill" ? "bill" : "report"}`, org.name, { file: name });
  const file = `AngelCheck ${org.name.replace(/[^A-Za-z0-9 ]/g, "").trim()} ${name}.${pdf ? "pdf" : "csv"}`;
  // The mark at the start tells Excel the file has accents and pound signs in it.
  return new Response(typeof body === "string" ? `\uFEFF${body}` : new Uint8Array(body), { headers: { "Content-Type": pdf ? "application/pdf" : "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${file}"`, "Cache-Control": "private, no-store" } });
}
