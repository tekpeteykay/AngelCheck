import Link from "next/link";
import { openVisitsFor } from "@/lib/app/offers";
import { appKeys, appSettings, visits, type AppUser, type Vetting } from "@/lib/app/store";
import { addDays, clock, dayKey, friendlyDay, ukTime } from "@/lib/app/time";
import { staffStats, viewVisits, visitsFor } from "@/lib/app/visits";
import { thanksCount } from "@/lib/app/thanks";
import { clearedOn, vetState, vettingOf } from "@/lib/app/vetting";
import { liveStatuses, minutesLabel, vetChecks } from "@/lib/app/words";
import { LiquidButton } from "../LiquidButton";
import { Roll } from "./Roll";
import { AppIcon } from "./AppIcon";
import { Live } from "./client";
import { GuidePart } from "./Guide";
import { HomeTop } from "./HomeTop";
import { Avatar, Cover, Empty, Glow, Heading, RatingPill, Status, StepBars } from "./kit";
import { VisitCard, VisitRow } from "./VisitCard";
import { PushCard } from "./PushToggle";
import { HelpButton } from "./StaffVisit";
import { getAppT } from "@/lib/app/auth";
import { inside, listed } from "@/lib/i18n/translate";

/** Before they're approved: what to do next, and nothing about anybody's visits. */
async function BeingChecked({ me, v, publicKey }: { me: AppUser; v: Vetting; publicKey: string }) {
  const t = await getAppT();
  const state = vetState(v);
  const words = {
    collecting: v.ask ? [t("We need one more thing"), t("Please have another look at your details.")] : [t("Let’s get you ready to visit"), t("We check everyone who visits people at home. Have your ID handy. It takes about 5 minutes.")],
    sent: [t("We’re doing your checks"), t("Thank you for your details. We’ll be in touch about seeing your original documents, and tell you when you’re approved.")],
    lapsed: [t("We need to check your right to work again"), t("The date we have has passed, so you can’t take visits just now. Please email the office.")],
  }[state === "lapsed" || state === "sent" ? state : "collecting"];
  return (
    <main className="cx-page">
      <Live every={60} />
      <HomeTop me={me} line={state === "collecting" ? t("Nearly part of the team") : t("Your checks")} />
      <GuidePart name="home-checks" />
      <div className="cx-in space-y-7">
        <section className="mist-navy rounded-[2.1rem] p-6">
          <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-lime-500 text-navy-900"><AppIcon name="badge" size={27} /></span>
          <h2 className="mt-5 text-[27px] font-semibold leading-tight">{words[0]}</h2>
          <p className="mb-6 mt-2 text-[16.5px] leading-relaxed text-white/85">{words[1]}</p>
          {state === "collecting" ? <LiquidButton href="/connect/checks" data-guide="send">{v.ask ? t("Open my details") : t("Send my details")}</LiquidButton> : null}
          {state === "lapsed" ? <a href="mailto:hello@angelcheck.org" className="btn btn-white">{t("Email the office")}</a> : null}
        </section>
        {state === "sent" ? (
          <section><Heading>{t("How it’s going")}</Heading><ul className="tray space-y-2">{vetChecks.map((c) => <li key={c.key} className="leaf flex items-center gap-3.5 p-4"><span className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${v.checks[c.key] ? "bg-lime-500 text-navy-900" : "bg-well text-fg/50"}`}><AppIcon name={v.checks[c.key] ? "tick" : "clock"} size={17} /></span><span className="flex-1 font-display text-[16px] font-semibold text-fg">{t(c.title)}</span><span className="text-[14px] text-fg/65">{v.checks[c.key] ? t("Done") : t("Not yet")}</span></li>)}</ul></section>
        ) : null}
        <PushCard publicKey={publicKey} text={t("Hear straight away when you’re approved.")} />
      </div>
    </main>
  );
}

export async function StaffHome({ me }: { me: AppUser }) {
  const t = await getAppT();
  const v = await vettingOf(me.id);
  if (!clearedOn(v)) return <BeingChecked me={me} v={v} publicKey={(await appKeys()).vapidPublic} />;
  const today = dayKey();
  const [settings, unfinished, rows, stats, keys, open, hearts] = await Promise.all([appSettings(), visits.list({ eq: { staff_id: me.id, status: "arrived" }, lt: { starts_at: ukTime(today, "00:00").toISOString() }, order: ["starts_at", "asc"] }), visitsFor(me, { from: ukTime(today, "00:00").getTime(), to: ukTime(addDays(today, 8), "00:00").getTime() }), staffStats(me.id), appKeys(), openVisitsFor(me), thanksCount(me.id)]);
  const all = (await viewVisits(rows, me)).filter((v) => v.status !== "cancelled");
  const forgotten = await viewVisits(unfinished, me);
  const now = all.filter((v) => dayKey(v.starts_at) === today);
  const later = all.filter((v) => dayKey(v.starts_at) > today);
  const free = (open ?? []).filter((v) => !v.offered && !v.clash);
  const next = now.find((v) => liveStatuses.includes(v.status)) ?? now.find((v) => v.status === "confirmed");
  const left = now.filter((v) => v.status !== "finished" && v.status !== "no_answer").length;
  return (
    <main className="cx-page">
      <Live every={60} />
      <HomeTop me={me} line={left ? (left === 1 ? t("One visit to go today") : t("{n} visits to go today", { n: left })) : now.length ? t("All done for today") : t("No visits today")} />
      <div className="cx-in space-y-7">
        {forgotten.map((v) => (
          <Link key={v.id} href={`/connect/visits/${v.id}`} className="tap flex items-center gap-3.5 rounded-[1.6rem] bg-warn p-4 text-warn-fg">
            <AppIcon name="clock" size={26} className="shrink-0" />
            <span className="min-w-0 flex-1"><span className="block font-display text-[16.5px] font-semibold">{t("Please finish your visit with {name}", { name: v.person.first })}</span><span className="block text-[14.5px]">{t("{day}, {time}", { day: friendlyDay(v.starts_at, t), time: clock(v.starts_at) })}</span></span>
            <AppIcon name="chevronRight" size={20} className="icon-directional" />
          </Link>
        ))}
        {next ? (
          <div className="glow">
            <Glow src={next.cover} />
            <VisitCard v={next} className="melt tap flex min-h-[25rem] flex-col justify-between p-3" style={{ "--melt": "70%" } as React.CSSProperties}>
              <Cover src={next.cover} priority />
              <span className="flex items-start justify-between p-2"><Status status={next.status} glass /><Avatar who={next.person} size={54} className="ring-[3px] ring-white/70" /></span>
              <span data-guide="soon" className="glass-clear block rounded-[1.8rem] p-5">
                <span className="block text-[14.5px] text-white/80">{next.status === "arrived" ? t("You’re here now") : t("Next visit")}</span>
                <span className="block font-display text-[26px] font-semibold leading-tight">{next.person.name}</span>
                <span className="mb-4 mt-1 block text-[15.5px] text-white/85">{listed([clock(next.starts_at), minutesLabel(next.minutes, t), next.person.town], t)}</span>
                <StepBars status={next.status} dark />
                <span className="mt-4 flex items-center justify-between"><span className="text-[15px] font-medium">{next.status === "arrived" ? t("Open the visit") : t("See the details")}</span><span className="inline-flex h-11 w-11 items-center justify-center rounded-full border-2 border-white/75"><AppIcon name="arrowRight" size={20} className="icon-directional" /></span></span>
              </span>
            </VisitCard>
          </div>
        ) : (
          <Empty icon="teacup" title={now.length ? t("Lovely work today") : t("Nothing on today")} text={later[0] ? t("Your next visit is {day} at {time}, with {name}.", { day: inside(friendlyDay(later[0].starts_at, t), t), time: clock(later[0].starts_at), name: later[0].person.first }) : t("When the office gives you a visit, it will show here.")} />
        )}
        {free.length ? (
          <Link href="/connect/available" className="mist-lime tap flex items-center gap-3.5 rounded-[1.9rem] p-4 text-fg">
            <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-card/75"><AppIcon name="calendarHeart" size={24} /></span>
            <span className="min-w-0 flex-1"><span className="block font-display text-[18px] font-semibold leading-tight">{free.length === 1 ? t("One visit needs a visitor") : t("{n} visits need a visitor", { n: free.length })}</span><span className="mt-0.5 block text-[14.5px] leading-snug text-fg/75">{t("Have a look and tell us which you can do.")}</span></span>
            <AppIcon name="chevronRight" size={20} className="icon-directional" />
          </Link>
        ) : null}
        <PushCard publicKey={keys.vapidPublic} text={t("Hear straight away about new or changed visits.")} />
        {now.filter((v) => v !== next).length ? <section><Heading>{t("Also today")}</Heading><div className="tray space-y-2">{now.filter((v) => v !== next).map((v) => <VisitRow key={v.id} v={v} show="both" />)}</div></section> : null}
        {later.length ? <section><Heading action={{ href: "/connect/visits", text: t("Full diary") }}>{t("Next few days")}</Heading><div className="tray space-y-2">{later.slice(0, 5).map((v) => <VisitRow key={v.id} v={v} show="both" />)}</div></section> : null}
        <section className="mist-navy rounded-[2rem] p-5">
          <p className="font-display text-[24px] font-semibold"><Roll id="visits" text={stats.visits === 1 ? t("1 visit so far") : t("{n} visits so far", { n: stats.visits })} /></p>
          <p className="mb-4 mt-0.5 text-[15px] text-white/75">{t("Thank you for being there.")}</p>
          <span className="flex flex-wrap items-center gap-2.5"><RatingPill rating={stats.rating} count={stats.ratings} />{hearts ? <span className="inline-flex h-11 items-center gap-2 rounded-full bg-card px-4 text-[14.5px] font-semibold text-fg shadow-sm"><AppIcon name="heart" size={18} fill className="text-[#e0355a] dark:text-[#ff7d98]" /><Roll id="thanks" text={hearts === 1 ? t("1 thank you") : t("{n} thank-yous", { n: hearts })} /></span> : null}</span>
        </section>
        <HelpButton visitId={null} office={settings.officePhone} />
      </div>
    </main>
  );
}
