"use client";

import { useRef, useState, useTransition } from "react";
import { checkPerson, savePerson, tellMeWhenYouVisit, type PersonSummary } from "@/app/connect/actions";
import type { Person } from "@/lib/app/store";
import { relationships } from "@/lib/app/words";
import { AppIcon } from "./AppIcon";
import { Btn, Chips, Field, MainButton, Sheet, useAct, useToast } from "./client";

export function PersonForm({ person, owner, next, onDone }: { person?: Person; owner?: string; next?: string; onDone?: () => void }) {
  const [rel, setRel] = useState<string[]>(person?.relationship ? [person.relationship] : []);
  const [postcode, setPostcode] = useState(person?.postcode ?? "");
  const [town, setTown] = useState(person?.town ?? "");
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
        } else if (r.outside && !owner) setOutside(r.outside);
        else toast(r.error, true);
      } catch {
        toast("We couldn’t check that. Please try again when you have signal.", true);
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

  // Fills in the town once the postcode is complete (free lookup, the same one the website uses).
  const look = async (pc: string) => {
    if (!/^[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}$/i.test(pc.trim())) return;
    try {
      const r = (await (await fetch(`https://api.postcodes.io/postcodes/${encodeURIComponent(pc.trim())}`)).json()).result;
      if (!r) return;
      setPostcode(r.postcode);
      setTown((t) => t || r.post_town?.replace(/\w\S*/g, (w: string) => w[0] + w.slice(1).toLowerCase()) || r.admin_district || "");
    } catch {}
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
      {person ? <input type="hidden" name="id" value={person.id} /> : null}
      {owner ? <input type="hidden" name="owner" value={owner} /> : null}
      <input type="hidden" name="next" value={next ?? ""} />
      {read ? <Summary p={read} me={me} change={change} /> : null}
      {/* Kept on the page while the summary shows, so nothing they typed is lost. */}
      <div hidden={!!read} className="space-y-5">
        <div>
          <p className="mb-2 px-1 text-[14.5px] font-semibold text-navy-900">Who are they to {owner ? "the client" : "you"}?</p>
          <Chips name="relationship" options={relationships.map((r) => ({ value: r, label: r }))} value={rel} onChange={setRel} />
        </div>
        <Field name="name" label={me ? "Your full name" : "Their full name"} autoComplete="off" defaultValue={person?.name} />
        <Field name="postcode" label="Postcode" autoCapitalize="characters" autoComplete="off" value={postcode} onChange={(e) => { setPostcode(e.target.value.toUpperCase()); void look(e.target.value); }} />
        <Field name="address_line" label="House number and street" autoComplete="off" defaultValue={person?.address_line} />
        <Field name="town" label="Town" autoComplete="off" value={town} onChange={(e) => setTown(e.target.value)} />
        <Field name="phone" label={me ? "Your phone number (optional)" : "Their phone number (optional)"} type="tel" autoComplete="off" defaultValue={person?.phone ?? ""} />
        <Field name="likes" label={me ? "What do you enjoy?" : "What do they enjoy?"} area placeholder="Tea with two sugars, crosswords, the garden…" defaultValue={person?.likes} />
        <Field name="good_to_know" label="Good to know (optional)" area placeholder="A little hard of hearing. Has a friendly dog." defaultValue={person?.good_to_know} hint="Only your visitor and our team will see this." />
        <Field name="entry_notes" label="Getting in (optional)" area placeholder="Ring twice and give her a minute." defaultValue={person?.entry_notes} hint="Your visitor sees this only on the day of a visit." />
        <div className="grid grid-cols-2 gap-3">
          <Field name="emergency_name" label="Emergency contact" autoComplete="off" placeholder="Name" defaultValue={person?.emergency_name} />
          <Field name="emergency_phone" label="Their number" type="tel" autoComplete="off" defaultValue={person?.emergency_phone} />
        </div>
        {!person ? (
          <label className="flex cursor-pointer items-start gap-3.5 rounded-[1.6rem] bg-white/60 p-4 text-[15px] leading-snug text-navy-900">
            <input type="checkbox" name="agreed" className="mt-0.5 h-6 w-6 shrink-0 accent-[#0c1f5b]" />
            <span>{me ? "I’m 18 or over and I’d like these visits." : "They’re 18 or over, and they know about the visits and are happy to have them."}</span>
          </label>
        ) : null}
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
      <Sheet open={!!outside} close={() => setOutside("")} title={`We don’t visit ${outside} yet`}>
        <p className="text-[16px] leading-relaxed text-navy-900/80">We’re starting in the West Midlands and growing. Shall we tell you when we reach you?</p>
        <div className="mt-5"><MainButton variant="navy" busy={busy} onClick={() => act(() => tellMeWhenYouVisit(postcode), () => setOutside(""))}>Yes, tell me</MainButton></div>
        <Btn tone="line" className="mt-2.5 w-full" onClick={() => { setOutside(""); change("postcode"); }}>Check the postcode</Btn>
      </Sheet>
    </form>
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
  return (
    <div className="cx-in space-y-3.5">
      <div className="px-1"><h2 className="text-[27px] font-semibold leading-tight text-navy-900">Is this right?</h2><p className="mt-1 text-[15.5px] leading-snug text-navy-900/70">Please look closely at the address. It’s the door we’ll knock on.</p></div>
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
        <div role="alert" className="flex items-start gap-3 rounded-[1.5rem] bg-[#fff1cf] p-4 text-[15px] leading-snug text-[#5a3e00]"><AppIcon name="alert" size={22} className="mt-0.5 shrink-0" /><p><strong className="font-semibold">We can’t find {p.postcode}.</strong> Please check it. If it’s a new home and the postcode is right, carry on. <button type="button" className="font-semibold underline" onClick={() => change("postcode")}>Change postcode</button></p></div>
      ) : null}
      <dl className="glass divide-y divide-navy-900/[0.08] rounded-[1.9rem] px-5 py-1.5">
        {lines.map(([k, v, field]) => (
          <div key={k} className="flex items-start justify-between gap-3 py-3">
            <div className="min-w-0"><dt className="text-[14px] text-navy-900/60">{k}</dt><dd className={v ? "whitespace-pre-line break-words text-[16px] text-navy-900" : "text-[16px] text-navy-900/50"}>{v || "Not added"}</dd></div>
            <Change what={k.toLowerCase()} add={!v} onClick={() => change(field)} />
          </div>
        ))}
      </dl>
    </div>
  );
}

function Change({ what, add, dark, onClick }: { what: string; add?: boolean; dark?: boolean; onClick: () => void }) {
  return <button type="button" aria-label={`${add ? "Add" : "Change"} ${what}`} onClick={onClick} className={`-mr-2 min-h-11 shrink-0 px-2 text-[15px] font-semibold ${dark ? "text-lime-400" : "text-navy-800"}`}>{add ? "Add" : "Change"}</button>;
}
