import type { Metadata } from "next";
import Link from "next/link";
import { Bars, Card, Columns } from "@/components/app/org/Charts";
import { Copies, RangePicker } from "@/components/app/org/OrgParts";
import { Empty } from "@/components/app/kit";
import { AppIcon } from "@/components/app/AppIcon";
import { orgView, orgVisits, orgWorries, referralsOf, shares } from "@/lib/app/orgs";
import { minutesOf, outcomeOf, readRange, reportOf } from "@/lib/app/org-report";
import { count, money } from "@/lib/app/org-words";
import { friendlyDay, nowMs } from "@/lib/app/time";
import { moodLabel } from "@/lib/app/words";

export const metadata: Metadata = { title: "Overview" };

export default async function Overview({ searchParams }: PageProps<"/connect/org">) {
  const view = await orgView();
  const range = readRange(await searchParams);
  const [visits, all] = await Promise.all([orgVisits(view, range), referralsOf(view)]);
  const running = all.filter((r) => r.status === "accepted");
  const worries = await orgWorries(view, visits, range);
  const r = reportOf(visits, range, view.org.settings, running.length);
  const waiting = all.filter((x) => x.status === "new").length;
  const query = range.key === "own" ? `from=${range.from}&to=${range.to}` : `p=${range.key}`;
  const hours = Math.round(r.minutes / 60);
  const tiles: [string, string, string][] = [
    ["People having visits", r.people.toLocaleString("en-GB"), waiting ? `${count(waiting, "referral")} waiting` : "Right now"],
    ["Visits booked", r.booked.toLocaleString("en-GB"), r.ahead ? `${r.ahead} still to come` : "In this period"],
    ["Completed", r.done.toLocaleString("en-GB"), r.completion === null ? "None yet" : `${r.completion}% of the visits we went to`],
    ["On time", r.onTime === null ? "–" : `${r.onTime}%`, "Arrived within 15 minutes"],
    ["Time together", count(hours, "hour"), "Across completed visits"],
    ["No answer at the door", r.none.toLocaleString("en-GB"), "We look into every one"],
    ["Cancelled", r.cancelled.toLocaleString("en-GB"), "Before the visit"],
    ["Worries raised", worries.raised.toLocaleString("en-GB"), worries.raised ? `${worries.closed} dealt with` : "By visitors"],
  ];
  const by = r.by === "week" ? "Week starting" : "Month";
  const names = r.buckets.map((b) => (r.by === "week" ? `Week of ${b.label}` : `${b.label} ${b.from.slice(0, 4)}`));
  const felt = r.moods.reduce((n, m) => n + m.n, 0);
  // How each person who shares their visits is getting on.
  const folk = running.filter(shares).map((p) => {
    const mine = visits.filter((v) => v.referral === p.id);
    const done = mine.filter((v) => outcomeOf(v) === "done");
    const next = mine.find((v) => outcomeOf(v) === "ahead" && Date.parse(v.starts_at) > nowMs());
    return { p, booked: mine.length, done: done.length, minutes: mine.reduce((n, v) => n + minutesOf(v), 0), last: done.at(-1), next, mood: done.filter((v) => v.mood).at(-1)?.mood };
  }).filter((x) => x.booked);
  return (
    <main className="cx-page cx-top cx-in space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="only-print mb-2 text-[14px] font-semibold text-fg">AngelCheck progress report</p>
          <h1 className="text-[30px] font-semibold leading-tight text-fg">{view.org.name}</h1>
          <p className="mt-1 text-[16px] text-fg/70">{range.label}</p>
        </div>
        <Copies kind="report" query={query} />
      </header>
      <RangePicker key={range.key} range={range} />

      {!all.length ? (
        <Empty icon="people" title="Refer your first person" text="Once their visits begin, you’ll see how things are going here."><Link href="/connect/org/refer" className="btn btn-lime">Refer someone</Link></Empty>
      ) : (
        <>
          <section data-guide="tiles" aria-label="Summary" className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
            {tiles.map(([label, value, note], i) => (
              <div key={label} className={i === 2 ? "mist-navy rounded-[1.7rem] p-4" : "glass rounded-[1.7rem] p-4 text-fg"}>
                <p className="text-[14.5px] leading-tight opacity-80">{label}</p>
                <p className="mt-2 font-display text-[29px] font-semibold leading-none">{value}</p>
                <p className="mt-2 text-[13.5px] leading-snug opacity-75">{note}</p>
              </div>
            ))}
          </section>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card title="Visits, planned and completed" text={r.by === "week" ? "Each bar is one week. Its full height is every visit planned." : "Each bar is one month. Its full height is every visit planned."} className="lg:col-span-2">
              <Columns first={by} rows={r.buckets.map((b, i) => ({ label: b.label, name: names[i], values: { done: b.done, ahead: b.ahead, none: b.none, cancelled: b.cancelled } }))} series={[{ key: "done", label: "Completed", colour: "var(--chart-1)" }, { key: "ahead", label: "Still to come", colour: "var(--chart-1-soft)" }, { key: "none", label: "No answer", colour: "var(--chart-2)" }, { key: "cancelled", label: "Cancelled", colour: "var(--chart-quiet)" }]} />
            </Card>
            {view.org.settings.wellbeing ? (
              <>
                <Card title="How people felt" text={felt ? `What visitors noticed at ${count(felt, "visit")}, for people who agreed to share it.` : "Nothing to show for these dates yet."}>
                  {felt ? <Bars colour="var(--chart-1)" rows={r.moods.map((m) => ({ label: moodLabel(m.id), n: m.n }))} /> : null}
                </Card>
                <Card title="Happy and well, over time" text="The share of visits where someone was happy and well, or in great spirits.">
                  {felt ? <Columns first={by} unit="%" max={100} rows={r.buckets.map((b, i) => ({ label: b.label, name: names[i], values: { well: b.well }, note: b.felt ? `From ${count(b.felt, "visit")}` : "No visits to go by" }))} series={[{ key: "well", label: "Happy and well", colour: "var(--chart-1)" }]} /> : null}
                </Card>
              </>
            ) : null}
          </div>

          {folk.length ? (
            <section className="glass rounded-[1.9rem] p-5">
              <h2 className="text-[18.5px] font-semibold text-fg">Person by person</h2>
              <div className="-mx-2 mt-3 overflow-x-auto">
                <table className="w-full text-[15px] text-fg">
                  <thead><tr className="text-start text-[14px] text-fg/70">{["Name", "Completed", "Time together", "Last visit", "Next visit", ...(view.org.settings.wellbeing ? ["Last felt"] : [])].map((h) => <th key={h} scope="col" className="whitespace-nowrap px-2 py-2 text-start font-semibold">{h}</th>)}</tr></thead>
                  <tbody>
                    {folk.map(({ p, booked, done, minutes, last, next, mood }) => (
                      <tr key={p.id} className="border-t border-fg/10">
                        <td className="px-2 py-1.5"><Link href={`/connect/org/people/${p.id}`} className="inline-flex min-h-11 items-center whitespace-nowrap font-semibold text-link underline-offset-4 hover:underline">{p.details.name}</Link></td>
                        <td className="whitespace-nowrap px-2 tabular-nums">{done} of {booked}</td>
                        <td className="whitespace-nowrap px-2 tabular-nums">{(minutes / 60).toFixed(1)} hours</td>
                        <td className="whitespace-nowrap px-2">{last ? friendlyDay(last.starts_at) : "–"}</td>
                        <td className="whitespace-nowrap px-2">{next ? friendlyDay(next.starts_at) : "–"}</td>
                        {view.org.settings.wellbeing ? <td className="whitespace-nowrap px-2">{mood ? <span className="inline-flex items-center gap-1.5"><AppIcon name={mood} size={20} /> {moodLabel(mood)}</span> : p.agreement.wellbeing ? "–" : "Not shared"}</td> : null}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ) : null}

          <section className="glass flex flex-wrap items-center justify-between gap-4 rounded-[1.9rem] p-5">
            <div><h2 className="text-[18.5px] font-semibold text-fg">Cost for these dates</h2><p className="mt-1 font-display text-[26px] font-semibold text-fg">{money(r.cost)}</p>{r.unpriced ? <p className="text-[14.5px] text-fg/70">{count(r.unpriced, "visit")} not priced yet, so not included.</p> : null}</div>
            <Link href="/connect/org/statement" className="btn btn-line no-print">See your bills</Link>
          </section>
          <p className="px-2 text-[14px] leading-relaxed text-fg/70">People who prefer to keep their visits private are counted in these totals, but not named. If we’re ever seriously worried about someone, our team contacts you directly.</p>
        </>
      )}
    </main>
  );
}
