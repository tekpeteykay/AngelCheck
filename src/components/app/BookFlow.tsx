"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { book } from "@/app/connect/actions";
import type { PlanKind } from "@/lib/pricing";
import type { Mini } from "@/lib/app/visits";
import { addDays, dayKey, dayNames, longDay, weekday } from "@/lib/app/time";
import { minutesLabel, taskIdeas } from "@/lib/app/words";
import { clearDraft, readDraft, writeDraft } from "../forms/draft";
import { cx } from "../ui";
import { AppIcon } from "./AppIcon";
import { CameraChoice } from "./Camera";
import { Btn, Chips, MainButton, Outside, useAct, useToast } from "./client";
import { Avatar, Cover } from "./kit";
import { TimePicker } from "./TimePicker";
import { DayPicker } from "./WeekStrip";

export type Offer = { id: string; kind: PlanKind; name: string; summary: string; allowance: string; minutes: number; price: number; after: { price: number; months: number } | null; days: number; everyWeeks: number; weekdays: boolean; best: boolean };
type Plan = { token: string; name: string; minutes: number; left: number; total: number };
type Props = { draft: string; office: boolean; camera: boolean; people: (Mini & { me: boolean; town: string; address: string; cover: "covered" | "not-covered" | "invalid" })[]; offers: Offer[]; plans: Plan[]; visitors: Mini[]; start: { who: string; day: string; staff: string }; pay: "now" | "test" | "later" };

const pounds = (p: number) => new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", minimumFractionDigits: p % 100 ? 2 : 0 }).format(p / 100);
const shots = ["/images/smiling-client-at-home.jpg", "/images/regular-wellbeing-check.jpg", "/images/friends-laughing-together.jpg", "/images/neighbourhood-walk.jpg"];
const allSteps = ["who", "what", "when", "extras", "camera", "check"] as const;
type Step = (typeof allSteps)[number];

type Kept = { who: string; regular: boolean; offerId: string; token: string; minutes: number; date: string; time: string; days: number[]; tasks: string[]; ask: string; staff: string; camera?: "" | "yes" | "no" };

export function BookFlow({ draft, office, camera: filming, people, offers, plans, visitors, start, pay }: Props) {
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

  const person = people.find((p) => p.id === who);
  const offer = offers.find((o) => o.id === offerId);
  const plan = plans.find((p) => p.token === token);
  const isPlan = !!offer && offer.kind !== "one-off";
  const length = office ? minutes : plan?.minutes ?? offer?.minutes ?? 60;
  const daysLeft = isPlan ? offer.days - days.length : 0;
  let firstDay = date;
  if (isPlan && days.length) while (!days.includes(weekday(firstDay))) firstDay = addDays(firstDay, 1);

  useEffect(() => { window.scrollTo({ top: 0 }); }, [step]);

  // Choices are kept on the phone, so a booking can be finished later. The agreement tick never is.
  const ready2save = useRef(false);
  useEffect(() => {
    const d = readDraft(draft);
    if (!d) return;
    let k: Kept;
    try { k = JSON.parse(d.values.all); } catch { return; }
    const sold = offers.some((o) => o.id === k.offerId) || plans.some((p) => p.token === k.token) || office;
    if (!canVisit.some((p) => p.id === k.who) || (start.who && start.who !== k.who) || !sold) return;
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
    const at = filming && d.step === "check" && !k.camera ? "camera" : !filming && d.step === "camera" ? "extras" : (d.step as Step);
    setStep(late || start.day ? "when" : at);
    /* eslint-enable react-hooks/set-state-in-effect */
    toast("Welcome back. We kept your choices.");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    // The first run is the empty page, which must not replace what was kept.
    if (!ready2save.current) { ready2save.current = true; return; }
    if (step === "who" || (step === "what" && !office)) return;
    writeDraft(draft, step, { all: JSON.stringify({ who, regular, offerId, token, minutes, date, time, days, tasks, ask, staff, camera } satisfies Kept) });
  }, [draft, office, step, who, regular, offerId, token, minutes, date, time, days, tasks, ask, staff, camera]);

  const back = () => {
    const i = steps.indexOf(step);
    if (i === 0 || (step === "what" && first)) return router.back();
    setStep(steps[i - 1]);
  };
  const pickOffer = (o: Offer) => {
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
  const send = () => act(() => book({ personId: who, planId: offerId || undefined, planToken: token || undefined, date: firstDay, time, days, tasks, ask, staffId: staff || undefined, agreed, minutes, camera: filming && camera ? camera === "yes" : undefined }), () => clearDraft(draft));

  const titles: Record<Step, string> = {
    who: "Who is the visit for?",
    what: "What would you like?",
    when: isPlan ? "Which days suit best?" : "When shall we come?",
    extras: `What would ${person?.first ?? "they"} enjoy?`,
    camera: "Would you like the visitor to wear a camera?",
    check: "Does this look right?",
  };
  const ready = step === "when" ? !!time && daysLeft === 0 : step === "camera" ? !!camera : true;
  const chosen = visitors.find((v) => v.id === staff);

  return (
    <main className="cx-top min-h-svh px-[1.15rem] pb-[calc(env(safe-area-inset-bottom)+8rem)]">
      <header className="flex items-center gap-3">
        <button type="button" onClick={back} aria-label="Back" className="glass tap inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-navy-900"><AppIcon name="chevronLeft" size={22} /></button>
        <div role="img" aria-label={`Step ${steps.indexOf(step) + 1} of ${steps.length}`} className="flex flex-1 gap-1.5">
          {steps.map((s, i) => <span key={s} className={cx("h-1.5 flex-1 rounded-full transition-colors duration-500", i <= steps.indexOf(step) ? "bg-navy-800" : "bg-navy-900/12")} />)}
        </div>
        <Link href="/connect" aria-label="Close" className="glass tap inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-navy-900"><AppIcon name="close" size={20} /></Link>
      </header>

      <div key={step} className="cx-in">
        <h1 className="mb-5 mt-7 text-[30px] font-semibold leading-[1.12] text-navy-900">{titles[step]}</h1>

        {step === "who" ? (
          <div className="space-y-2.5">
            {people.length > 8 ? <input aria-label="Search by name" placeholder="Search by name" value={find} onChange={(e) => setFind(e.target.value)} className="field" /> : null}
            {people.filter((p) => p.name.toLowerCase().includes(find.toLowerCase())).map((p) => (
              <button key={p.id} type="button" onClick={() => { if (p.cover !== "covered") return router.push(`/connect/family/${p.id}?edit=1&next=book`); setWho(p.id); setStep("what"); }} className="glass tap flex w-full items-center gap-4 rounded-[1.8rem] p-3.5 text-left">
                <Avatar who={p} size={64} />
                <span className="min-w-0 flex-1"><span className="block truncate font-display text-[19px] font-semibold text-navy-900">{p.name}</span><span className={cx("block text-[14.5px]", p.cover === "covered" ? "text-navy-900/65" : "font-medium text-[#8f1d22]")}>{p.cover === "covered" ? p.town : p.cover === "invalid" ? "Please add the whole postcode" : "We’re not visiting this area right now"}</span></span>
                <AppIcon name="chevronRight" size={20} className="mr-2 text-navy-900/50" />
              </button>
            ))}
            <Link href={office ? "/connect/clients/new" : "/connect/family/new?next=book"} className="tap flex min-h-16 items-center justify-center gap-2 rounded-[1.8rem] border-2 border-dashed border-navy-900/20 text-[16px] font-semibold text-navy-900"><AppIcon name="plus" size={20} /> {office ? "New client" : "Someone new"}</Link>
          </div>
        ) : null}

        {step === "what" && office ? (
          <div className="space-y-5">
            <p className="text-[15.5px] text-navy-900/70">You’re booking for {person?.first}. Payment is arranged by the team.</p>
            <Chips options={[30, 60, 90, 120].map((m) => ({ value: String(m), label: minutesLabel(m) }))} value={[String(minutes)]} onChange={(v) => setMinutes(Number(v[0]))} />
          </div>
        ) : null}

        {step === "what" && !office ? (
          <div className="space-y-4">
            {plans.map((p) => (
              <button key={p.token} type="button" onClick={() => { setToken(p.token); setOfferId(""); setDays([]); setStep("when"); }} className="mist-lime tap flex w-full items-center gap-4 rounded-[1.8rem] p-5 text-left text-navy-900">
                <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/75"><AppIcon name="heartCheck" size={24} /></span>
                <span className="flex-1"><span className="block font-display text-[18px] font-semibold">Use your {p.name} plan</span><span className="block text-[15px] text-navy-900/75">{p.left} of {p.total} visits left. Nothing to pay.</span></span>
                <AppIcon name="chevronRight" size={20} />
              </button>
            ))}
            <div role="tablist" className="grid grid-cols-2 rounded-full bg-white/60 p-1">
              {[["Just once", false], ["Regular visits", true]].map(([label, r]) => (
                <button key={String(label)} type="button" role="tab" aria-selected={regular === r} onClick={() => setRegular(r as boolean)} className={cx("min-h-12 rounded-full text-[15.5px] font-semibold transition-colors", regular === r ? "bg-navy-800 text-white" : "text-navy-900/75")}>{label}</button>
              ))}
            </div>
            {!regular ? (
              <div className="grid grid-cols-2 gap-3">
                {offers.filter((o) => o.kind === "one-off").map((o, i) => (
                  <button key={o.id} type="button" onClick={() => pickOffer(o)} className="melt tap flex min-h-[15.5rem] flex-col justify-end !rounded-[1.7rem] p-4 text-left" style={{ "--melt": "30%" } as React.CSSProperties}>
                    <Cover src={shots[i % shots.length]} sizes="240px" />
                    <span className="font-display text-[22px] font-semibold leading-tight">{minutesLabel(o.minutes)}</span>
                    <span className="mt-1 text-[14px] leading-snug text-white/85">{o.summary}</span>
                    <span className="mt-3 self-start rounded-full bg-white px-3.5 py-1.5 text-[15px] font-bold text-navy-900">{pounds(o.price)}</span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="space-y-3">
                {offers.filter((o) => o.kind !== "one-off").map((o) => (
                  <button key={o.id} type="button" onClick={() => pickOffer(o)} className={cx("tap block w-full rounded-[1.8rem] p-5 text-left", o.best && o.kind === "subscription" ? "mist-navy" : "glass text-navy-900")}>
                    <span className="flex items-start justify-between gap-3">
                      <span className="font-display text-[20px] font-semibold leading-tight">{o.name}</span>
                      <span className="shrink-0 text-right"><span className="font-display text-[21px] font-semibold">{pounds(o.price)}</span><span className="block text-[13px] opacity-75">every 4 weeks</span></span>
                    </span>
                    <span className="mt-1.5 block text-[15.5px] opacity-85">{o.days} {o.days === 1 ? "visit" : "visits"} {o.everyWeeks === 1 ? "a week" : `every ${o.everyWeeks} weeks`}, {minutesLabel(o.minutes)} each</span>
                    {o.after ? <span className="mt-2 block text-[13.5px] opacity-75">For your first {o.after.months} months, then {pounds(o.after.price)}</span> : null}
                    {o.kind === "international" ? <span className="mt-2 inline-flex items-center gap-1.5 text-[13.5px] font-medium"><AppIcon name="globe" size={16} /> For families living abroad</span> : null}
                  </button>
                ))}
              </div>
            )}
            <div className="rounded-[1.6rem] bg-white/50 p-4 text-[14.5px] leading-snug text-navy-900/75">
              <strong className="font-semibold text-navy-900">Worried about someone right now?</strong> In an emergency call <a href="tel:999" className="font-semibold underline">999</a>. For a check on their welfare, <Outside href="/welfare-checks#request" className="font-semibold underline">ask on our website</Outside>.
            </div>
          </div>
        ) : null}

        {step === "when" ? (
          <div className="space-y-6">
            {isPlan ? (
              <div>
                <p className="mb-3 text-[15.5px] text-navy-900/70">{offer.days === 5 ? "We’ll visit every weekday." : `Pick ${offer.days} ${offer.days === 1 ? "day" : "days"}. We’ll come ${offer.everyWeeks === 1 ? "every week" : `every ${offer.everyWeeks} weeks`}.`}</p>
                <Chips many options={dayNames.slice(0, offer.weekdays ? 5 : 7).map((d, i) => ({ value: String(i + 1), label: d }))} value={days.map(String)} onChange={(v) => { if (offer.days < 5) toggleDay(Number(v.find((x) => !days.includes(Number(x))) ?? days.find((x) => !v.includes(String(x))))); }} />
              </div>
            ) : null}
            <div>
              {isPlan ? <p className="mb-2 px-1 text-[15px] font-semibold text-navy-900">Starting from</p> : null}
              <DayPicker value={date} onChange={setDate} min={office ? dayKey() : tomorrow} />
            </div>
            <TimePicker value={time} onChange={setTime} />
            <p className="px-1 text-[13.5px] text-navy-900/60">All times are UK time.</p>
          </div>
        ) : null}

        {step === "extras" ? (
          <div className="space-y-7">
            <Chips many options={taskIdeas.map((t) => ({ value: t, label: t }))} value={tasks} onChange={setTasks} />
            {visitors.length ? (
              <div>
                <p className="mb-3 px-1 text-[15.5px] font-semibold text-navy-900">Ask for someone you know?</p>
                <div className="no-scrollbar -mx-[1.15rem] flex gap-3 overflow-x-auto px-[1.15rem]">
                  {visitors.map((v) => (
                    <button key={v.id} type="button" aria-pressed={staff === v.id} onClick={() => setStaff(staff === v.id ? "" : v.id)} className={cx("tap flex w-28 shrink-0 flex-col items-center rounded-[1.6rem] p-3", staff === v.id ? "bg-navy-800 text-white" : "glass text-navy-900")}>
                      <Avatar who={v} size={58} /><span className="mt-2 w-full truncate text-center text-[15px] font-semibold">{v.first}</span>
                    </button>
                  ))}
                </div>
                <p className="mt-2 px-1 text-[13.5px] text-navy-900/60">We’ll do our best, and tell you if they’re not free.</p>
              </div>
            ) : null}
            <div>
              <label htmlFor="ask" className="mb-2 block px-1 text-[15.5px] font-semibold text-navy-900">Anything we should know?</label>
              <textarea id="ask" value={ask} onChange={(e) => setAsk(e.target.value)} maxLength={600} placeholder="For example: she’d love to talk about her garden" className="field" />
            </div>
          </div>
        ) : null}

        {step === "camera" && person ? <CameraChoice first={person.first} me={person.me} office={office} value={camera} onChange={setCamera} /> : null}

        {step === "check" && person ? (
          <div className="space-y-4">
            <div className="glass rounded-[2rem] p-5">
              <div className="flex items-center gap-4">
                <Avatar who={person} size={62} />
                <div><p className="font-display text-[20px] font-semibold text-navy-900">{person.name}</p><p className="text-[15px] text-navy-900/65">{isPlan ? `${offer.name} plan` : minutesLabel(length)}</p></div>
              </div>
              <dl className="mt-4 divide-y divide-navy-900/[0.08] text-[15.5px]">
                <Line k="Where" v={person.address} change={() => router.push(`/connect/family/${person.id}?edit=1&next=book`)} />
                <Line k={isPlan ? "First visit" : "When"} change={() => setStep("when")} v={`${longDay(`${firstDay}T12:00:00Z`)}, ${time}`} />
                {isPlan ? <Line k="Then" v={`${days.length === 5 ? "Every weekday" : days.map((d) => dayNames[d - 1]).join(" and ")}${offer.everyWeeks > 1 ? `, every ${offer.everyWeeks} weeks` : ""}`} /> : null}
                <Line k="Things to do" v={tasks.length ? tasks.join(", ") : "Nothing special"} change={() => setStep("extras")} />
                {ask ? <Line k="Your note" v={ask} change={() => setStep("extras")} /> : null}
                {filming && camera ? <Line k="Body camera" v={camera === "no" ? "No" : person.me ? "Yes, and we’ll ask you at the door" : `Yes, if ${person.first} is happy with it at the door`} change={() => setStep("camera")} /> : null}
                {chosen ? <Line k="You asked for" v={chosen.first} change={() => setStep("extras")} /> : null}
                {offer && !office ? <Line k="Price" v={isPlan ? `${pounds(offer.price)} every 4 weeks` : pounds(offer.price)} strong /> : null}
                {plan ? <Line k="Price" v="Part of your plan" strong /> : null}
              </dl>
              {offer?.after ? <p className="mt-2 text-[14px] leading-snug text-navy-900/70">{pounds(offer.after.price)} every 4 weeks after your first {offer.after.months} months.</p> : null}
            </div>
            {offer && !office ? (
              <label className="flex cursor-pointer items-start gap-3.5 rounded-[1.6rem] bg-white/60 p-4 text-[15px] leading-snug text-navy-900">
                <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 h-6 w-6 shrink-0 accent-[#0c1f5b]" />
                <span>{person.first} is happy with this, and I agree to the <Outside href="/legal/terms" className="font-semibold underline">terms</Outside>.{isPlan ? " I understand the plan renews every 4 weeks until I cancel it." : ""}</span>
              </label>
            ) : null}
            {offer && pay === "later" && !office ? <p className="px-2 text-[14.5px] leading-snug text-navy-900/70">Nothing to pay right now. Our team will be in touch about payment.</p> : null}
          </div>
        ) : null}
      </div>

      {step !== "who" && !(step === "what" && !office) ? (
        <>
          <div className="cx-nav-fade !h-32" />
          <div className="fixed inset-x-0 bottom-0 z-40 mx-auto w-full max-w-[480px] px-[1.15rem] pb-[calc(env(safe-area-inset-bottom)+1.1rem)]">
            {step === "check" ? (
              <MainButton busy={busy} disabled={!!offer && !office && !agreed} onClick={send}>{offer && !office && pay === "now" ? `Book and pay ${pounds(offer.price)}` : "Book it"}</MainButton>
            ) : (
              <Btn className="w-full" disabled={!ready} onClick={() => setStep(steps[steps.indexOf(step) + 1])}>
                {step === "when" && daysLeft > 0 ? `Pick ${daysLeft} more ${daysLeft === 1 ? "day" : "days"}` : step === "when" && !time ? "Pick a time" : step === "camera" && !camera ? "Pick one" : step === "extras" && !tasks.length && !ask && !staff ? "Skip this" : "Next"}
              </Btn>
            )}
          </div>
        </>
      ) : null}
    </main>
  );
}

function Line({ k, v, strong, change }: { k: string; v: string; strong?: boolean; change?: () => void }) {
  return (
    <div className="flex items-start justify-between gap-3 py-3">
      <div className="min-w-0"><dt className="text-[14px] text-navy-900/60">{k}</dt><dd className={cx("break-words text-navy-900", strong ? "font-display text-[19px] font-semibold" : "text-[16px] font-medium")}>{v}</dd></div>
      {change ? <button type="button" aria-label={`Change ${k.toLowerCase()}`} onClick={change} className="-mr-2 min-h-11 shrink-0 px-2 text-[15px] font-semibold text-navy-800">Change</button> : null}
    </div>
  );
}
