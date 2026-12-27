import Link from "next/link";
import { LiquidButton } from "@/components/LiquidButton";
import { bringFromWebsite, fillFor, peopleFor, plansOf, ringOf, unpaidTokens, viewVisits, visitsFor, type VisitView } from "@/lib/app/visits";
import { appKeys, series, type AppUser } from "@/lib/app/store";
import { clock, friendlyDay, friendlyTime, longDay, nowMs } from "@/lib/app/time";
import { coversFor, dealCovers, firstName, liveStatuses, moodLabel, photoUrl } from "@/lib/app/words";
import { heartFor } from "@/lib/app/thanks";
import { getPaymentLink } from "@/lib/db";
import { Roll } from "./Roll";
import { AppIcon } from "./AppIcon";
import { Carousel } from "./Carousel";
import { Live } from "./client";
import { GuidePart } from "./Guide";
import { HomeTop } from "./HomeTop";
import { CarryOn } from "./CarryOn";
import { Avatar, Heading, Status, StepBars } from "./kit";
import { LiveRing, Since } from "./LiveRing";
import { ThankYou } from "./ThankYou";
import { VisitCard, VisitRow } from "./VisitCard";
import { PushCard } from "./PushToggle";
import { CoverSlides, GlowSlides } from "./Slides";
import { WeekStrip } from "./WeekStrip";
import { getAppT } from "@/lib/app/auth";
import { inside, listed } from "@/lib/i18n/translate";

export async function ClientHome({ me }: { me: AppUser }) {
  const t = await getAppT();
  await bringFromWebsite(me);
  await fillFor(me);
  const day = 86400_000;
  const [list, rows, keys, plans, unpaid] = await Promise.all([peopleFor(me), visitsFor(me, { from: nowMs() - 45 * day, to: nowMs() + 60 * day }), appKeys(), plansOf(me), unpaidTokens(me)]);
  const all = await viewVisits(rows, me);
  // One that has just finished keeps its card for a while, so the family sees it end.
  const justNow = all.filter((v) => v.status === "finished" && v.staff && v.times.finished && Date.parse(v.times.finished) > nowMs() - 2 * 3600_000);
  const live = [...all.filter((v) => liveStatuses.includes(v.status)), ...justNow];
  const soon = all.filter((v) => (v.status === "requested" || v.status === "confirmed") && Date.parse(v.starts_at) > nowMs() - 3 * 3600_000);
  const update = all.filter((v) => v.update && v.status === "finished" && !justNow.includes(v)).at(-1);
  const hearts = new Map(await Promise.all([...justNow, ...(update ? [update] : [])].map(async (v) => [v.id, await heartFor(rows.find((r) => r.id === v.id), me)] as const)));
  const waiting = (await Promise.all((await series.list({ in: { person_id: list.map((a) => a.person.id) } })).map(async (s) => ({ s, link: await getPaymentLink(s.pay_token) })))).filter((x) => x.link?.status === "pending" && x.link.customer_email === me.email);
  const problem = plans.find((p) => p.status === "past_due");

  if (!list.length)
    return (
      <main className="cx-page">
        <HomeTop me={me} line={t("Let’s get you started")} />
        <GuidePart name="home-empty" />
        <div className="cx-in space-y-5">
          <CarryOn userId={me.id} unpaid={unpaid} />
          <div className="glow">
            <GlowSlides photos={coversFor([], 1)} />
            <div className="melt flex min-h-[27rem] flex-col justify-end p-6" style={{ "--melt": "34%" } as React.CSSProperties}>
              <CoverSlides photos={coversFor([], 1)} priority />
              <h2 className="text-[30px] font-semibold leading-[1.12]">{t("Who would you like us to visit?")}</h2>
              <p className="mt-2 text-[16px] leading-relaxed text-white/85">{t("Tell us a little about them. Then choose a day, and we’ll find the right person to pop round.")}</p>
              <div className="mt-5"><LiquidButton href="/connect/family/new?next=book" data-guide="add">{t("Add someone")}</LiquidButton></div>
            </div>
          </div>
          <ol className="tray space-y-2">
            {[["person", t("Tell us about them"), t("What they enjoy, and how to reach them")], ["diary", t("Pick a day and time"), t("A one-off visit, or regular ones")], ["heartCheck", t("Follow along"), t("See when we arrive, and how it went")]].map(([icon, a, b]) => (
              <li key={a} className="leaf flex items-center gap-3.5 p-3.5">
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-pick text-lime-400"><AppIcon name={icon} size={21} /></span>
                <span><span className="block font-display text-[16px] font-semibold text-fg">{a}</span><span className="block text-[14px] text-fg/65">{b}</span></span>
              </li>
            ))}
          </ol>
        </div>
      </main>
    );

  const next = soon.slice(0, 5);
  // Next to "with Margaret now", a photo of somebody else would look like today's visit, so their own stays put.
  const photos = dealCovers([...live.map((v) => ({ first: v.cover, alone: !!v.person.photo })), ...next.map((v) => ({ first: v.cover }))]);
  const line = live[0] && !justNow.includes(live[0]) ? t("A visit is happening now") : soon[0] ? t("Next visit: {when}", { when: inside(friendlyTime(soon[0].starts_at, t), t) }) : t("No visits booked yet");
  return (
    <main className="cx-page">
      <Live every={live.length ? 10 : 45} />
      <HomeTop me={me} line={line} />
      <div className="cx-in space-y-7">
        <CarryOn userId={me.id} unpaid={unpaid} />
        {live.map((v, i) => <LiveCard key={v.id} v={v} photos={photos[i]} said={hearts.get(v.id)?.said} />)}

        {problem ? (
          <Link href="/connect/you" className="tap flex items-center gap-3 rounded-[1.6rem] bg-warn p-4 text-[15px] font-medium text-warn-fg"><AppIcon name="card" size={22} className="shrink-0" /> {t("Your last payment didn’t go through. Tap to fix it.")}</Link>
        ) : null}
        {waiting.map(({ s }) => (
          <Link key={s.id} href={`/connect/family/${s.person_id}`} className="tap flex items-center gap-3 rounded-[1.6rem] bg-warn p-4 text-[15px] font-medium text-warn-fg"><AppIcon name="card" size={22} className="shrink-0" /> {t("One thing left: pay for {name}’s plan to start the visits.", { name: firstName(list.find((a) => a.person.id === s.person_id)?.person.name ?? "") })}</Link>
        ))}
        {all.length && list.some((a) => a.mine) ? <PushCard publicKey={keys.vapidPublic} title={t("Get updates on your phone")} text={t("Know the moment a visit starts and finishes, with fewer emails.")} /> : null}

        {soon.length ? (
          <section>
            <Heading action={{ href: "/connect/visits", text: t("See all") }}>{t("Coming up")}</Heading>
            <Carousel label={t("Upcoming visits")}>{next.map((v, i) => <SoonCard key={v.id} v={v} photos={photos[live.length + i]} small={live.length > 0} />)}</Carousel>
          </section>
        ) : !live.length ? (
          <section className="glow">
            <GlowSlides photos={coversFor([], 2)} />
            <div className="melt flex min-h-[23rem] flex-col justify-end p-6" style={{ "--melt": "36%" } as React.CSSProperties}>
              <CoverSlides photos={coversFor([], 2)} priority />
              <h2 className="text-[27px] font-semibold leading-tight">{t("Shall we pop round?")}</h2>
              <p className="mt-1.5 text-[16px] text-white/85">{t("Pick a day for {name}. It takes about a minute.", { name: firstName(list[0].person.name) })}</p>
              <div className="mt-5"><LiquidButton href="/connect/book">{t("Book a visit")}</LiquidButton></div>
            </div>
          </section>
        ) : null}

        {update ? (
          <section>
            <Heading>{t("Latest update")}</Heading>
            <div className="mist-lime rounded-[2rem] p-5 text-fg">
            <VisitCard v={update} className="tap block rounded-[1.4rem]">
              <span className="flex items-center gap-3">
                <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-card/75"><AppIcon name={update.update!.mood} size={27} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-[17px] font-semibold">{update.person.first}: {inside(moodLabel(update.update!.mood, t), t)}</span>
                  <span className="block text-[14px] text-fg/70">{listed([update.staff?.first ?? "", friendlyDay(update.starts_at, t)], t)}</span>
                </span>
              </span>
              {update.update!.photos[0] ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img src={photoUrl(update.update!.photos[0])} alt="" className="mt-4 h-44 w-full rounded-[1.4rem] object-cover" />
              ) : null}
              <span dir="auto" className="mt-4 line-clamp-3 text-[16px] leading-relaxed">“{update.update!.note}”</span>
              <span className="mt-4 inline-flex items-center gap-1.5 text-[14.5px] font-semibold">{update.rating ? t("Read it again") : t("Read the full update")} <AppIcon name="arrowRight" size={17} className="icon-directional" /></span>
            </VisitCard>
            {hearts.get(update.id) && update.staff ? <ThankYou id={update.id} staff={update.staff.first} said={hearts.get(update.id)!.said} className="mt-4" /> : null}
            </div>
          </section>
        ) : null}

        <section>
          <Heading>{t("Your week")}</Heading>
          <WeekStrip visits={all.map((v) => ({ id: v.id, at: v.starts_at, off: v.status === "cancelled" }))} empty={t("Nothing on this day.")} bookLink>
            {all.filter((v) => v.status !== "cancelled").map((v) => <VisitRow key={v.id} v={v} />)}
          </WeekStrip>
        </section>

        <section>
          <Heading>{t("Your people")}</Heading>
          <div className="no-scrollbar -mx-[1.15rem] flex gap-3 overflow-x-auto px-[1.15rem] pb-1">
            {list.map(({ person }) => (
              <Link key={person.id} href={`/connect/family/${person.id}`} data-guide="person" className="glass tap flex w-[8.6rem] shrink-0 flex-col items-center rounded-[1.8rem] px-3 pb-4 pt-4 text-center">
                <Avatar who={person} size={76} />
                <span className="mt-3 w-full truncate font-display text-[16px] font-semibold text-fg">{firstName(person.name)}</span>
                <span className="w-full truncate text-[13.5px] text-fg/60">{person.relationship ? t(person.relationship) : person.town}</span>
              </Link>
            ))}
            <Link href="/connect/family/new" className="tap flex w-[8.6rem] shrink-0 flex-col items-center justify-center rounded-[1.8rem] border-2 border-dashed border-fg/20 dark:border-fg/40 px-3 text-center text-fg">
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-card"><AppIcon name="plus" size={22} /></span>
              <span className="mt-2.5 text-[14.5px] font-semibold">{t("Add someone")}</span>
            </Link>
          </div>
        </section>

        {plans.filter((p) => p.total).map((p) => (
          <section key={p.token} className="mist-navy flex items-center gap-4 rounded-[2rem] p-5">
            <Ring value={p.total - p.left} of={p.total} />
            <div className="min-w-0 flex-1">
              <h2 className="text-[18px] font-semibold">{t("{plan} plan", { plan: p.name })}</h2>
              <p className="mt-0.5 text-[14.5px] leading-snug text-white/80">{p.left ? t("{n} of {total} visits still to book before {day}", { n: p.left, total: p.total, day: inside(friendlyDay(p.renews, t), t) }) : t("All {n} visits booked until {day}", { n: p.total, day: inside(friendlyDay(p.renews, t), t) })}</p>
            </div>
          </section>
        ))}
      </div>
    </main>
  );
}

function Ring({ value, of }: { value: number; of: number }) {
  const r = 27;
  const c = 2 * Math.PI * r;
  return (
    <span className="relative inline-flex h-16 w-16 shrink-0 items-center justify-center" aria-hidden>
      <svg viewBox="0 0 64 64" className="absolute inset-0 -rotate-90">
        <circle cx="32" cy="32" r={r} fill="none" stroke="rgba(255,255,255,.2)" strokeWidth="6" />
        <circle cx="32" cy="32" r={r} fill="none" stroke="#b5e618" strokeWidth="6" strokeLinecap="round" strokeDasharray={`${(c * Math.min(value, of)) / of} ${c}`} />
      </svg>
      <span className="font-display text-[17px] font-semibold">{value}/{of}</span>
    </span>
  );
}

/** A visit from the moment the visitor sets off until a while after it has finished: big photo, glass panel, and how far along it is. */
export async function LiveCard({ v, photos, said }: { v: VisitView; photos: string[]; /** Whether they have thanked the visitor. Missing while there is nothing to thank for yet. */ said?: boolean }) {
  const t = await getAppT();
  const here = v.status === "arrived";
  const over = v.status === "finished";
  const done = v.tasks.filter((x) => x.done_at).length;
  const last = v.tasks.filter((x) => x.done_at).sort((a, b) => a.done_at!.localeCompare(b.done_at!)).at(-1);
  const name = v.staff?.first ?? t("Your visitor");
  const ring = ringOf(v) ?? { from: v.starts_at, to: v.starts_at, done: over };
  const title = over
    ? v.person.me ? t("Your visit has finished") : t("{name}’s visit has finished", { name: v.person.first })
    : here
      ? v.person.me ? t("{name} is with you now", { name }) : t("{name} is with {person} now", { name, person: v.person.first })
      : v.person.me ? t("{name} is on the way", { name }) : t("{name} is on the way to {person}", { name, person: v.person.first });
  const line = over
    ? v.update ? moodLabel(v.update.mood, t) : t("The full update is coming soon")
    : here
      ? last ? t("Just done: {task}", { task: inside(t(last.label), t) }) : t("Arrived at {time}", { time: clock(v.times.arrived!) })
      : v.expected ? t("Expected at about {time}", { time: clock(v.expected) }) : v.eta ? t("About {n} minutes away", { n: v.eta }) : t("Due at {time}", { time: clock(v.starts_at) });
  return (
    <div className="glow">
      <GlowSlides photos={photos} />
      <VisitCard v={v} className="melt tap flex min-h-[29rem] flex-col justify-between p-3" style={{ "--melt": "70%" } as React.CSSProperties}>
        <CoverSlides photos={photos} priority />
        <span className="flex items-start justify-between p-2">
          <Status status={v.status} glass />
          {here ? <Since at={v.times.arrived!} of={v.minutes} quiet /> : null}
        </span>
        <span data-guide="live" className="glass-clear block rounded-[1.8rem] p-5">
          <span className="mb-4 flex items-center gap-4">
            {v.staff ? <LiveRing who={v.staff} {...ring} mark={v.id} /> : null}
            {/* A new key plays the change each time the visit moves on. */}
            <span key={v.status} className="cx-turn min-w-0 flex-1">
              <span className="block font-display text-[22px] font-semibold leading-[1.15]">{title}</span>
              <span className="mt-1.5 block text-[15.5px] leading-snug text-white/85">{line}</span>
            </span>
          </span>
          <StepBars status={v.status} dark />
          <span className="mt-4 flex items-center justify-between">
            <span className="text-[15px] font-medium">{here && v.tasks.length ? <Roll id={`tasks:${v.id}`} text={t("{n} of {total} things done", { n: done, total: v.tasks.length })} /> : over ? (v.update ? t("Read the full update") : t("Open the visit")) : t("Follow the visit")}</span>
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-full border-2 border-white/75"><AppIcon name="arrowRight" size={20} className="icon-directional" /></span>
          </span>
        </span>
      </VisitCard>
      {said !== undefined && v.staff ? <div className="mt-3"><ThankYou id={v.id} staff={v.staff.first} said={said} className="shadow-lg" /></div> : null}
    </div>
  );
}

async function SoonCard({ v, photos, small }: { v: VisitView; photos: string[]; small?: boolean }) {
  const t = await getAppT();
  return (
    <div className="glow">
      <GlowSlides photos={photos} />
      <VisitCard v={v} guide="soon" className={`melt flex flex-col justify-between p-5 ${small ? "min-h-[24rem]" : "min-h-[27rem]"}`} style={{ "--melt": "46%" } as React.CSSProperties}>
        <CoverSlides photos={photos} priority={!small} />
        <span><Status status={v.status} late={v.late} glass /></span>
        <span className="flex flex-col items-center text-center">
          <span className="mb-3 flex -space-x-3">
            {v.person.photo && photos.includes(v.cover) ? null : <Avatar who={v.person} size={56} className="ring-[3px] ring-white/80" />}
            {v.staff ? <Avatar who={v.staff} size={56} className="ring-[3px] ring-white/80" /> : null}
          </span>
          <span className="font-display text-[27px] font-semibold leading-[1.12]">{v.title}</span>
          <span className="mt-2 text-[16px] text-white/90">{t("{day}, {time}", { day: longDay(v.starts_at, t), time: clock(v.starts_at) })}</span>
          {v.expected ? <span className="text-[16px] font-semibold text-lime-400">{t("Expected at about {time}", { time: clock(v.expected) })}</span> : null}
          <span className="text-[15px] text-white/75">{v.staff ? t("with {name}", { name: v.staff.name }) : v.person.town}</span>
        </span>
      </VisitCard>
    </div>
  );
}

