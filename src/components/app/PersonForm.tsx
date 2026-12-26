"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition, type ReactNode } from "react";
import { checkArea, checkPerson, savePerson, tellMeWhenYouVisit, type PersonSummary } from "@/app/connect/actions";
import type { Person } from "@/lib/app/store";
import type { Known } from "@/lib/app/visits";
import { relationships } from "@/lib/app/words";
import { readPhone } from "@/lib/validation";
import type { Values } from "../forms/draft";
import { firstWord, SavedValuesProvider, useTalk, type TalkStep } from "../forms/useTalk";
import { cx } from "../ui";
import { AppIcon } from "./AppIcon";
import { Btn, Chips, Field, MainButton, Sheet, useAct, useToast } from "./client";
import { GuidePart } from "./Guide";
import { PhoneBox } from "./PhoneBox";
import { PostcodeBox } from "./PostcodeBox";
import { useT } from "../Language";
import { say, type T } from "@/lib/i18n/translate";

const noSignal = say("We couldn’t check that. Please try again when you have signal.");

const phoneCheck = (v: Values, k: string, t: T): Values => (v[k] && !readPhone(v[k]) ? { [k]: t("That number doesn’t look right.") } : {});
const phoneSaid = (p?: string) => (p ? (readPhone(p) ?? p) : "");

type Ask = TalkStep & { ask: string; note?: string; said?: (v: Values) => string; optional?: boolean; body: ReactNode };

/** Adding someone, one small question at a time. Saved on the phone as they go. `known` is what we hold about the client, for when the visits are for them. */
export function NewPerson({ draft, owner, next: then, known }: { draft: string; owner?: string; next?: string; known: Known }) {
  const t = useT();
  const router = useRouter();
  const [rel, setRel] = useState<string[]>([]);
  const [postcode, setPostcode] = useState("");
  const [town, setTown] = useState("");
  const [read, setRead] = useState<PersonSummary | null>(null);
  const [outside, setOutside] = useState("");
  const [reading, start] = useTransition();
  const { busy, act } = useAct();
  const toast = useToast();
  const me = rel[0] === "Me";
  const need = (v: Values, k: string, text: string, min = 2): Values => ((v[k] ?? "").trim().length < min ? { [k]: text } : {});

  const steps = (v: Values): Ask[] => {
    const name = firstWord(v.name);
    return [
      { key: "who", names: ["relationship"], optional: true, ask: owner ? t("Who are they to the client?") : t("Who would you like us to visit?"), said: (x) => (x.relationship ? t(x.relationship) : ""), body: <Chips guide="answers" name="relationship" options={relationships.map((r) => ({ value: r, label: t(r) }))} value={rel} onChange={(x) => { pickWho(x[0]); setTimeout(() => form.current?.requestSubmit(), 250); }} /> },
      { key: "name", names: ["name"], ask: me ? t("What’s your full name?") : t("What’s their full name?"), note: me && known.answers.name && v.name === known.answers.name ? t("We’ve filled in what we already know. Change anything that isn’t right.") : undefined, said: (x) => x.name ?? "", check: (x) => need(x, "name", t("Please add their name.")), body: <Field name="name" label={t("Full name")} autoComplete="off" /> },
      {
        key: "postcode", names: ["postcode"], ask: me ? t("What’s your postcode?") : name ? t("What’s {name}’s postcode?", { name }) : t("What’s their postcode?"), note: t("So we can check we visit there."), said: (x) => x.postcode ?? "",
        check: (x) => need(x, "postcode", t("Please type the whole postcode, like DY1 4AB."), 5),
        verify: async (x) => {
          try {
            const r = await checkArea(x.postcode);
            if (r.ok) {
              setPostcode(r.postcode);
              return true;
            }
            if (r.outside && !owner) setOutside(r.outside);
            else toast(t(r.error, r.vars), true);
          } catch {
            toast(t(noSignal), true);
          }
          return false;
        },
        body: <PostcodeBox value={postcode} onChange={setPostcode} onTown={setTown} />,
      },
      {
        key: "address", names: ["address_line", "town"], ask: t("And the rest of the address?"), said: (x) => [x.address_line, x.town].filter(Boolean).join(", "),
        check: (x) => ({ ...need(x, "address_line", t("Please add the address we should visit."), 3), ...need(x, "town", t("Please add the town.")) }),
        body: <><Field name="address_line" label={t("House number and street")} autoComplete="off" /><Field name="town" label={t("Town")} autoComplete="off" value={town} onChange={(e) => setTown(e.target.value)} /></>,
      },
      { key: "phone", names: ["phone"], optional: true, ask: me ? t("What’s your phone number?") : name ? t("Does {name} have a phone number?", { name }) : t("Do they have a phone number?"), said: (x) => phoneSaid(x.phone), check: (x) => phoneCheck(x, "phone", t), body: <PhoneBox label={t("Phone number")} autoComplete="off" /> },
      { key: "likes", names: ["likes"], optional: true, ask: me ? t("What do you enjoy?") : name ? t("What does {name} enjoy?", { name }) : t("What do they enjoy?"), note: t("It helps us choose the right visitor."), said: (x) => x.likes ?? "", body: <Field name="likes" label={t("Things to chat about or do")} area placeholder={t("Tea with two sugars, crosswords, the garden…")} /> },
      {
        key: "care", names: ["good_to_know", "entry_notes"], optional: true, ask: t("Anything our visitor should know?"), said: (x) => [x.good_to_know, x.entry_notes].filter(Boolean).join("\n"),
        body: <><Field name="good_to_know" label={t("Good to know")} area placeholder={t("A little hard of hearing. Has a friendly dog.")} hint={t("Only your visitor and our team will see this.")} /><Field name="entry_notes" label={t("Getting in")} area placeholder={t("Ring twice and give her a minute.")} hint={t("Your visitor sees this only on the day of a visit.")} /></>,
      },
      { key: "emergency", names: ["emergency_name", "emergency_phone"], optional: true, ask: t("Who should we call in an emergency?"), said: (x) => [x.emergency_name, phoneSaid(x.emergency_phone)].filter(Boolean).join(", "), check: (x) => phoneCheck(x, "emergency_phone", t), body: <><Field name="emergency_name" label={t("Their name")} autoComplete="off" /><PhoneBox name="emergency_phone" label={t("Their number")} autoComplete="off" /></> },
      {
        key: "agreed", names: ["agreed"], ask: me ? t("One last thing") : name ? t("Is {name} happy with this?", { name }) : t("Are they happy with this?"),
        body: (
          <label className="flex cursor-pointer items-start gap-3.5 rounded-[1.6rem] bg-card/70 p-4 text-[16px] leading-snug text-fg">
            <input type="checkbox" name="agreed" className="mt-0.5 h-6 w-6 shrink-0 accent-accent" />
            <span>{me ? t("I’m 18 or over and I’d like these visits.") : t("They’re 18 or over, and they know about the visits and are happy to have them.")}</span>
          </label>
        ),
      },
    ];
  };

  // The end of the questions: check everything and read it back. Nothing is sent to be kept until they say it's right.
  const check = () =>
    start(async () => {
      try {
        const r = await checkPerson(new FormData(form.current!));
        if (r.ok) {
          setRead(r.summary);
          window.scrollTo({ top: 0 });
        } else if (r.outside && !owner) setOutside(r.outside);
        else toast(t(r.error, r.vars), true);
      } catch {
        toast(t(noSignal), true);
      }
    });

  const { form, events, at, last, steps: list, values: v, errors, saved, resumed, round, checking, next, back, change, fill, finish, restart } = useTalk({
    id: draft,
    steps,
    onRestore: (x) => {
      setRel(x.relationship ? [x.relationship] : []);
      setPostcode(x.postcode ?? "");
      setTown(x.town ?? "");
    },
    onReviewed: check,
  });
  const pickWho = (who: string) => {
    const was = rel[0];
    if (who === was) return;
    if (who === "Me" && !known.id) fill({ ...known.answers, relationship: who });
    // Their own details must not be left behind as someone else's.
    else if (was === "Me") fill({ ...Object.fromEntries(Object.entries(known.answers).filter(([k, x]) => (k.endsWith("phone") ? phoneSaid(v[k]) : v[k]) === x).map(([k]) => [k, ""])), relationship: who });
    else setRel([who]);
  };
  const leaveWho = () => {
    if (me && known.id) {
      // They're already on their own list, so there's nothing to ask and no second copy to make.
      finish();
      toast(t("We already have your details."));
      return router.replace(then === "book" ? `/connect/book?who=${known.id}` : `/connect/family/${known.id}`);
    }
    if (me && !v.name) fill(known.answers); // "Me" was chosen on an earlier visit
    void next();
  };
  const edit = (field = "name") => {
    setRead(null);
    requestAnimationFrame(() => change(field));
  };
  const now = list[at];
  const said = list.slice(0, at).filter((s) => s.said?.(v)).slice(-2);
  const empty = now.optional && now.names.every((n) => !v[n]);
  const waiting = checking || reading;
  const problems = Object.entries(errors).filter(([k]) => !k.endsWith("phone")).map(([, text]) => text); // the phone box says what's wrong itself

  return (
    <form
      ref={form}
      noValidate
      className="cx-in scroll-mt-24"
      {...events}
      onSubmit={(e) => {
        e.preventDefault();
        if (waiting || busy) return;
        if (read) act(() => savePerson(new FormData(form.current!)), finish);
        else if (at === last) check();
        else if (now.key === "who") leaveWho();
        else void next();
      }}
    >
      {owner ? <input type="hidden" name="owner" value={owner} /> : null}
      <input type="hidden" name="next" value={then ?? ""} />
      <GuidePart name={read ? "add-check" : at === 0 ? "add-person" : "add-later"} />
      {read ? <Summary p={read} me={me} change={edit} /> : null}
      {/* Kept on the page while the summary shows, so nothing they typed is lost. */}
      <div hidden={!!read}>
        <div role="img" aria-label={t("Question {n} of {total}", { n: at + 1, total: list.length })} className="mb-5 flex gap-1.5">
          {list.map((s, i) => <span key={s.key} className={cx("h-1.5 flex-1 rounded-full transition-colors duration-500", i <= at ? "bg-accent" : "bg-fg/12 dark:bg-fg/25")} />)}
        </div>
        {resumed ? (
          <div role="status" className="mist-lime mb-5 flex items-center gap-3 rounded-[1.5rem] py-1.5 ps-4 pe-2 text-[15px] leading-snug text-fg">
            <span className="flex-1 py-2">{t("Welcome back. We kept your answers.")}</span>
            <button type="button" onClick={restart} className="min-h-11 shrink-0 px-2 font-semibold underline">{t("Start again")}</button>
          </div>
        ) : null}
        {said.length ? (
          <ul className="mb-5 space-y-2">
            {said.map((s) => (
              <li key={s.key} className="flex flex-col items-end">
                <span className="px-2 text-[13px] text-fg/60">{s.ask}</span>
                <button type="button" aria-label={`${t("Change")}: ${s.ask}`} onClick={() => change(s.key)} className="tap mt-1 min-h-11 max-w-[85%] rounded-[1.4rem] rounded-ee-md bg-pick px-4 py-2.5 text-start text-[16px] text-white"><span className="line-clamp-3 whitespace-pre-line break-words">{s.said!(v)}</span></button>
              </li>
            ))}
          </ul>
        ) : null}
        <SavedValuesProvider value={saved}>
          <div key={round}>
            {list.map((s, i) => (
              <div key={s.key} data-step={s.key} hidden={i !== at} role="group" aria-labelledby={`q-${s.key}`} className="talk-in glass rounded-[2rem] p-5">
                <h2 id={`q-${s.key}`} data-ask tabIndex={-1} className="text-[25px] font-semibold leading-[1.18] text-fg outline-none">{s.ask}</h2>
                {s.note ? <p className="mt-1.5 text-[15px] leading-snug text-fg/70">{s.note}</p> : null}
                <div className="mt-5 space-y-4">{s.body}</div>
                {i === at && problems.length ? <p role="alert" className="mt-3 px-1 text-[14.5px] font-medium text-bad">{problems.join(" ")}</p> : null}
              </div>
            ))}
          </div>
        </SavedValuesProvider>
      </div>
      <div className="mt-6 space-y-2.5">
        {read ? (
          <>
            <MainButton key="save" data-guide="save" type="submit" icon="tick" busy={busy}>{then === "book" ? t("Yes, continue") : t("Yes, save it")}</MainButton>
            <Btn tone="line" className="w-full" disabled={busy} onClick={() => edit("name")}>{t("Change something")}</Btn>
          </>
        ) : (
          <>
            {at === last ? <MainButton key="check" type="submit" busy={waiting}>{t("Check my answers")}</MainButton> : <Btn key="next" data-guide="next" type="submit" tone={empty ? "white" : "navy"} className="w-full" busy={waiting}>{empty ? t("Skip this") : t("Next")}</Btn>}
            {at > 0 ? <Btn tone="line" className="w-full" disabled={waiting} onClick={back}>{t("Back")}</Btn> : null}
            <p className="flex items-center justify-center gap-1.5 pt-1 text-[14px] text-fg/60"><AppIcon name="tick" size={15} /> {t("Saved on this phone as you go")}</p>
          </>
        )}
      </div>
      <Outside district={outside} postcode={postcode} close={() => setOutside("")} again={() => { setOutside(""); edit("postcode"); }} />
    </form>
  );
}

/** Changing someone already saved: all their details on one page, as people come here to fix one thing. */
export function PersonForm({ person, next, onDone }: { person: Person; next?: string; onDone?: () => void }) {
  const t = useT();
  const [rel, setRel] = useState<string[]>(person.relationship ? [person.relationship] : []);
  const [postcode, setPostcode] = useState(person.postcode ?? "");
  const [town, setTown] = useState(person.town ?? "");
  const me = rel[0] === "Me";
  const form = useRef<HTMLFormElement>(null);
  const [read, setRead] = useState<PersonSummary | null>(null);
  const [outside, setOutside] = useState("");
  const [checking, start] = useTransition();
  const { busy, act } = useAct();
  const toast = useToast();

  // First tap checks the form and shows it back. Nothing is saved until they say it's right.
  const check = () =>
    start(async () => {
      try {
        const r = await checkPerson(new FormData(form.current!));
        if (r.ok) {
          setRead(r.summary);
          setPostcode(r.summary.postcode);
          form.current?.scrollIntoView({ block: "start" });
        } else if (r.outside) setOutside(r.outside);
        else toast(t(r.error, r.vars), true);
      } catch {
        toast(t(noSignal), true);
      }
    });
  const change = (field?: string) => {
    setRead(null);
    requestAnimationFrame(() => {
      const el = field ? form.current?.querySelector<HTMLElement>(`#f-${field}`) : null;
      if (el) el.focus();
      else form.current?.scrollIntoView({ block: "start" });
    });
  };

  return (
    <form
      ref={form}
      noValidate
      className="cx-in scroll-mt-24"
      onSubmit={(e) => {
        e.preventDefault();
        if (read) act(() => savePerson(new FormData(form.current!)), onDone);
        else check();
      }}
    >
      <input type="hidden" name="id" value={person.id} />
      <input type="hidden" name="next" value={next ?? ""} />
      {read ? <Summary p={read} me={me} change={change} /> : null}
      {/* Kept on the page while the summary shows, so nothing they typed is lost. */}
      <div hidden={!!read} className="space-y-5">
        <div>
          <p className="mb-2 px-1 text-[14.5px] font-semibold text-fg">{t("Who are they to you?")}</p>
          <Chips name="relationship" options={relationships.map((r) => ({ value: r, label: t(r) }))} value={rel} onChange={setRel} />
        </div>
        <Field name="name" label={me ? t("Your full name") : t("Their full name")} autoComplete="off" defaultValue={person.name} />
        <PostcodeBox value={postcode} onChange={setPostcode} onTown={(x) => setTown((was) => was || x)} />
        <Field name="address_line" label={t("House number and street")} autoComplete="off" defaultValue={person.address_line} />
        <Field name="town" label={t("Town")} autoComplete="off" value={town} onChange={(e) => setTown(e.target.value)} />
        <PhoneBox label={me ? t("Your phone number (optional)") : t("Their phone number (optional)")} autoComplete="off" value={person.phone ?? ""} />
        <Field name="likes" label={me ? t("What do you enjoy?") : t("What do they enjoy?")} area placeholder={t("Tea with two sugars, crosswords, the garden…")} defaultValue={person.likes} />
        <Field name="good_to_know" label={t("Good to know (optional)")} area placeholder={t("A little hard of hearing. Has a friendly dog.")} defaultValue={person.good_to_know} hint={t("Only your visitor and our team will see this.")} />
        <Field name="entry_notes" label={t("Getting in (optional)")} area placeholder={t("Ring twice and give her a minute.")} defaultValue={person.entry_notes} hint={t("Your visitor sees this only on the day of a visit.")} />
        <Field name="emergency_name" label={t("Emergency contact")} autoComplete="off" placeholder={t("Name")} defaultValue={person.emergency_name} />
        <PhoneBox name="emergency_phone" label={t("Emergency contact’s number")} autoComplete="off" value={person.emergency_phone} />
      </div>
      <div className="mt-6 space-y-2.5">
        {read ? (
          <>
            <MainButton key="save" data-guide="save" type="submit" icon="tick" busy={busy}>{next === "book" ? t("Yes, continue") : t("Yes, save it")}</MainButton>
            <Btn tone="line" className="w-full" disabled={busy} onClick={() => change()}>{t("Change something")}</Btn>
          </>
        ) : (
          <MainButton key="check" type="submit" busy={checking}>{t("Check my answers")}</MainButton>
        )}
      </div>
      <Outside district={outside} postcode={postcode} close={() => setOutside("")} again={() => { setOutside(""); change("postcode"); }} />
    </form>
  );
}

function Outside({ district, postcode, close, again }: { district: string; postcode: string; close: () => void; again: () => void }) {
  const t = useT();
  const { busy, act } = useAct();
  return (
    <Sheet open={!!district} close={close} title={t("We don’t visit {area} yet", { area: district })}>
      <p className="text-[16px] leading-relaxed text-fg/80">{t("We’re starting in the West Midlands and growing. Shall we tell you when we reach you?")}</p>
      <div className="mt-5"><MainButton variant="navy" busy={busy} onClick={() => act(() => tellMeWhenYouVisit(postcode), close)}>{t("Yes, tell me")}</MainButton></div>
      <Btn tone="line" className="mt-2.5 w-full" onClick={again}>{t("Check the postcode")}</Btn>
    </Sheet>
  );
}

/** Everything they typed, read back in plain words. Each line can be changed. */
function Summary({ p, me, change }: { p: PersonSummary; me: boolean; change: (field?: string) => void }) {
  const t = useT();
  const lines: [string, string, string][] = [
    [t("Phone"), p.phone ?? "", "phone"],
    [me ? t("You enjoy") : t("Enjoys"), p.likes, "likes"],
    [t("Good to know"), p.good_to_know, "good_to_know"],
    [t("Getting in"), p.entry_notes, "entry_notes"],
    [t("Emergency contact"), [p.emergency_name, p.emergency_phone].filter(Boolean).join(", "), p.emergency_name ? "emergency_phone" : "emergency_name"],
  ];
  // Only a number saved before we checked them can get this far.
  const wrong = [p.phone && !readPhone(p.phone) ? "phone" : "", p.emergency_phone && !readPhone(p.emergency_phone) ? "emergency_phone" : ""].filter(Boolean);
  return (
    <div className="cx-in space-y-3.5">
      <div className="px-1"><h2 className="text-[27px] font-semibold leading-tight text-fg">{t("Is this right?")}</h2><p className="mt-1 text-[15.5px] leading-snug text-fg/70">{t("Please look closely at the address. It’s the door we’ll knock on.")}</p></div>
      <section className="mist-navy rounded-[2rem] p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0"><p className="font-display text-[21px] font-semibold leading-tight">{p.name}</p>{p.relationship && !me ? <p className="text-[15px] text-white/75">{t(p.relationship)}</p> : null}</div>
          <Change dark what={t("Name")} onClick={() => change("name")} />
        </div>
        <div className="mt-4 flex items-start justify-between gap-3 border-t border-white/15 pt-4">
          <address dir="ltr" className="min-w-0 rtl:text-end text-[17px] not-italic leading-relaxed">{p.address_line}<br />{p.town}<br /><strong className="font-semibold tracking-wide">{p.postcode}</strong></address>
          <Change dark what={t("Address")} onClick={() => change("address_line")} />
        </div>
        {p.area && !p.unknown ? <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-lime-500 px-3 py-1.5 text-[14px] font-semibold text-navy-900"><AppIcon name="pinCheck" size={16} /> {t("We visit here")}</p> : null}
      </section>
      {p.unknown ? (
        <div role="alert" className="flex items-start gap-3 rounded-[1.5rem] bg-warn p-4 text-[15px] leading-snug text-warn-fg"><AppIcon name="alert" size={22} className="mt-0.5 shrink-0" /><p><strong className="font-semibold">{t("We can’t find {postcode}.", { postcode: p.postcode })}</strong> {t("Please check it. If it’s a new home and the postcode is right, carry on.")} <button type="button" className="font-semibold underline" onClick={() => change("postcode")}>{t("Change postcode")}</button></p></div>
      ) : null}
      {wrong.map((field) => (
        <div key={field} role="alert" className="flex items-start gap-3 rounded-[1.5rem] bg-warn p-4 text-[15px] leading-snug text-warn-fg"><AppIcon name="alert" size={22} className="mt-0.5 shrink-0" /><p><strong className="font-semibold">{field === "phone" ? t("The phone number doesn’t look right.") : t("The emergency contact’s number doesn’t look right.")}</strong> {t("We may not be able to call it.")} <button type="button" className="font-semibold underline" onClick={() => change(field)}>{t("Change it")}</button></p></div>
      ))}
      <dl className="glass divide-y divide-fg/[0.08] rounded-[1.9rem] px-5 py-1.5">
        {lines.map(([k, v, field]) => (
          <div key={k} className="flex items-start justify-between gap-3 py-3">
            <div className="min-w-0"><dt className="text-[14px] text-fg/60">{k}</dt><dd className={v ? "whitespace-pre-line break-words text-[16px] text-fg" : "text-[16px] text-fg/50"}>{v || t("Not added")}</dd></div>
            <Change what={k} add={!v} onClick={() => change(field)} />
          </div>
        ))}
      </dl>
    </div>
  );
}

function Change({ what, add, dark, onClick }: { what: string; add?: boolean; dark?: boolean; onClick: () => void }) {
  const t = useT();
  return <button type="button" aria-label={`${add ? t("Add") : t("Change")}: ${what}`} onClick={onClick} className={`-me-2 min-h-11 shrink-0 px-2 text-[15px] font-semibold ${dark ? "text-lime-400" : "text-accent"}`}>{add ? t("Add") : t("Change")}</button>;
}
