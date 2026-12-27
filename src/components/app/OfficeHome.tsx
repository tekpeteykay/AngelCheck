import Link from "next/link";
import { cameraJobs, peopleToAssess } from "@/lib/app/camera";
import { behind, dueToEnd, followUpsFor, OVER, openFollowUps, viewFollowUps } from "@/lib/app/followups";
import { choicesFor } from "@/lib/app/offers";
import { appKeys, people, users, visits, watchStopped, type AppUser } from "@/lib/app/store";
import { waitingReferrals } from "@/lib/app/orgs";
import { siteUrl } from "@/lib/stripe";
import { addDays, clock, dayKey, friendlyDay, longDay, ukTime, nowMs } from "@/lib/app/time";
import { viewVisits } from "@/lib/app/visits";
import { waitingNotes } from "@/lib/app/visit-notes";
import { clearedOn, missingChecks, vettingFor } from "@/lib/app/vetting";
import { delayReason, firstName, liveStatuses, minutesLabel, vetChecks } from "@/lib/app/words";
import { Roll } from "./Roll";
import { AppIcon, type AppIconName } from "./AppIcon";
import { Live } from "./client";
import { HomeTop } from "./HomeTop";
import { Avatar, Heading, LinkRow, Status, StepBars } from "./kit";
import { VisitRow } from "./VisitCard";
import { OfferRows } from "./OfficeVisit";
import { MapView, type Pin } from "./MapView";
import { PushCard } from "./PushToggle";

export async function OfficeHome({ me }: { me: AppUser }) {
  const today = dayKey();
  const from = ukTime(today, "00:00").toISOString();
  const to = ukTime(addDays(today, 1), "00:00").toISOString();
  const [dayRows, asked, finished, staff, clients, keys, follow, stopped, referred, newNotes, past] = await Promise.all([
    visits.list({ gte: { starts_at: from }, lt: { starts_at: to }, order: ["starts_at", "asc"] }),
    visits.list({ eq: { status: "requested" }, gte: { starts_at: from }, order: ["starts_at", "asc"], limit: 40 }),
    visits.list({ in: { status: ["finished", "no_answer"] }, gte: { starts_at: new Date(nowMs() - 14 * 86400_000).toISOString() }, eq: { update_ok_at: null }, order: ["starts_at", "asc"] }),
    users.list({ eq: { role: "staff", active: true } }),
    people.list({ eq: { archived: false } }),
    appKeys(),
    openFollowUps().then((list) => viewFollowUps(list, me)),
    watchStopped(`${siteUrl()}/api/cron/watch`),
    waitingReferrals(),
    waitingNotes(),
    visits.list({ in: { status: ["confirmed", "on_way", "arrived"] }, gte: { starts_at: new Date(nowMs() - 60 * 86400_000).toISOString() }, lt: { starts_at: new Date().toISOString() }, order: ["starts_at", "asc"] }),
  ]);
  const day = (await viewVisits(dayRows, me)).filter((v) => v.status !== "cancelled");
  const choices = await choicesFor(asked);
  const offersOn = (id: string) => choices.get(id)?.filter((c) => c.offered) ?? [];
  const asking = await viewVisits(asked, me);
  const ready = asking.filter((v) => offersOn(v.id).length);
  const wait = asking.filter((v) => !ready.includes(v));
  const toCheck = await viewVisits(finished.filter((v) => v.status === "finished"), me);
  const noted = await viewVisits(await visits.list({ in: { id: [...new Set(newNotes.map((n) => n.visit_id))].filter((id) => !toCheck.some((v) => v.id === id)) } }), me);
  // Visits with a follow-up show as that instead. The rest covers ones from before follow-ups, and the minutes before the timer runs.
  const followed = await followUpsFor([...finished, ...dayRows].map((v) => v.id)).then((list) => new Set(list.map((f) => f.visit_id)));
  const urgent = await viewVisits(finished.filter((v) => !followed.has(v.id)).filter((v) => (v.status === "no_answer" && dayKey(v.starts_at) >= addDays(today, -1)) || (v.status === "finished" && v.update?.concern)), me);
  // Over, but nobody has said how it ended. An open follow-up about the same visit shows instead.
  const left = await viewVisits(past.filter((v) => nowMs() > dueToEnd(v) + OVER * 60_000 && !follow.some((f) => f.visit_id === v.id)), me);
  const late = day.filter((v) => v.late && !v.delay && !followed.has(v.id) && !left.some((x) => x.id === v.id));
  // They told us they're late. Once they miss the new time too, the follow-up shows instead.
  const told = day.filter((v) => v.expected && v.delay && !follow.some((f) => f.visit_id === v.id && f.kind === "late"));
  const over = day.filter((v) => !followed.has(v.id) && !left.some((x) => x.id === v.id) && dayRows.some((r) => r.id === v.id && behind(r) === "overdue"));
  const live = day.filter((v) => liveStatuses.includes(v.status));
  const done = day.filter((v) => v.status === "finished").length;
  // Visitors who need the office: waiting to be checked, running out of right to work, or holding visits without approval.
  const vets = await vettingFor(staff.map((u) => u.id));
  const ahead = await visits.list({ in: { staff_id: staff.map((u) => u.id), status: ["confirmed", "on_way", "arrived"] }, gte: { starts_at: from } });
  const team = staff.map((u) => ({ u, v: vets.get(u.id)!, first: firstName(u.name) }));
  const unchecked = team.flatMap((p) => {
    const n = ahead.filter((x) => x.staff_id === p.u.id && (!clearedOn(p.v) || !clearedOn(p.v, dayKey(x.starts_at)))).length;
    return n ? [{ ...p, n }] : [];
  });
  const soon = team.filter((p) => p.v.status === "approved" && p.v.work_until && p.v.work_until <= addDays(today, 28));
  const toVet = team.filter((p) => p.v.status === "sent" || p.v.status === "collecting").sort((a, b) => Number(b.v.status === "sent") - Number(a.v.status === "sent"));
  const [filmed, toAssess] = await Promise.all([cameraJobs(), peopleToAssess()]);
  // One pin for each person: the visit happening now, or else their next one, or else their last.
  const ended = (v: (typeof day)[number]) => v.status === "finished" || v.status === "no_answer";
  const pins = [...new Set(day.map((v) => v.person.id))].flatMap((id): Pin[] => {
    const home = clients.find((c) => c.id === id);
    if (home?.lat == null || home.lng == null) return [];
    const theirs = day.filter((v) => v.person.id === id);
    const v = theirs.find((x) => liveStatuses.includes(x.status)) ?? theirs.find((x) => !ended(x)) ?? theirs.at(-1)!;
    const now = liveStatuses.includes(v.status);
    return [{ id, at: { lat: home.lat, lng: home.lng }, who: v.person, note: now ? "Now" : clock(v.starts_at), quiet: ended(v), href: `/connect/visits/${v.id}`, label: `${v.person.name}, ${now ? "happening now" : ended(v) ? "finished" : clock(v.starts_at)}${v.staff ? `, with ${v.staff.first}` : ", no visitor yet"}` }];
  });
  const stats: [string, number, string, AppIconName][] = [
    ["Visits today", day.length, "/connect/visits", "diary"],
    ["Done", done, "/connect/visits", "heartCheck"],
    ["Visitors", staff.length, "/connect/team", "people"],
    ["People we visit", clients.length, "/connect/team?show=clients", "home"],
  ];
  return (
    <main className="cx-page cx-page-wide">
      <Live every={15} />
      <HomeTop me={me} line={live.length ? `${live.length} ${live.length === 1 ? "visit" : "visits"} happening now` : `${day.length} ${day.length === 1 ? "visit" : "visits"} today`} />
      <div className="cx-in space-y-7">
        {stopped || [...follow, ...urgent, ...told, ...late, ...over, ...left, ...unchecked, ...soon, ...filmed.asked, ...filmed.due, ...toAssess].length ? (
          <section className="cx-many space-y-2">
            {follow.map((f) => <Alert key={f.id} guide="follow" soft={f.status === "handling"} href={f.visit_id ? `/connect/visits/${f.visit_id}` : "/connect/follow-ups"} title={f.title} text={f.owner ? `${f.mine ? "You’re" : `${f.owner} is`} dealing with this.` : "Nobody has this yet. Tap to open."} />)}
            {stopped ? <Alert href="/connect/follow-ups" title="Overdue alerts have stopped" text="We can’t warn you about late visits right now. Please check on visitors yourself and tell whoever looks after the app." /> : null}
            {urgent.map((v) => <Alert key={v.id} href={`/connect/visits/${v.id}`} title={v.status === "no_answer" ? `No answer: ${v.person.name}` : `Concern: ${v.person.name}`} text={`${v.staff?.first ?? "Visitor"}, ${clock(v.starts_at)}. Tap to read.`} />)}
            {told.map((v) => <Alert key={v.id} soft href={`/connect/visits/${v.id}`} title={`${v.staff?.first ?? "The visitor"} is running late for ${v.person.first}`} text={`${delayReason(v.delay!.reason)}. Due at ${clock(v.starts_at)}, now expected at about ${clock(v.expected!)}.`} />)}
            {late.map((v) => <Alert key={v.id} soft href={`/connect/visits/${v.id}`} title={`Running late: ${v.person.name}`} text={`Due at ${clock(v.starts_at)}. ${v.staff ? `Check with ${v.staff.first}.` : "Nobody is assigned."}`} />)}
            {over.map((v) => <Alert key={v.id} soft href={`/connect/visits/${v.id}`} title={`Visit not finished: ${v.person.name}`} text={`It should have ended by now. Check with ${v.staff?.first ?? "the visitor"}.`} />)}
            {left.map((v) => <Alert key={v.id} soft href={`/connect/visits/${v.id}`} title={`Still open: ${v.person.name}`} text={`${friendlyDay(v.starts_at)}, ${clock(v.starts_at)}. Tap to say what happened.`} />)}
            {unchecked.map((p) => <Alert key={p.u.id} href={`/connect/visitors/${p.u.id}/checks`} title={`${p.first} has ${p.n} ${p.n === 1 ? "visit" : "visits"} but isn’t approved`} text="Finish their checks, or give the visits to someone else." />)}
            {soon.map((p) => <Alert key={p.u.id} soft href={`/connect/visitors/${p.u.id}/checks`} title={`Check ${p.first}’s right to work again`} text={p.v.work_until! < today ? "It has run out. They can’t take visits." : `It runs out after ${longDay(p.v.work_until!)}.`} />)}
            {toAssess.length ? <Alert soft href={toAssess.length === 1 ? `/connect/cameras/check/${toAssess[0].id}` : "/connect/cameras"} title={toAssess.length === 1 ? `Camera wanted: ${toAssess[0].name}` : `Cameras wanted for ${toAssess.length} people`} text="Do the risk assessment before one is used." /> : null}
            {filmed.asked.length ? <Alert soft href="/connect/cameras" title={filmed.asked.length === 1 ? "A question about a recording" : `${filmed.asked.length} questions about recordings`} text="Tap to read and answer." /> : null}
            {filmed.due.length ? <Alert soft href="/connect/cameras" title={filmed.due.length === 1 ? "A recording to delete" : `${filmed.due.length} recordings to delete`} text="The day to delete it has come." /> : null}
          </section>
        ) : null}

        <section data-guide="stats" className="mist-navy rounded-[2.1rem] p-2.5">
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
            {stats.map(([label, n, href, icon]) => (
              <Link key={label} href={href} className="glass-clear tap flex items-center gap-3 rounded-[1.6rem] p-3.5">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-lime-500 text-navy-900"><AppIcon name={icon} size={20} /></span>
                <span><span className="block font-display text-[24px] font-semibold leading-none tabular-nums"><Roll id={`office:${label}`} text={String(n)} /></span><span className="mt-1 block text-[13px] leading-tight text-white/80">{label}</span></span>
              </Link>
            ))}
          </div>
        </section>
        <PushCard publicKey={keys.vapidPublic} text="Hear straight away about bookings and concerns." />

        <div className="cx-split space-y-7">
        <div className="cx-in space-y-7 empty:hidden">
        {live.length ? (
          <section>
            <Heading>Happening now</Heading>
            <div className="space-y-3">
              {live.map((v) => (
                <Link key={v.id} href={`/connect/visits/${v.id}`} className="glass tap block rounded-[1.9rem] p-4">
                  <span className="flex items-center gap-3.5">
                    <span className="flex -space-x-3">{v.staff ? <Avatar who={v.staff} size={50} className="ring-2 ring-white dark:ring-rim" /> : null}<Avatar who={v.person} size={50} className="ring-2 ring-white dark:ring-rim" /></span>
                    <span className="min-w-0 flex-1"><span className="block truncate font-display text-[17px] font-semibold text-fg">{v.staff?.first} {v.status === "arrived" ? "is with" : "to"} {v.person.first}</span><span className="block text-[14px] text-fg/65">{v.status === "arrived" ? `Since ${clock(v.times.arrived!)}, ${minutesLabel(v.minutes)}` : v.expected ? `Expected at about ${clock(v.expected)}` : `Due at ${clock(v.starts_at)}`}</span></span>
                  </span>
                  <span className="mb-3.5 mt-3 flex flex-wrap gap-1.5"><Status status={v.status} />{v.near === false ? <span className="inline-flex h-8 items-center rounded-full bg-bad-soft px-3 text-[13px] font-semibold text-bad">Far from address</span> : v.near ? <span className="inline-flex h-8 items-center gap-1 rounded-full bg-ok px-3 text-[13px] font-semibold text-ok-fg"><AppIcon name="pinCheck" size={15} /> At the address</span> : null}</span>
                  <StepBars status={v.status} />
                </Link>
              ))}
            </div>
          </section>
        ) : null}

        {referred.length ? <section><Heading>New referrals</Heading><div className="tray space-y-2">{referred.slice(0, 6).map((r) => <LinkRow key={r.id} guide="referral" href={`/connect/referrals/${r.id}`} icon="people" title={r.details.name} sub="Read it, then say if we can visit" />)}</div></section> : null}

        {ready.length ? (
          <section>
            <Heading>Visitors ready to go</Heading>
            <div className="space-y-3">
              {ready.map((v) => (
                <div key={v.id} data-guide="ready" className="glass rounded-[1.9rem] p-3">
                  <Link href={`/connect/visits/${v.id}`} className="tap mb-2.5 flex items-center gap-3 p-1">
                    <Avatar who={v.person} size={46} />
                    <span className="min-w-0 flex-1"><span className="block truncate font-display text-[17px] font-semibold text-fg">{v.person.name}</span><span className="block text-[14px] text-fg/65">{friendlyDay(v.starts_at)}, {clock(v.starts_at)}, {minutesLabel(v.minutes)}</span></span>
                    <AppIcon name="chevronRight" size={18} className="text-fg" />
                  </Link>
                  <OfferRows id={v.id} choices={offersOn(v.id)} />
                </div>
              ))}
            </div>
          </section>
        ) : null}
        {toVet.length ? <section><Heading>New visitors</Heading><div className="tray space-y-2">{toVet.slice(0, 6).map((p) => <LinkRow key={p.u.id} guide="vet" href={`/connect/visitors/${p.u.id}/checks`} icon="badge" title={p.u.name || p.u.email} sub={p.v.status === "sent" ? `Ready to check. ${vetChecks.length - missingChecks(p.v).length} of ${vetChecks.length} done.` : "Waiting for their details"} />)}</div></section> : null}
        {wait.length ? <section><Heading>Need a visitor</Heading><div className="tray space-y-2">{wait.slice(0, 8).map((v) => <VisitRow key={v.id} guide="need" v={v} show="both" />)}</div></section> : null}
        {toCheck.length || noted.length ? <section><Heading>Updates to check</Heading><div className="tray space-y-2">{toCheck.slice(0, 8).map((v) => <LinkRow key={v.id} guide="update" href={`/connect/visits/${v.id}`} title={v.person.name} sub={`Written by ${v.staff?.first ?? "the visitor"}. Read it, then share it.`} icon="heartCheck" />)}{noted.slice(0, 8).map((v) => <LinkRow key={v.id} guide="update" href={`/connect/visits/${v.id}`} title={v.person.name} sub={`${v.staff?.first ?? "The visitor"} added a note. Read it, then share it.`} icon="pencil" />)}</div></section> : null}
        </div>
        <div className="cx-in space-y-7">
        <section>
          <Heading action={{ href: "/connect/visits", text: "All visits" }}>Today</Heading>
          <div className="tray space-y-2">{day.length ? day.map((v) => <VisitRow key={v.id} v={v} show="both" />) : <p className="leaf p-4 text-[15px] text-fg/70">No visits today.</p>}</div>
        </section>
        {pins.length ? (
          <section>
            <Heading>Today on the map</Heading>
            <div className="glass rounded-[1.9rem] p-2"><MapView guide="map" className="!h-72" label="Where today’s visits are" pins={pins} /></div>
          </section>
        ) : null}
        <div className="tray"><LinkRow guide="follow-ups" href="/connect/follow-ups" icon="shieldLeaf" title="Follow-ups" sub={follow.length ? `${follow.length} still to deal with` : "Worries and what was done about them"} /></div>
        </div>
        </div>
      </div>
    </main>
  );
}

function Alert({ href, title, text, soft, guide }: { href: string; title: string; text: string; soft?: boolean; guide?: string }) {
  return (
    <Link href={href} data-guide={guide} className={`tap flex items-center gap-3.5 rounded-[1.6rem] p-4 ${soft ? "bg-warn text-warn-fg" : "bg-alarm text-white"}`}>
      <AppIcon name={soft ? "clock" : "alert"} size={26} className="shrink-0" />
      <span className="min-w-0 flex-1"><span className="block font-display text-[16.5px] font-semibold">{title}</span><span className="block text-[14.5px] opacity-85">{text}</span></span>
      <AppIcon name="chevronRight" size={20} />
    </Link>
  );
}
