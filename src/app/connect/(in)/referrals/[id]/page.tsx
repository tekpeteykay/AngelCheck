import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppIcon } from "@/components/app/AppIcon";
import { Fact, Heading, Top } from "@/components/app/kit";
import { VisitRow } from "@/components/app/VisitCard";
import { AnswerReferral, EndReferral, EraseReferral, PlanVisits } from "@/components/app/org/OfficeOrg";
import { SharingCard } from "@/components/app/org/OrgParts";
import { ReferralStatus } from "@/components/app/org/Status";
import { requireUser } from "@/lib/app/auth";
import { getOrg } from "@/lib/app/orgs";
import { people, referrals, visits } from "@/lib/app/store";
import { addDays, dayKey, friendlyTime, longDay, nowMs } from "@/lib/app/time";
import { viewVisits } from "@/lib/app/visits";
import { firstName } from "@/lib/app/words";

export const metadata: Metadata = { title: "Referral" };

export default async function ReferralPage({ params }: PageProps<"/connect/referrals/[id]">) {
  const me = await requireUser("office");
  const r = await referrals.get((await params).id);
  const org = await getOrg(r?.org_id);
  if (!r || !org) notFound();
  const { details: d, agreement: a } = r;
  const first = firstName(d.name);
  const [ahead, twins] = await Promise.all([
    r.person_id ? visits.list({ eq: { person_id: r.person_id }, in: { status: ["requested", "confirmed", "on_way", "arrived"] }, gte: { starts_at: new Date(nowMs() - 6 * 3600_000).toISOString() }, order: ["starts_at", "asc"] }).then((x) => viewVisits(x, me)) : [],
    r.status === "new" ? people.list({ eq: { postcode: d.postcode, archived: false } }) : [],
  ]);
  const same = twins.find((p) => firstName(p.name).toLowerCase() === first.toLowerCase());
  const quiet = a.share ? "" : { yes: `${first} keeps their visits private, and that’s fine for this organisation.`, no: `${first} won’t share their visits, and this organisation’s rule is that people must.`, each: `${first} won’t share their visits with ${org.name}. Please decide if they can still have them. The organisation would only see totals.` }[org.settings.without_sharing];
  return (
    <main className="cx-page cx-page-wide">
      <Top title={d.name} sub={`${r.ref}, ${org.name}`} back={`/connect/orgs/${org.id}`} />
      <div className="cx-split space-y-5">
        <div className="cx-in space-y-5">
        <ReferralStatus status={r.status} />
        {same ? <p className="rounded-[1.6rem] bg-warn p-4 text-[15.5px] leading-snug text-warn-fg">We may already visit them: <Link href={`/connect/family/${same.id}`} className="font-semibold underline">{same.name}</Link> has the same first name and postcode.</p> : null}
        {r.status === "new" ? <AnswerReferral id={r.id} first={first} quiet={quiet} /> : null}
        {r.reason ? <p className="glass rounded-[1.7rem] p-5 text-[16px] leading-relaxed text-fg">{r.reason}</p> : null}
        {r.status === "accepted" ? (
          <>
            <PlanVisits id={r.id} first={first} tomorrow={addDays(dayKey(), 1)} priced={Object.keys(org.settings.rates).map(Number)} />
            <Link href={`/connect/family/${r.person_id}`} className="btn btn-white w-full"><AppIcon name="person" size={20} /> Open {first}’s page</Link>
            {ahead.length ? <section><Heading>Coming up</Heading><div className="tray space-y-2">{ahead.slice(0, 8).map((v) => <VisitRow key={v.id} v={v} />)}</div>{ahead.length > 8 ? <p className="mt-2 px-2 text-[14.5px] text-fg/70">And {ahead.length - 8} more in the diary.</p> : null}</section> : null}
          </>
        ) : null}
        </div>
        <div className="cx-in space-y-5 empty:hidden">
        {d.name !== "Deleted" ? (
          <>
            <section className="glass divide-y divide-fg/[0.07] rounded-[1.9rem] px-5 py-2">
              <Fact icon="heartCheck" label="Why visits would help">{d.reason}</Fact>
              <Fact icon="person" label="Describes them best">{d.group}</Fact>
              <Fact icon="repeat" label="Visits asked for">{d.wish}</Fact>
              <Fact icon="pin" label="Address">{[d.address_line, d.town, d.postcode].filter(Boolean).join(", ")}</Fact>
              {d.phone ? <Fact icon="phone" label="Phone"><a href={`tel:${d.phone}`} className="underline">{d.phone}</a></Fact> : null}
              {d.needs ? <Fact icon="teacup" label="Good to know">{d.needs}</Fact> : null}
              {d.contact_name || d.contact_phone ? <Fact icon="alert" label="Someone close to them">{d.contact_name} {d.contact_phone ? <a href={`tel:${d.contact_phone}`} className="underline">{d.contact_phone}</a> : null}</Fact> : null}
              {d.own_ref ? <Fact icon="badge" label="Their reference">{d.own_ref}</Fact> : null}
            </section>
            <section className="glass rounded-[1.9rem] p-5"><h2 className="text-[18.5px] font-semibold text-fg">Agreement to visits</h2><p className="mt-2 text-[16px] leading-relaxed text-fg/80">{a.by === "person" ? `${first} said yes` : `${a.other} said yes for ${first}`}. Asked by {a.asked_by}, {a.how.toLowerCase()}, on {longDay(`${a.asked_on}T12:00:00Z`)}.</p></section>
            <SharingCard key={r.rev} id={r.id} first={first} share={a.share} wellbeing={a.wellbeing} mayWellbeing={org.settings.wellbeing} locked={r.status === "declined"} />
          </>
        ) : null}
        <details className="glass rounded-[1.9rem] px-5 py-2 text-[14.5px] text-fg/75"><summary className="min-h-11 cursor-pointer py-2.5 font-semibold text-fg">History</summary><ul className="space-y-2 pb-3">{[...r.log].reverse().map((l, i) => <li key={i}><span className="block text-fg">{l.what}</span>{l.by}, {friendlyTime(l.at)}</li>)}</ul></details>
        {r.status === "accepted" ? <div className="grid"><EndReferral id={r.id} first={first} /></div> : null}
        {(r.status === "declined" || r.status === "ended") && d.name !== "Deleted" ? <EraseReferral id={r.id} /> : null}
        </div>
      </div>
    </main>
  );
}
