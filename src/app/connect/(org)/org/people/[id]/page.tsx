import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AppIcon } from "@/components/app/AppIcon";
import { Bars, Card, Columns } from "@/components/app/org/Charts";
import { Back, RangePicker, SharingCard, StopReferral } from "@/components/app/org/OrgParts";
import { OutcomePill, ReferralStatus } from "@/components/app/org/Status";
import { orgView, orgVisits, referralsOf, shares } from "@/lib/app/orgs";
import { outcomeOf, readRange, reportOf } from "@/lib/app/org-report";
import { count } from "@/lib/app/org-words";
import { clock, dayKey, longDay, shortDay } from "@/lib/app/time";
import { firstName, minutesLabel, moodLabel } from "@/lib/app/words";

export const metadata: Metadata = { title: "Person" };

export default async function OrgPerson({ params, searchParams }: PageProps<"/connect/org/people/[id]">) {
  const view = await orgView();
  const { id } = await params;
  const sp = await searchParams;
  const r = (await referralsOf(view)).find((x) => x.id === id);
  if (!r) notFound();
  const range = readRange(sp);
  const seen = shares(r);
  const visits = seen ? (await orgVisits(view, range)).filter((v) => v.referral === r.id) : [];
  const report = reportOf(visits, range, view.org.settings, 1);
  const first = firstName(r.details.name);
  const felt = report.moods.reduce((n, m) => n + m.n, 0);
  const showMood = view.org.settings.wellbeing && r.agreement.wellbeing;
  const d = r.details;
  const facts: [string, string][] = [["Our reference", r.ref], ["Your reference", d.own_ref], ["Referred", longDay(r.created_at)], ["Describes them best", d.group], ["Visits asked for", d.wish], ["Why visits would help", d.reason]];
  return (
    <main className="cx-page cx-top cx-in space-y-5">
      <Back href="/connect/org/people">People</Back>
      <header className="!mt-1"><h1 className="mb-3 text-[30px] font-semibold leading-tight text-fg">{d.name}</h1><ReferralStatus status={r.status} /></header>
      {sp.new ? <p className="mist-lime rounded-[1.7rem] p-5 text-[16px] leading-relaxed text-fg"><strong className="font-semibold">Thank you, we have your referral.</strong> Our team will read it and reply by email. If it’s urgent, please call us.</p> : null}
      {r.reason && (r.status === "declined" || r.status === "ended") ? <p className="glass rounded-[1.7rem] p-5 text-[16px] leading-relaxed text-fg">{r.status === "declined" ? "We couldn’t take them on" : "This ended"}: {r.reason}</p> : null}

      {seen ? (
        <>
          <RangePicker key={range.key} range={range} />
          <div className="grid gap-4 lg:grid-cols-2">
            <Card title="Visits" text={visits.length ? `${report.done} completed of ${count(report.booked, "visit")} planned, ${range.label}.` : `No visits ${range.label}.`} className={showMood ? "" : "lg:col-span-2"}>
              {visits.length ? <Columns first={report.by === "week" ? "Week starting" : "Month"} rows={report.buckets.map((b) => ({ label: b.label, name: report.by === "week" ? `Week of ${b.label}` : `${b.label} ${b.from.slice(0, 4)}`, values: { done: b.done, ahead: b.ahead, none: b.none, cancelled: b.cancelled } }))} series={[{ key: "done", label: "Completed", colour: "var(--chart-1)" }, { key: "ahead", label: "Still to come", colour: "var(--chart-1-soft)" }, { key: "none", label: "No answer", colour: "var(--chart-2)" }, { key: "cancelled", label: "Cancelled", colour: "var(--chart-quiet)" }]} /> : null}
            </Card>
            {showMood ? <Card title={`How ${first} felt`} text={felt ? `What visitors noticed at ${count(felt, "visit")}.` : "Nothing to show for these dates yet."}>{felt ? <Bars colour="var(--chart-1)" rows={report.moods.map((m) => ({ label: moodLabel(m.id), n: m.n }))} /> : null}</Card> : null}
          </div>
          {visits.length ? (
            <section>
              <h2 className="mb-3 px-1 text-[20px] font-semibold text-fg">Every visit</h2>
              <ul className="tray space-y-2">
                {[...visits].reverse().map((v) => (
                  <li key={v.id} className="leaf flex flex-wrap items-center gap-x-4 gap-y-2 p-4">
                    <span className="min-w-[11rem] flex-1"><span className="block text-[16.5px] font-semibold text-fg">{shortDay(v.starts_at)}{dayKey(v.starts_at).slice(0, 4) !== dayKey().slice(0, 4) ? ` ${dayKey(v.starts_at).slice(0, 4)}` : ""}, {clock(v.starts_at)}</span><span className="block text-[14.5px] text-fg/70">{v.actual !== null ? `${count(v.actual, "minute")} together, ${minutesLabel(v.minutes)} planned` : `${minutesLabel(v.minutes)} planned`}{v.onTime === false ? ", started late" : ""}</span></span>
                    {v.mood ? <span className="inline-flex items-center gap-1.5 text-[14.5px] text-fg"><AppIcon name={v.mood} size={21} /> {moodLabel(v.mood)}</span> : null}
                    <OutcomePill o={outcomeOf(v)} />
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </>
      ) : null}

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card title="Your referral"><dl className="mt-3 space-y-3">{facts.filter(([, x]) => x).map(([k, x]) => <div key={k}><dt className="text-[14px] text-fg/65">{k}</dt><dd className="whitespace-pre-line text-[16px] leading-snug text-fg">{x}</dd></div>)}</dl></Card>
        <div className="space-y-4">
          <SharingCard key={`${r.rev}`} id={r.id} first={first} share={r.agreement.share} wellbeing={r.agreement.wellbeing} mayWellbeing={view.org.settings.wellbeing} locked={view.mode !== "org"} />
          {view.mode === "org" && (r.status === "new" || r.status === "accepted") ? <StopReferral id={r.id} first={first} fresh={r.status === "new"} /> : null}
        </div>
      </div>
    </main>
  );
}
