"use client";

import { useState, type ReactNode } from "react";
import { approveUpdate, assign, closeVisit } from "@/app/connect/actions";
import type { Choice } from "@/lib/app/offers";
import { moodLabel, moods } from "@/lib/app/words";
import { cx } from "../ui";
import { AppIcon } from "./AppIcon";
import { Btn, Chips, MainButton, Sheet, useAct } from "./client";
import { Avatar } from "./kit";

/** Visitors who said they can go. One tap gives them the visit and tells everyone. */
export function Offers({ id, choices, title = "They can do this visit" }: { id: string; choices: Choice[]; title?: string }) {
  return (
    <section data-guide="offers" className="glass rounded-[2rem] p-4">
      <h2 className="px-1 text-[19px] font-semibold text-fg">{title}</h2>
      <p className="mb-3.5 mt-1 px-1 text-[15px] leading-snug text-fg/70">Approve one, and we’ll tell the family who’s coming.</p>
      <OfferRows id={id} choices={choices} />
    </section>
  );
}

export function OfferRows({ id, choices }: { id: string; choices: Choice[] }) {
  const { busy, act } = useAct();
  return (
    <ul className="space-y-2">
      {choices.map((c) => (
        <li key={c.id} className="flex items-center gap-3 rounded-[1.5rem] bg-card p-3">
          <Avatar who={c} size={46} />
          <span className="min-w-0 flex-1"><span className="block truncate font-display text-[16.5px] font-semibold text-fg">{c.name}</span><span className={cx("block text-[14px] leading-snug", c.ok ? "text-fg/65" : "font-medium text-bad")}>{c.note}{c.asked ? " · Asked for" : ""}</span></span>
          <Btn tone="lime" sm icon="tick" disabled={busy} aria-label={`Approve ${c.name}`} onClick={() => act(() => assign(id, c.id, true))}>Approve</Btn>
        </li>
      ))}
    </ul>
  );
}

export function AssignVisitor({ id, choices, current, asked }: { id: string; choices: Choice[]; current: string | null; asked: string | null }) {
  const [open, setOpen] = useState(false);
  const best = choices.find((c) => c.ok && (c.near || c.asked || c.offered)); // the list starts with who suits it best
  const [pick, setPick] = useState(current ?? best?.id ?? "");
  const { busy, act } = useAct();
  return (
    <>
      {current ? <Btn data-guide="assign" tone="navy" className="w-full" icon="people" onClick={() => setOpen(true)}>Send someone else</Btn> : (
        <section className="mist-navy rounded-[2rem] p-5">
          <h2 className="text-[19px] font-semibold">Who should go?</h2>
          <p className="mb-4 mt-1 text-[15px] text-white/80">{asked ? `The family asked for ${asked}. ` : ""}{best ? `${best.asked ? "They look" : `${best.first} looks`} like the best person to go. ${best.note}.` : "Nobody nearby looks free, so please check with your visitors."}</p>
          <MainButton data-guide="assign" onClick={() => setOpen(true)}>Choose a visitor</MainButton>
        </section>
      )}
      <Sheet open={open} close={() => setOpen(false)} title="Choose a visitor">
        <div className="space-y-2">
          {choices.map((c) => (
            <button key={c.id} type="button" aria-pressed={pick === c.id} onClick={() => setPick(c.id)} className={cx("tap flex w-full items-center gap-3.5 rounded-[1.5rem] p-3 text-left", pick === c.id ? "bg-pick text-white" : "bg-card text-fg")}>
              <Avatar who={c} size={52} />
              <span className="min-w-0 flex-1"><span className="block truncate font-display text-[17px] font-semibold">{c.name}{c.id === current ? " (going now)" : ""}</span><span className={cx("block text-[14.5px]", pick === c.id ? "text-white/80" : c.ok ? "text-fg/65" : "font-medium text-bad")}>{c.note}{c.asked ? " · Asked for" : ""}{c.offered ? " · Offered" : ""}</span></span>
              {pick === c.id ? <AppIcon name="tick" size={22} className="text-lime-400" /> : null}
            </button>
          ))}
          {!choices.length ? <p className="rounded-[1.5rem] bg-card p-4 text-[15.5px]">Add your visitors first, under People.</p> : null}
        </div>
        {choices.length ? <div className="mt-5"><MainButton variant="navy" icon="tick" busy={busy} disabled={!pick || pick === current} onClick={() => act(() => assign(id, pick), () => setOpen(false))}>Confirm and tell everyone</MainButton></div> : null}
      </Sheet>
    </>
  );
}

/** For a visit that should be over, but that the visitor never finished. */
export function CloseVisit({ id, arrived }: { id: string; arrived: boolean }) {
  const { busy, act } = useAct();
  const [open, setOpen] = useState(false);
  const [how, setHow] = useState<string[]>([]);
  const [text, setText] = useState("");
  const options = [{ value: "went", label: "It went ahead" }, { value: "no_answer", label: "Nobody answered the door" }, ...(arrived ? [] : [{ value: "nobody", label: "Nobody went" }])];
  const next = {
    went: "It will show as finished. The family won’t get an update, but the visitor can still add a note.",
    no_answer: "We’ll tell the family, and start a follow-up so someone checks they’re okay.",
    nobody: "It will show as cancelled, and we’ll tell the family.",
  }[how[0]];
  return (
    <section data-guide="close" className="rounded-[2rem] bg-warn p-5 text-warn-fg">
      <h2 className="text-[19px] font-semibold">This visit is still open</h2>
      <p className="mb-4 mt-1 text-[15px] leading-snug">It should be over by now, but the visitor hasn’t finished it. {arrived ? "They can still do that themselves, and tell the family how it went." : "Check what happened, then close it."}</p>
      <Btn className="w-full" onClick={() => setOpen(true)}>Close this visit</Btn>
      <Sheet open={open} close={() => setOpen(false)} title="What happened?">
        <Chips options={options} value={how} onChange={setHow} />
        {next ? <p className="mt-4 px-1 text-[15px] leading-snug text-fg/75">{next}</p> : null}
        <textarea aria-label="How do you know?" value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} placeholder="How do you know? For example: called the visitor, who forgot to tap Finish." className="field mt-4 !min-h-28" />
        <p className="mt-2 px-1 text-[14px] text-fg/65">Only the office sees this. It stays on record.</p>
        <div className="mt-5"><MainButton variant="navy" icon="tick" busy={busy} disabled={!how.length} onClick={() => act(() => closeVisit(id, how[0] as "went", text), () => setOpen(false))}>Close the visit</MainButton></div>
      </Sheet>
    </section>
  );
}

export function CheckUpdate({ id, mood, note, shared, family, original, edited, children }: { id: string; mood: string; note: string; shared: boolean; family: string; original?: { mood: string; note: string }; edited?: string; children?: ReactNode }) {
  const [m, setM] = useState([mood]);
  const [text, setText] = useState(note);
  const { busy, act } = useAct();
  if (shared)
    return (
      <section className="mist-lime rounded-[2rem] p-5 text-fg">
        <h2 className="flex items-center gap-2.5 text-[18.5px] font-semibold"><AppIcon name={mood} size={28} /> {moodLabel(mood)}</h2>
        <p className="mt-3 whitespace-pre-line text-[16px] leading-relaxed">{note}</p>
        {children}
        {original ? (
          <details className="mt-4 rounded-2xl bg-card/75 p-4">
            <summary className="cursor-pointer text-[15px] font-semibold">What the visitor first wrote</summary>
            <p className="mt-3 text-[15px] font-medium">{moodLabel(original.mood)}</p>
            <p className="mt-1 whitespace-pre-line text-[15.5px] leading-relaxed">{original.note}</p>
            {edited ? <p className="mt-3 text-[14px] text-fg/65">{edited} Only the office sees this.</p> : null}
          </details>
        ) : null}
      </section>
    );
  return (
    <section className="glass rounded-[2rem] p-5">
      <h2 className="text-[19px] font-semibold text-fg">Check this update</h2>
      <p className="mb-4 mt-1 text-[15px] leading-snug text-fg/70">{family} sees this once you share it. Change any words that need it. We keep the visitor’s own words too.</p>
      <Chips options={moods.map((x) => ({ value: x.id, label: x.label }))} value={m} onChange={setM} />
      <textarea aria-label="Update for the family" value={text} onChange={(e) => setText(e.target.value)} className="field mt-4 !min-h-40" />
      {children}
      <div className="mt-5"><MainButton data-guide="update" variant="navy" icon="tick" busy={busy} onClick={() => act(() => approveUpdate(id, m[0], text))}>Share with family</MainButton></div>
    </section>
  );
}
