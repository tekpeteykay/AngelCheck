"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { book, payNow } from "@/app/connect/actions";
import type { PlanKind } from "@/lib/pricing";
import type { Mini } from "@/lib/app/visits";
import { addDays, dayKey, dayName, listOf, longDay, weekday } from "@/lib/app/time";
import { minutesLabel, taskIdeas, unpaidUrl, type Unpaid } from "@/lib/app/words";
import { clearDraft, readDraft, writeDraft } from "../forms/draft";
import { cx } from "../ui";
import { Roll } from "./Roll";
import { AppIcon } from "./AppIcon";
import { CameraChoice } from "./Camera";
import { CancelBooking } from "./ClientVisit";
import { Btn, Chips, MainButton, Outside, useAct, useToast } from "./client";
import { Avatar, Cover } from "./kit";
import { RemoveSheet } from "./RemovePerson";
import { GuidePart } from "./Guide";
import { SwipeGroup, SwipeRow } from "./SwipeRow";
import { TimePicker } from "./TimePicker";
import { DayPicker } from "./WeekStrip";
import { useT } from "../Language";
import { listed, type T } from "@/lib/i18n/translate";
import { withParts } from "./parts";

export type Offer = { id: string; kind: PlanKind; name: string; summary: string; allowance: string; minutes: number; price: number; after: { price: number; months: number } | null; days: number; everyWeeks: number; weekdays: boolean; best: boolean };
type Plan = { token: string; name: string; minutes: number; left: number; total: number };
type Props = { draft: string; office: boolean; camera: boolean; people: (Mini & { me: boolean; /** They may take this person off the list. */ mine: boolean; town: string; address: string; cover: "covered" | "not-covered" | "invalid" })[]; offers: Offer[]; plans: Plan[]; visitors: Mini[]; start: { who: string; day: string; staff: string }; /** Bookings still waiting to be paid. */ unpaid: string[]; /** Set when they have just left the payment page. */ left: Unpaid | null; pay: "now" | "test" | "later" };

/** Prices are in pounds and written the British way everywhere, as on the website. The invisible marks keep the £ in front in Arabic. */
const pounds = (p: number) => `\u2066${new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", minimumFractionDigits: p % 100 ? 2 : 0 }).format(p / 100)}\u2069`;
const shots = ["/images/smiling-client-at-home.jpg", "/images/regular-wellbeing-check.jpg", "/images/friends-laughing-together.jpg", "/images/neighbourhood-walk.jpg"];
const allSteps = ["who", "what", "when", "extras", "camera", "check"] as const;
type Step = (typeof allSteps)[number];

type Kept = { who: string; regular: boolean; offerId: string; token: string; minutes: number; date: string; time: string; days: number[]; tasks: string[]; ask: string; staff: string; camera?: "" | "yes" | "no" };
/** Booked but not paid. `sent` is what was booked, to tell whether anything has changed since. */
type Booked = Unpaid & { sent: string };

/** "2 visits a week", "1 visit every 2 weeks" */
function rhythm(o: Offer, t: T) {
  if (o.everyWeeks === 1) return o.days === 1 ? t("1 visit a week") : t("{n} visits a week", { n: o.days });
  return o.days === 1 ? t("1 visit every {weeks} weeks", { weeks: o.everyWeeks }) : t("{n} visits every {weeks} weeks", { n: o.days, weeks: o.everyWeeks });
}

export function BookFlow({ draft, office, camera: filming, people, offers, plans, visitors, start, unpaid, left, pay }: Props) {
  const t = useT();
  const router = useRouter();
  // The camera question is there only while the office has cameras switched on.
  const steps = allSteps.filter((s) => s !== "camera" || filming);
  const { busy, act } = useAct();
  const toast = useToast();
  const tomorrow = addDays(dayKey(), 1);
  const canVisit = people.filter((p) => p.cover === "covered");
  const first = canVisit.find((p) => p.id === start.who) ?? (people.length === 1 ? canVisit[0] : undefined);
  const [step, setStep] = useState<Step>(first ? "what" : "who");
  const [who, setWho] = useState(first?.id ?? "");
  const [regular, setRegular] = useState(false);
  const [offerId, setOfferId] = useState("");
  const [token, setToken] = useState("");
  const [minutes, setMinutes] = useState(60);
  const [date, setDate] = useState(/^\d{4}-\d{2}-\d{2}$/.test(start.day) && start.day >= tomorrow ? start.day : tomorrow);
  const [time, setTime] = useState("");
  const [days, setDays] = useState<number[]>([]);
  const [tasks, setTasks] = useState<string[]>([]);
  const [ask, setAsk] = useState("");
  const [staff, setStaff] = useState(start.staff);
  const [camera, setCamera] = useState<"" | "yes" | "no">("");
  const [agreed, setAgreed] = useState(false);
  const [find, setFind] = useState("");
  const [booked, setBooked] = useState<Booked | null>(null);
  const [removing, setRemoving] = useState<{ id: string; close: () => void } | null>(null);

  const person = people.find((p) => p.id === who);
  const leaving = people.find((p) => p.id === removing?.id);
  const offer = offers.find((o) => o.id === offerId);
  const plan = plans.find((p) => p.token === token);
  const isPlan = !!offer && offer.kind !== "one-off";
  const length = office ? minutes : plan?.minutes ?? offer?.minutes ?? 60;
  const daysLeft = isPlan ? offer.days - days.length : 0;
  let firstDay = date;
  if (isPlan && days.length) while (!days.includes(weekday(firstDay))) firstDay = addDays(firstDay, 1);

  useEffect(() => { window.scrollTo({ top: 0 }); }, [step]);

  const choices = JSON.stringify({ who, regular, offerId, token, minutes, date, time, days, tasks, ask, staff, camera } satisfies Kept);
  const pack = (b: Booked | null) => ({ all: JSON.stringify({ ...JSON.parse(choices), unpaid: b ?? undefined }) });

  // Choices are kept on the phone, so a booking can be finished later. The agreement tick is kept only for
  // a booking that was already made and agreed to, when they come back from the payment page.
  const ready2save = useRef(false);
  useEffect(() => {
    // Without the saved choices, the booking's own page is the next best place: it has a Pay now button.
    const giveUp = () => { if (left) router.replace(left.back); };
    const d = readDraft(draft);
    if (!d) return giveUp();
    let k: Kept & { unpaid?: Booked };
    try { k = JSON.parse(d.values.all); } catch { return giveUp(); }
    if (k.unpaid && !unpaid.includes(k.unpaid.token)) { clearDraft(draft); return giveUp(); } // paid or cancelled since
    if (left && left.token !== k.unpaid?.token) return giveUp();
    if (k.unpaid && !left && ((start.who && start.who !== k.who) || start.day || start.staff)) return; // they asked for another visit, so the unpaid one is left alone
    const sold = offers.some((o) => o.id === k.offerId) || plans.some((p) => p.token === k.token) || office;
    if (!canVisit.some((p) => p.id === k.who) || (start.who && start.who !== k.who) || !sold) return giveUp();
    const late = k.date < tomorrow;
    /* eslint-disable react-hooks/set-state-in-effect */
    setWho(k.who);
    setRegular(k.regular);
    setOfferId(offers.some((o) => o.id === k.offerId) ? k.offerId : "");
    setToken(plans.some((p) => p.token === k.token) ? k.token : "");
    setMinutes(k.minutes);
    setDate(start.day >= tomorrow ? start.day : late ? tomorrow : k.date);
    setTime(k.time);
    setDays(k.days);
    setTasks(k.tasks);
    setAsk(k.ask);
    setStaff(start.staff || (visitors.some((v) => v.id === k.staff) ? k.staff : ""));
    setCamera(k.camera ?? "");
    if (k.unpaid) {
      setBooked(k.unpaid);
      setAgreed(JSON.stringify({ ...k, unpaid: undefined }) === k.unpaid.sent);
    }
    const at = filming && d.step === "check" && !k.camera ? "camera" : !filming && d.step === "camera" ? "extras" : (d.step as Step);
    setStep(late || start.day ? "when" : at);
    /* eslint-enable react-hooks/set-state-in-effect */
    if (!k.unpaid) toast(t("Welcome back. We kept your choices."));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    // The first run is the empty page, which must not replace what was kept.
    if (!ready2save.current) { ready2save.current = true; return; }
    if (step === "who" || (step === "what" && !office)) return;
    writeDraft(draft, step, pack(booked));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft, office, step, choices, booked]);

  const back = () => {
    const i = steps.indexOf(step);
    if (i === 0 || (step === "what" && first)) return booked ? router.push("/connect") : router.back(); // one step back could be the payment page
    setStep(steps[i - 1]);
  };
  const pickOffer = (o: Offer) => {
    if (o.id !== offerId) setAgreed(false);
    setOfferId(o.id);
    setToken("");
    setDays(o.kind === "one-off" ? [] : o.days === 5 ? [1, 2, 3, 4, 5] : []);
    setStep("when");
  };
  const toggleDay = (d: number) => {
    if (!offer) return;
    if (offer.days === 1) return setDays([d]);
    setDays(days.includes(d) ? days.filter((x) => x !== d) : days.length < offer.days ? [...days, d].sort() : days);
  };
  /** The half-done booking was for someone who is no longer on the list. */
  const removed = (id: string) => {
    if (id !== who) return;
    clearDraft(draft);
    setBooked(null);
    setAgreed(false);
    setWho("");
  };
  /** Another visit altogether. The unpaid one stays in their diary, with its own Pay now button. */
  const startAgain = () => {
    clearDraft(draft);
    setBooked(null);
    setAgreed(false);
    setOfferId("");
    setToken("");
    setDate(tomorrow);
    setTime("");
    setDays([]);
    setTasks([]);
    setAsk("");
    setStaff("");
    setCamera("");
    setStep(people.length > 1 ? "who" : "what");
    router.replace("/connect/book");
  };
  const send = () => act(async () => {
    // Nothing changed since they left the payment page: pay for the same booking, don't make a second one.
    const r = booked && booked.sent === choices ? await payNow(booked.token, booked.back, true) : await book({ replaces: booked?.token, personId: who, planId: offerId || undefined, planToken: token || undefined, date: firstDay, time, days, tasks, ask, staffId: staff || undefined, agreed, minutes, camera: filming && camera ? camera === "yes" : undefined });
    if (r.ok && r.unpaid) {
      // Saved before the payment page opens, so both its own back link and the phone's back button return here.
      const b = { ...r.unpaid, sent: choices };
      writeDraft(draft, "check", pack(b));
      setBooked(b);
      window.history.replaceState(null, "", unpaidUrl(b));
    } else if (r.ok) clearDraft(draft);
    return r;
  });

  const titles: Record<Step, string> = {
    who: t("Who is the visit for?"),
    what: t("What would you like?"),
    when: isPlan ? t("Which days suit best?") : t("When shall we come?"),
    extras: person ? t("What would {name} enjoy?", { name: person.first }) : t("What would they enjoy?"),
    camera: t("Would you like the visitor to wear a camera?"),
    check: t("Does this look right?"),
  };
  const ready = step === "when" ? !!time && daysLeft === 0 : step === "camera" ? !!camera : true;
  const chosen = visitors.find((v) => v.id === staff);

  return (
    <main className="cx-booking cx-top min-h-svh px-[1.15rem] pb-[calc(env(safe-area-inset-bottom)+8rem)]">
      <GuidePart name={`book-${step}`} />
      <header className="flex items-center gap-3">
        <button type="button" onClick={back} aria-label={t("Back")} className="glass tap inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-fg"><AppIcon name="chevronLeft" size={22} className="icon-directional" /></button>
        <div role="img" aria-label={t("Step {n} of {total}", { n: steps.indexOf(step) + 1, total: steps.length })} className="flex flex-1 gap-1.5">
          {steps.map((s, i) => <span key={s} className={cx("h-1.5 flex-1 rounded-full transition-colors duration-500", i <= steps.indexOf(step) ? "bg-accent" : "bg-fg/12 dark:bg-fg/25")} />)}
        </div>
        <Link href="/connect" aria-label={t("Close")} className="glass tap inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-fg"><AppIcon name="close" size={20} /></Link>
      </header>

      <div key={step} className="cx-in">
        <h1 className="mb-5 mt-7 text-[30px] font-semibold leading-[1.12] text-fg">{titles[step]}</h1>

        {step === "who" ? (
          <div className="space-y-2.5">
            {people.length > 8 ? <input aria-label={t("Search by name")} placeholder={t("Search by name")} value={find} onChange={(e) => setFind(e.target.value)} className="field" /> : null}
            <SwipeGroup>{people.filter((p) => p.name.toLowerCase().includes(find.toLowerCase())).map((p) => {
              const pick = () => { if (p.cover !== "covered") return router.push(`/connect/family/${p.id}?edit=1&next=book`); if (p.id !== who) setAgreed(false); setWho(p.id); setStep("what"); };
              const look = "glass tap flex w-full items-center gap-4 rounded-[1.8rem] p-3.5 text-start";
              const inside = (
                <>
                  <Avatar who={p} size={64} />
                  <span className="min-w-0 flex-1"><span className="block truncate font-display text-[19px] font-semibold text-fg">{p.name}</span><span className={cx("block text-[14.5px]", p.cover === "covered" ? "text-fg/65" : "font-medium text-bad")}>{p.cover === "covered" ? p.town : p.cover === "invalid" ? t("Please add the whole postcode") : t("We’re not visiting this area right now")}</span></span>
                  <AppIcon name="chevronRight" size={20} className="icon-directional me-2 text-fg/50" />
                </>
              );
              return p.mine ? <SwipeRow key={p.id} guide="person" actions={[{ label: t("Remove {name}", { name: p.first }), icon: "bin", tone: "red", run: (close) => setRemoving({ id: p.id, close }) }]} onTap={pick} className={look}>{inside}</SwipeRow> : <button key={p.id} type="button" data-guide="person" onClick={pick} className={look}>{inside}</button>;
            })}</SwipeGroup>
            <Link href={office ? "/connect/clients/new" : "/connect/family/new?next=book"} data-guide="new" className="tap flex min-h-16 items-center justify-center gap-2 rounded-[1.8rem] border-2 border-dashed border-fg/20 dark:border-fg/40 text-[16px] font-semibold text-fg"><AppIcon name="plus" size={20} /> {office ? t("New client") : t("Someone new")}</Link>
            {people.some((p) => p.mine) ? <p className={cx("px-1 pt-2 text-center text-[14px] text-fg/60", office && "lg:hidden")}>{t("To remove someone, swipe their name to the left.")}</p> : null}
          </div>
        ) : null}

        {step === "what" && office ? (
          <div className="space-y-5">
            <p className="text-[15.5px] text-fg/70">{`You’re booking for ${person?.first}. Payment is arranged by the team.`}</p>
            <Chips guide="length" options={[30, 60, 90, 120].map((m) => ({ value: String(m), label: minutesLabel(m, t) }))} value={[String(minutes)]} onChange={(v) => setMinutes(Number(v[0]))} />
          </div>
        ) : null}

        {step === "what" && !office ? (
          <div className="space-y-4">
            {plans.map((p) => (
              <button key={p.token} type="button" onClick={() => { setToken(p.token); setOfferId(""); setDays([]); setStep("when"); }} className="mist-lime tap flex w-full items-center gap-4 rounded-[1.8rem] p-5 text-start text-fg">
                <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-card/75"><AppIcon name="heartCheck" size={24} /></span>
                <span className="flex-1"><span className="block font-display text-[18px] font-semibold">{t("Use your {plan} plan", { plan: p.name })}</span><span className="block text-[15px] text-fg/75">{t("{n} of {total} visits left. Nothing to pay.", { n: p.left, total: p.total })}</span></span>
                <AppIcon name="chevronRight" size={20} className="icon-directional" />
              </button>
            ))}
            <div role="tablist" data-guide="often" className="grid grid-cols-2 rounded-full bg-card/60 p-1">
              {[[t("Just once"), false], [t("Regular visits"), true]].map(([label, r]) => (
                <button key={String(label)} type="button" role="tab" aria-selected={regular === r} onClick={() => setRegular(r as boolean)} className={cx("min-h-12 rounded-full text-[15.5px] font-semibold transition-colors", regular === r ? "bg-pick text-white" : "text-fg/75")}>{label}</button>
              ))}
            </div>
            {!regular ? (
              <div className="grid grid-cols-2 gap-3">
                {offers.filter((o) => o.kind === "one-off").map((o, i) => (
                  <button key={o.id} type="button" data-guide="offer" onClick={() => pickOffer(o)} className="melt tap flex min-h-[15.5rem] flex-col justify-end !rounded-[1.7rem] p-4 text-start" style={{ "--melt": "30%" } as React.CSSProperties}>
                    <Cover src={shots[i % shots.length]} sizes="240px" />
                    <span className="font-display text-[22px] font-semibold leading-tight">{minutesLabel(o.minutes, t)}</span>
                    <span className="mt-1 text-[14px] leading-snug text-white/85">{o.summary}</span>
                    <span className="mt-3 self-start rounded-full bg-card px-3.5 py-1.5 text-[15px] font-bold text-fg">{pounds(o.price)}</span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="space-y-3">
                {offers.filter((o) => o.kind !== "one-off").map((o) => (
                  <button key={o.id} type="button" data-guide="offer" onClick={() => pickOffer(o)} className={cx("tap block w-full rounded-[1.8rem] p-5 text-start", o.best && o.kind === "subscription" ? "mist-navy" : "glass text-fg")}>
                    <span className="flex items-start justify-between gap-3">
                      <span className="font-display text-[20px] font-semibold leading-tight">{o.name}</span>
                      <span className="shrink-0 text-end"><span className="font-display text-[21px] font-semibold">{pounds(o.price)}</span><span className="block text-[13px] opacity-75">{t("every 4 weeks")}</span></span>
                    </span>
                    <span className="mt-1.5 block text-[15.5px] opacity-85">{listed([rhythm(o, t), t("{time} each", { time: minutesLabel(o.minutes, t) })], t)}</span>
                    {o.after ? <span className="mt-2 block text-[13.5px] opacity-75">{t("For your first {n} months, then {price}", { n: o.after.months, price: pounds(o.after.price) })}</span> : null}
                    {o.kind === "international" ? <span className="mt-2 inline-flex items-center gap-1.5 text-[13.5px] font-medium"><AppIcon name="globe" size={16} /> {t("For families living abroad")}</span> : null}
                  </button>
                ))}
              </div>
            )}
            <div className="rounded-[1.6rem] bg-card/50 p-4 text-[14.5px] leading-snug text-fg/75">
              <strong className="font-semibold text-fg">{t("Worried about someone right now?")}</strong>{" "}
              {withParts(t("In an emergency call [999]."), (words) => <a href="tel:999" className="font-semibold underline">{words}</a>)}{" "}
              {withParts(t("For a check on their welfare, [ask on our website]."), (words) => <Outside href="/welfare-checks#request" className="font-semibold underline">{words}</Outside>)}
            </div>
          </div>
        ) : null}

        {step === "when" ? (
          <div className="space-y-6">
            {isPlan ? (
              <div>
                <p className="mb-3 text-[15.5px] text-fg/70">{offer.days === 5 ? t("We’ll visit every weekday.") : `${offer.days === 1 ? t("Pick one day.") : t("Pick {n} days.", { n: offer.days })} ${offer.everyWeeks === 1 ? t("We’ll come every week.") : t("We’ll come every {n} weeks.", { n: offer.everyWeeks })}`}</p>
                <Chips guide="days" many options={[1, 2, 3, 4, 5, 6, 7].slice(0, offer.weekdays ? 5 : 7).map((d) => ({ value: String(d), label: dayName(d, t) }))} value={days.map(String)} onChange={(v) => { if (offer.days < 5) toggleDay(Number(v.find((x) => !days.includes(Number(x))) ?? days.find((x) => !v.includes(String(x))))); }} />
              </div>
            ) : null}
            <div>
              {isPlan ? <p className="mb-2 px-1 text-[15px] font-semibold text-fg">{t("Starting from")}</p> : null}
              <DayPicker value={date} onChange={setDate} min={office ? dayKey() : tomorrow} />
            </div>
            <TimePicker value={time} onChange={setTime} />
            <p className="px-1 text-[13.5px] text-fg/60">{t("All times are UK time.")}</p>
          </div>
        ) : null}

        {step === "extras" ? (
          <div className="space-y-7">
            <Chips guide="ideas" many options={taskIdeas.map((idea) => ({ value: idea, label: t(idea) }))} value={tasks} onChange={setTasks} />
            {visitors.length ? (
              <div>
                <p className="mb-3 px-1 text-[15.5px] font-semibold text-fg">{t("Ask for someone you know?")}</p>
                <div data-guide="visitor" className="no-scrollbar -mx-[1.15rem] flex gap-3 overflow-x-auto px-[1.15rem]">
                  {visitors.map((v) => (
                    <button key={v.id} type="button" aria-pressed={staff === v.id} onClick={() => setStaff(staff === v.id ? "" : v.id)} className={cx("tap flex w-28 shrink-0 flex-col items-center rounded-[1.6rem] p-3", staff === v.id ? "bg-pick text-white" : "glass text-fg")}>
                      <Avatar who={v} size={58} /><span className="mt-2 w-full truncate text-center text-[15px] font-semibold">{v.first}</span>
                    </button>
                  ))}
                </div>
                <p className="mt-2 px-1 text-[13.5px] text-fg/60">{t("We’ll do our best, and tell you if they’re not free.")}</p>
              </div>
            ) : null}
            <div>
              <label htmlFor="ask" className="mb-2 block px-1 text-[15.5px] font-semibold text-fg">{t("Anything we should know?")}</label>
              <textarea id="ask" data-guide="note" dir="auto" value={ask} onChange={(e) => setAsk(e.target.value)} maxLength={600} placeholder={t("For example: she’d love to talk about her garden")} className="field" />
            </div>
          </div>
        ) : null}

        {step === "camera" && person ? <CameraChoice first={person.first} me={person.me} office={office} value={camera} onChange={setCamera} /> : null}

        {step === "check" && person ? (
          <div className="space-y-4">
            {booked ? (
              <div className="mist-lime rounded-[1.7rem] p-4 text-[15.5px] leading-snug text-fg">
                <p>{t("You haven’t paid yet. Your booking is just as you left it.")}</p>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                  <button type="button" onClick={startAgain} className="min-h-11 font-semibold underline">{t("Book a different visit")}</button>
                  <CancelBooking sm token={booked.token} done={(r) => { if (!r.ok) return r; clearDraft(draft); return r.go ? r : { ...r, go: "/connect", swap: true }; }} />
                </div>
              </div>
            ) : null}
            <div className="glass rounded-[2rem] p-5">
              <div className="flex items-center gap-4">
                <Avatar who={person} size={62} />
                <div><p className="font-display text-[20px] font-semibold text-fg">{person.name}</p><p className="text-[15px] text-fg/65">{isPlan ? t("{plan} plan", { plan: offer.name }) : minutesLabel(length, t)}</p></div>
              </div>
              <dl className="mt-4 divide-y divide-fg/[0.08] text-[15.5px]">
                <Line k={t("Where")} v={person.address} change={() => router.push(`/connect/family/${person.id}?edit=1&next=book`)} />
                <Line k={isPlan ? t("First visit") : t("When")} change={() => setStep("when")} v={t("{day}, {time}", { day: longDay(`${firstDay}T12:00:00Z`, t), time })} />
                {isPlan ? <Line k={t("Then")} v={listed([days.length === 5 ? t("Every weekday") : listOf(days.map((d) => dayName(d, t)), t), offer.everyWeeks > 1 ? t("every {n} weeks", { n: offer.everyWeeks }) : ""], t)} /> : null}
                <Line k={t("Things to do")} v={tasks.length ? listed(tasks.map((x) => t(x)), t) : t("Nothing special")} change={() => setStep("extras")} />
                {ask ? <Line k={t("Your note")} v={ask} change={() => setStep("extras")} /> : null}
                {filming && camera ? <Line k={t("Body camera")} v={camera === "no" ? t("No") : person.me ? t("Yes, and we’ll ask you at the door") : t("Yes, if {name} is happy with it at the door", { name: person.first })} change={() => setStep("camera")} /> : null}
                {chosen ? <Line k={t("You asked for")} v={chosen.first} change={() => setStep("extras")} /> : null}
                {offer && !office ? <Line k={t("Price")} v={isPlan ? t("{price} every 4 weeks", { price: pounds(offer.price) }) : pounds(offer.price)} roll /> : null}
                {plan ? <Line k={t("Price")} v={t("Part of your plan")} strong /> : null}
              </dl>
              {offer?.after ? <p className="mt-2 text-[14px] leading-snug text-fg/70">{t("{price} every 4 weeks after your first {n} months.", { price: pounds(offer.after.price), n: offer.after.months })}</p> : null}
            </div>
            {offer && !office ? (
              <label data-guide="agree" className="flex cursor-pointer items-start gap-3.5 rounded-[1.6rem] bg-card/60 p-4 text-[15px] leading-snug text-fg">
                <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 h-6 w-6 shrink-0 accent-accent" />
                <span>{withParts(t("{name} is happy with this, and I agree to the [terms].", { name: person.first }), (words) => <Outside href="/legal/terms" className="font-semibold underline">{words}</Outside>)}{isPlan ? ` ${t("I understand the plan renews every 4 weeks until I cancel it.")}` : ""}</span>
              </label>
            ) : null}
            {offer && pay === "later" && !office ? <p className="px-2 text-[14.5px] leading-snug text-fg/70">{t("Nothing to pay right now. Our team will be in touch about payment.")}</p> : null}
          </div>
        ) : null}
      </div>

      {step !== "who" && !(step === "what" && !office) ? (
        <>
          <div className="cx-nav-fade !h-32" />
          <div data-floor className="cx-foot fixed inset-x-0 bottom-0 z-40 mx-auto w-full max-w-[480px] px-[1.15rem] pb-[calc(env(safe-area-inset-bottom)+1.1rem)]">
            {step === "check" ? (
              <MainButton data-guide="send" busy={busy} disabled={!!offer && !office && !agreed} onClick={send}>{offer && !office && pay === "now" ? <Roll id="pay" text={t("Book and pay {price}", { price: pounds(offer.price) })} /> : t("Book it")}</MainButton>
            ) : (
              <Btn data-guide="next" className="w-full" disabled={!ready} onClick={() => setStep(steps[steps.indexOf(step) + 1])}>
                {step === "when" && daysLeft > 0 ? (daysLeft === 1 ? t("Pick 1 more day") : <Roll text={t("Pick {n} more days", { n: daysLeft })} />) : step === "when" && !time ? t("Pick a time") : step === "camera" && !camera ? t("Pick one") : step === "extras" && !tasks.length && !ask && !staff ? t("Skip this") : t("Next")}
              </Btn>
            )}
          </div>
        </>
      ) : null}
      {leaving ? <RemoveSheet key={leaving.id} person={leaving} stay close={() => { removing?.close(); setRemoving(null); }} onRemoved={() => { setRemoving(null); removed(leaving.id); }} /> : null}
    </main>
  );
}

function Line({ k, v, strong, roll, change }: { k: string; v: string; strong?: boolean; /** A price, which rolls when they pick another. */ roll?: boolean; change?: () => void }) {
  const t = useT();
  return (
    <div className="flex items-start justify-between gap-3 py-3">
      <div className="min-w-0"><dt className="text-[14px] text-fg/60">{k}</dt><dd dir="auto" className={cx("break-words text-fg rtl:text-right", strong || roll ? "font-display text-[19px] font-semibold" : "text-[16px] font-medium")}>{roll ? <Roll id="price" text={v} /> : v}</dd></div>
      {change ? <button type="button" data-guide="change" aria-label={`${t("Change")}: ${k}`} onClick={change} className="-me-2 min-h-11 shrink-0 px-2 text-[15px] font-semibold text-accent">{t("Change")}</button> : null}
    </div>
  );
}
