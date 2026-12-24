import Link from "next/link";
import { openVisitsFor } from "@/lib/app/offers";
import { appKeys, type AppUser } from "@/lib/app/store";
import { addDays, clock, dayKey, friendlyDay, ukTime } from "@/lib/app/time";
import { staffStats, viewVisits, visitsFor } from "@/lib/app/visits";
import { liveStatuses, minutesLabel } from "@/lib/app/words";
import { AppIcon } from "./AppIcon";
import { Live } from "./client";
import { HomeTop } from "./HomeTop";
import { Avatar, Cover, Empty, Glow, Heading, RatingPill, Status, StepBars, VisitRow } from "./kit";
import { PushCard } from "./PushToggle";
import { HelpButton } from "./StaffVisit";

export async function StaffHome({ me }: { me: AppUser }) {
  const today = dayKey();
  const [rows, stats, keys, open] = await Promise.all([visitsFor(me, { from: ukTime(today, "00:00").getTime(), to: ukTime(addDays(today, 8), "00:00").getTime() }), staffStats(me.id), appKeys(), openVisitsFor(me)]);
  const all = (await viewVisits(rows, me)).filter((v) => v.status !== "cancelled");
  const now = all.filter((v) => dayKey(v.starts_at) === today);
  const later = all.filter((v) => dayKey(v.starts_at) > today);
  const free = (open ?? []).filter((v) => !v.offered && !v.clash);
  const next = now.find((v) => liveStatuses.includes(v.status)) ?? now.find((v) => v.status === "confirmed");
  const left = now.filter((v) => v.status !== "finished" && v.status !== "no_answer").length;
  return (
    <main className="cx-page">
      <Live every={60} />
      <HomeTop me={me} line={left ? `${left} ${left === 1 ? "visit" : "visits"} to go today` : now.length ? "All done for today" : "No visits today"} />
      <div className="cx-in space-y-7">
        {next ? (
          <div className="glow">
            <Glow src={next.cover} />
            <Link href={`/connect/visits/${next.id}`} className="melt tap flex min-h-[25rem] flex-col justify-between p-3" style={{ "--melt": "70%" } as React.CSSProperties}>
              <Cover src={next.cover} priority />
              <span className="flex items-start justify-between p-2"><Status status={next.status} glass /><Avatar who={next.person} size={54} className="ring-[3px] ring-white/70" /></span>
              <span className="glass-clear block rounded-[1.8rem] p-5">
                <span className="block text-[14.5px] text-white/80">{next.status === "arrived" ? "You’re here now" : "Next visit"}</span>
                <span className="block font-display text-[26px] font-semibold leading-tight">{next.person.name}</span>
                <span className="mb-4 mt-1 block text-[15.5px] text-white/85">{clock(next.starts_at)}, {minutesLabel(next.minutes)}, {next.person.town}</span>
                <StepBars status={next.status} dark />
                <span className="mt-4 flex items-center justify-between"><span className="text-[15px] font-medium">{next.status === "arrived" ? "Open the visit" : "See the details"}</span><span className="inline-flex h-11 w-11 items-center justify-center rounded-full border-2 border-white/75"><AppIcon name="arrowRight" size={20} /></span></span>
              </span>
            </Link>
          </div>
        ) : (
          <Empty icon="teacup" title={now.length ? "Lovely work today" : "Nothing on today"} text={later[0] ? `Your next visit is ${friendlyDay(later[0].starts_at).toLowerCase()} at ${clock(later[0].starts_at)}, with ${later[0].person.first}.` : "When the office gives you a visit, it will show here."} />
        )}
        {free.length ? (
          <Link href="/connect/available" className="mist-lime tap flex items-center gap-3.5 rounded-[1.9rem] p-4 text-navy-900">
            <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/75"><AppIcon name="calendarHeart" size={24} /></span>
            <span className="min-w-0 flex-1"><span className="block font-display text-[18px] font-semibold leading-tight">{free.length} {free.length === 1 ? "visit needs" : "visits need"} a visitor</span><span className="mt-0.5 block text-[14.5px] leading-snug text-navy-900/75">Have a look and tell us which you can do.</span></span>
            <AppIcon name="chevronRight" size={20} />
          </Link>
        ) : null}
        <PushCard publicKey={keys.vapidPublic} text="Hear straight away about new or changed visits." />
        {now.filter((v) => v !== next).length ? <section><Heading>Also today</Heading><div className="tray space-y-2">{now.filter((v) => v !== next).map((v) => <VisitRow key={v.id} v={v} show="both" />)}</div></section> : null}
        {later.length ? <section><Heading action={{ href: "/connect/visits", text: "Full diary" }}>Next few days</Heading><div className="tray space-y-2">{later.slice(0, 5).map((v) => <VisitRow key={v.id} v={v} show="both" />)}</div></section> : null}
        <section className="mist-navy rounded-[2rem] p-5">
          <p className="font-display text-[24px] font-semibold">{stats.visits} {stats.visits === 1 ? "visit" : "visits"} so far</p>
          <p className="mb-4 mt-0.5 text-[15px] text-white/75">Thank you for being there.</p>
          <RatingPill rating={stats.rating} count={stats.ratings} />
        </section>
        <HelpButton visitId={null} />
      </div>
    </main>
  );
}
