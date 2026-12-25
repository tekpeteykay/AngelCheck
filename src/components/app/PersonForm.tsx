"use client";

import { useRef, useState, useTransition, type ReactNode } from "react";
import { checkArea, checkPerson, savePerson, tellMeWhenYouVisit, type PersonSummary } from "@/app/connect/actions";
import type { Person } from "@/lib/app/store";
import { relationships } from "@/lib/app/words";
import { readPhone } from "@/lib/validation";
import type { Values } from "../forms/draft";
import { firstWord, SavedValuesProvider, useTalk, type TalkStep } from "../forms/useTalk";
import { cx } from "../ui";
import { AppIcon } from "./AppIcon";
import { Btn, Chips, Field, MainButton, Sheet, useAct, useToast } from "./client";
import { PhoneBox } from "./PhoneBox";

const noSignal = "We couldn’t check that. Please try again when you have signal.";

const phoneCheck = (v: Values, k: string): Values => (v[k] && !readPhone(v[k]) ? { [k]: "That number doesn’t look right." } : {});
const phoneSaid = (p?: string) => (p ? (readPhone(p) ?? p) : "");

/** The town for a whole postcode (free lookup, the same one the website uses). */
async function findTown(pc: string): Promise<{ postcode: string; town: string } | null> {
  if (!/^[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}$/i.test(pc.trim())) return null;
  try {
    const r = (await (await fetch(`https://api.postcodes.io/postcodes/${encodeURIComponent(pc.trim())}`)).json()).result;
    return r ? { postcode: r.postcode, town: r.post_town?.replace(/\w\S*/g, (w: string) => w[0] + w.slice(1).toLowerCase()) || r.admin_district || "" } : null;
  } catch {
    return null;
  }
}

type Ask = TalkStep & { ask: string; note?: string; said?: (v: Values) => string; optional?: boolean; body: ReactNode };

/** Adding someone, one small question at a time. Saved on the phone as they go. */
export function NewPerson({ draft, owner, next: then }: { draft: string; owner?: string; next?: string }) {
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
    const first = firstWord(v.name) || "they";
    return [
      { key: "who", names: ["relationship"], optional: true, ask: owner ? "Who are they to the client?" : "Who would you like us to visit?", said: (x) => x.relationship ?? "", body: <Chips name="relationship" options={relationships.map((r) => ({ value: r, label: r }))} value={rel} onChange={(x) => { setRel(x); setTimeout(() => form.current?.requestSubmit(), 250); }} /> },
      { key: "name", names: ["name"], ask: me ? "What’s your full name?" : "What’s their full name?", said: (x) => x.name ?? "", check: (x) => need(x, "name", "Please add their name."), body: <Field name="name" label="Full name" autoComplete="off" /> },
      {
        key: "postcode", names: ["postcode"], ask: me ? "What’s your postcode?" : `What’s ${first === "they" ? "their" : `${first}’s`} postcode?`, note: "So we can check we visit there.", said: (x) => x.postcode ?? "",
        check: (x) => need(x, "postcode", "Please type the whole postcode, like DY1 4AB.", 5),
        verify: async (x) => {
          try {
            const r = await checkArea(x.postcode);
            if (r.ok) {
              setPostcode(r.postcode);
              return true;
            }
            if (r.outside && !owner) setOutside(r.outside);
            else toast(r.error, true);
          } catch {
            toast(noSignal, true);
          }
          return false;
        },
        body: <Field name="postcode" label="Postcode" autoCapitalize="characters" autoComplete="off" value={postcode} onChange={(e) => { const pc = e.target.value.toUpperCase(); setPostcode(pc); void findTown(pc).then((f) => { if (f) { setPostcode(f.postcode); setTown(f.town); } }); }} />,
      },
      {
        key: "address", names: ["address_line", "town"], ask: "And the rest of the address?", said: (x) => [x.address_line, x.town].filter(Boolean).join(", "),
        check: (x) => ({ ...need(x, "address_line", "Please add the address we should visit.", 3), ...need(x, "town", "Please add the town.") }),
        body: <><Field name="address_line" label="House number and street" autoComplete="off" /><Field name="town" label="Town" autoComplete="off" value={town} onChange={(e) => setTown(e.target.value)} /></>,
      },
      { key: "phone", names: ["phone"], optional: true, ask: me ? "What’s your phone number?" : `Does ${first === "they" ? "the person" : first} have a phone number?`, said: (x) => phoneSaid(x.phone), check: (x) => phoneCheck(x, "phone"), body: <PhoneBox label="Phone number" autoComplete="off" /> },
      { key: "likes", names: ["likes"], optional: true, ask: me ? "What do you enjoy?" : `What ${first === "they" ? "do they" : `does ${first}`} enjoy?`, note: "It helps us choose the right visitor.", said: (x) => x.likes ?? "", body: <Field name="likes" label="Things to chat about or do" area placeholder="Tea with two sugars, crosswords, the garden…" /> },
      {
        key: "care", names: ["good_to_know", "entry_notes"], optional: true, ask: "Anything our visitor should know?", said: (x) => [x.good_to_know, x.entry_notes].filter(Boolean).join("\n"),
        body: <><Field name="good_to_know" label="Good to know" area placeholder="A little hard of hearing. Has a friendly dog." hint="Only your visitor and our team will see this." /><Field name="entry_notes" label="Getting in" area placeholder="Ring twice and give her a minute." hint="Your visitor sees this only on the day of a visit." /></>,
      },
      { key: "emergency", names: ["emergency_name", "emergency_phone"], optional: true, ask: "Who should we call in an emergency?", said: (x) => [x.emergency_name, phoneSaid(x.emergency_phone)].filter(Boolean).join(", "), check: (x) => phoneCheck(x, "emergency_phone"), body: <><Field name="emergency_name" label="Their name" autoComplete="off" /><PhoneBox name="emergency_phone" label="Their number" autoComplete="off" /></> },
      {
        key: "agreed", names: ["agreed"], ask: me ? "One last thing" : `Is ${first === "they" ? "the person" : first} happy with this?`,
        body: (
          <label className="flex cursor-pointer items-start gap-3.5 rounded-[1.6rem] bg-card/70 p-4 text-[16px] leading-snug text-fg">
            <input type="checkbox" name="agreed" className="mt-0.5 h-6 w-6 shrink-0 accent-accent" />
            <span>{me ? "I’m 18 or over and I’d like these visits." : "They’re 18 or over, and they know about the visits and are happy to have them."}</span>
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
        else toast(r.error, true);
      } catch {
        toast(noSignal, true);
      }
    });

  const { form, events, at, last, steps: list, values: v, errors, saved, round, checking, next, back, change, finish, restart } = useTalk({
    id: draft,
    steps,
    onRestore: (x) => {
      setRel(x.relationship ? [x.relationship] : []);
      setPostcode(x.postcode ?? "");
      setTown(x.town ?? "");
    },
    onReviewed: check,
  });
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
        else void next();
      }}
    >
      {owner ? <input type="hidden" name="owner" value={owner} /> : null}
      <input type="hidden" name="next" value={then ?? ""} />
      {read ? <Summary p={read} me={me} change={edit} /> : null}
      {/* Kept on the page while the summary shows, so nothing they typed is lost. */}
      <div hidden={!!read}>
        <div role="img" aria-label={`Question ${at + 1} of ${list.length}`} className="mb-5 flex gap-1.5">
          {list.map((s, i) => <span key={s.key} className={cx("h-1.5 flex-1 rounded-full transition-colors duration-500", i <= at ? "bg-accent" : "bg-fg/12 dark:bg-fg/25")} />)}
        </div>
        {saved ? (
          <div role="status" className="mist-lime mb-5 flex items-center gap-3 rounded-[1.5rem] py-1.5 pl-4 pr-2 text-[15px] leading-snug text-fg">
            <span className="flex-1 py-2">Welcome back. We kept your answers.</span>
            <button type="button" onClick={restart} className="min-h-11 shrink-0 px-2 font-semibold underline">Start again</button>
          </div>
        ) : null}
        {said.length ? (
          <ul className="mb-5 space-y-2">
            {said.map((s) => (
              <li key={s.key} className="flex flex-col items-end">
                <span className="px-2 text-[13px] text-fg/60">{s.ask}</span>
                <button type="button" aria-label={`Change: ${s.ask}`} onClick={() => change(s.key)} className="tap mt-1 min-h-11 max-w-[85%] rounded-[1.4rem] rounded-br-md bg-pick px-4 py-2.5 text-left text-[16px] text-white"><span className="line-clamp-3 whitespace-pre-line break-words">{s.said!(v)}</span></button>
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
            <MainButton key="save" type="submit" icon="tick" busy={busy}>{then === "book" ? "Yes, pick a day" : "Yes, save it"}</MainButton>
            <Btn tone="line" className="w-full" disabled={busy} onClick={() => edit("name")}>Change something</Btn>
          </>
        ) : (
          <>
            {at === last ? <MainButton key="check" type="submit" busy={waiting}>Check my answers</MainButton> : <Btn key="next" type="submit" tone={empty ? "white" : "navy"} className="w-full" busy={waiting}>{empty ? "Skip this" : "Next"}</Btn>}
            {at > 0 ? <Btn tone="line" className="w-full" disabled={waiting} onClick={back}>Back</Btn> : null}
            <p className="flex items-center justify-center gap-1.5 pt-1 text-[14px] text-fg/60"><AppIcon name="tick" size={15} /> Saved on this phone as you go</p>
          </>
        )}
      </div>
      <Outside district={outside} postcode={postcode} close={() => setOutside("")} again={() => { setOutside(""); edit("postcode"); }} />
    </form>
  );
}

/** Changing someone already saved: all their details on one page, as people come here to fix one thing. */
export function PersonForm({ person, next, onDone }: { person: Person; next?: string; onDone?: () => void }) {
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
        else toast(r.error, true);
      } catch {
        toast(noSignal, true);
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

  const look = async (pc: string) => {
    const f = await findTown(pc);
    if (!f) return;
    setPostcode(f.postcode);
    setTown((t) => t || f.town);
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
          <p className="mb-2 px-1 text-[14.5px] font-semibold text-fg">Who are they to you?</p>
          <Chips name="relationship" options={relationships.map((r) => ({ value: r, label: r }))} value={rel} onChange={setRel} />
        </div>
        <Field name="name" label={me ? "Your full name" : "Their full name"} autoComplete="off" defaultValue={person.name} />
        <Field name="postcode" label="Postcode" autoCapitalize="characters" autoComplete="off" value={postcode} onChange={(e) => { setPostcode(e.target.value.toUpperCase()); void look(e.target.value); }} />
        <Field name="address_line" label="House number and street" autoComplete="off" defaultValue={person.address_line} />
        <Field name="town" label="Town" autoComplete="off" value={town} onChange={(e) => setTown(e.target.value)} />
        <PhoneBox label={me ? "Your phone number (optional)" : "Their phone number (optional)"} autoComplete="off" value={person.phone ?? ""} />
        <Field name="likes" label={me ? "What do you enjoy?" : "What do they enjoy?"} area placeholder="Tea with two sugars, crosswords, the garden…" defaultValue={person.likes} />
        <Field name="good_to_know" label="Good to know (optional)" area placeholder="A little hard of hearing. Has a friendly dog." defaultValue={person.good_to_know} hint="Only your visitor and our team will see this." />
        <Field name="entry_notes" label="Getting in (optional)" area placeholder="Ring twice and give her a minute." defaultValue={person.entry_notes} hint="Your visitor sees this only on the day of a visit." />
        <Field name="emergency_name" label="Emergency contact" autoComplete="off" placeholder="Name" defaultValue={person.emergency_name} />
        <PhoneBox name="emergency_phone" label="Emergency contact’s number" autoComplete="off" value={person.emergency_phone} />
      </div>
      <div className="mt-6 space-y-2.5">
        {read ? (
          <>
            <MainButton key="save" type="submit" icon="tick" busy={busy}>{next === "book" ? "Yes, pick a day" : "Yes, save it"}</MainButton>
            <Btn tone="line" className="w-full" disabled={busy} onClick={() => change()}>Change something</Btn>
          </>
        ) : (
          <MainButton key="check" type="submit" busy={checking}>Check my answers</MainButton>
        )}
      </div>
      <Outside district={outside} postcode={postcode} close={() => setOutside("")} again={() => { setOutside(""); change("postcode"); }} />
    </form>
  );
}

function Outside({ district, postcode, close, again }: { district: string; postcode: string; close: () => void; again: () => void }) {
  const { busy, act } = useAct();
  return (
    <Sheet open={!!district} close={close} title={`We don’t visit ${district} yet`}>
      <p className="text-[16px] leading-relaxed text-fg/80">We’re starting in the West Midlands and growing. Shall we tell you when we reach you?</p>
      <div className="mt-5"><MainButton variant="navy" busy={busy} onClick={() => act(() => tellMeWhenYouVisit(postcode), close)}>Yes, tell me</MainButton></div>
      <Btn tone="line" className="mt-2.5 w-full" onClick={again}>Check the postcode</Btn>
    </Sheet>
  );
}

/** Everything they typed, read back in plain words. Each line can be changed. */
function Summary({ p, me, change }: { p: PersonSummary; me: boolean; change: (field?: string) => void }) {
  const lines: [string, string, string][] = [
    ["Phone", p.phone ?? "", "phone"],
    [me ? "You enjoy" : "Enjoys", p.likes, "likes"],
    ["Good to know", p.good_to_know, "good_to_know"],
    ["Getting in", p.entry_notes, "entry_notes"],
    ["Emergency contact", [p.emergency_name, p.emergency_phone].filter(Boolean).join(", "), p.emergency_name ? "emergency_phone" : "emergency_name"],
  ];
  // Only a number saved before we checked them can get this far.
  const wrong = [p.phone && !readPhone(p.phone) ? "phone" : "", p.emergency_phone && !readPhone(p.emergency_phone) ? "emergency_phone" : ""].filter(Boolean);
  return (
    <div className="cx-in space-y-3.5">
      <div className="px-1"><h2 className="text-[27px] font-semibold leading-tight text-fg">Is this right?</h2><p className="mt-1 text-[15.5px] leading-snug text-fg/70">Please look closely at the address. It’s the door we’ll knock on.</p></div>
      <section className="mist-navy rounded-[2rem] p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0"><p className="font-display text-[21px] font-semibold leading-tight">{p.name}</p>{p.relationship && !me ? <p className="text-[15px] text-white/75">{p.relationship}</p> : null}</div>
          <Change dark what="name" onClick={() => change("name")} />
        </div>
        <div className="mt-4 flex items-start justify-between gap-3 border-t border-white/15 pt-4">
          <address className="min-w-0 text-[17px] not-italic leading-relaxed">{p.address_line}<br />{p.town}<br /><strong className="font-semibold tracking-wide">{p.postcode}</strong></address>
          <Change dark what="address" onClick={() => change("address_line")} />
        </div>
        {p.area && !p.unknown ? <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-lime-500 px-3 py-1.5 text-[14px] font-semibold text-navy-900"><AppIcon name="pinCheck" size={16} /> We visit here</p> : null}
      </section>
      {p.unknown ? (
        <div role="alert" className="flex items-start gap-3 rounded-[1.5rem] bg-warn p-4 text-[15px] leading-snug text-warn-fg"><AppIcon name="alert" size={22} className="mt-0.5 shrink-0" /><p><strong className="font-semibold">We can’t find {p.postcode}.</strong> Please check it. If it’s a new home and the postcode is right, carry on. <button type="button" className="font-semibold underline" onClick={() => change("postcode")}>Change postcode</button></p></div>
      ) : null}
      {wrong.map((field) => (
        <div key={field} role="alert" className="flex items-start gap-3 rounded-[1.5rem] bg-warn p-4 text-[15px] leading-snug text-warn-fg"><AppIcon name="alert" size={22} className="mt-0.5 shrink-0" /><p><strong className="font-semibold">{field === "phone" ? "The phone number" : "The emergency contact’s number"} doesn’t look right.</strong> We may not be able to call it. <button type="button" className="font-semibold underline" onClick={() => change(field)}>Change it</button></p></div>
      ))}
      <dl className="glass divide-y divide-fg/[0.08] rounded-[1.9rem] px-5 py-1.5">
        {lines.map(([k, v, field]) => (
          <div key={k} className="flex items-start justify-between gap-3 py-3">
            <div className="min-w-0"><dt className="text-[14px] text-fg/60">{k}</dt><dd className={v ? "whitespace-pre-line break-words text-[16px] text-fg" : "text-[16px] text-fg/50"}>{v || "Not added"}</dd></div>
            <Change what={k.toLowerCase()} add={!v} onClick={() => change(field)} />
          </div>
        ))}
      </dl>
    </div>
  );
}

function Change({ what, add, dark, onClick }: { what: string; add?: boolean; dark?: boolean; onClick: () => void }) {
  return <button type="button" aria-label={`${add ? "Add" : "Change"} ${what}`} onClick={onClick} className={`-mr-2 min-h-11 shrink-0 px-2 text-[15px] font-semibold ${dark ? "text-lime-400" : "text-accent"}`}>{add ? "Add" : "Change"}</button>;
}
