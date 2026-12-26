"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { changeSharing, stopLooking, stopReferral } from "@/app/connect/org-actions";
import { rangeChoices, type Range } from "@/lib/app/org-report";
import { cx } from "../../ui";
import { AppIcon } from "../AppIcon";
import { Btn, Sheet, Switch, useAct } from "../client";

/** Shown to the office above an organisation's screens. */
export function LookingBar({ demo, name }: { demo: boolean; name: string }) {
  const [busy, start] = useTransition();
  return (
    <div className="no-print sticky top-0 z-40 flex items-center justify-center gap-3 bg-warn px-4 py-2 pt-[calc(env(safe-area-inset-top)+0.5rem)] text-[14.5px] font-medium text-warn-fg">
      <span>{demo ? "Demo with made-up people. Nothing is saved." : `You’re seeing what ${name} sees.`}</span>
      <Btn sm tone="line" busy={busy} onClick={() => start(() => stopLooking())}>Leave</Btn>
    </div>
  );
}

/** One row above everything it changes: how far back to look, then ways to keep a copy. */
export function RangePicker({ range }: { range: Range }) {
  const router = useRouter();
  const path = usePathname();
  const [busy, start] = useTransition();
  const [own, setOwn] = useState(range.key === "own");
  const go = (q: string) => start(() => router.push(`${path}?${q}`, { scroll: false }));
  const send = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (f.get("from") && f.get("to")) go(new URLSearchParams({ from: String(f.get("from")), to: String(f.get("to")) }).toString());
  };
  const pill = (on: boolean) => cx("tap inline-flex min-h-11 items-center rounded-full px-4 text-[15px] font-medium", on ? "bg-pick text-white" : "bg-card text-fg ring-1 ring-fg/10 dark:ring-fg/20");
  return (
    <div data-guide="range" className={cx("no-print transition-opacity", busy && "opacity-60")}>
      <div className="flex flex-wrap gap-2">
        {rangeChoices.map((r) => <button key={r.key} type="button" aria-pressed={!own && range.key === r.key} onClick={() => { setOwn(false); go(`p=${r.key}`); }} className={pill(!own && range.key === r.key)}>{r.label}</button>)}
        <button type="button" aria-pressed={own} onClick={() => setOwn(true)} className={pill(own)}>Choose dates</button>
      </div>
      {own ? (
        <form onSubmit={send} className="mt-3 flex flex-wrap items-end gap-2.5">
          {(["from", "to"] as const).map((k) => <label key={k} className="text-[14px] font-semibold text-fg"><span className="mb-1 block px-1">{k === "from" ? "From" : "To"}</span><input type="date" name={k} required defaultValue={range[k]} className="field !w-auto" /></label>)}
          <Btn type="submit" busy={busy}>Show</Btn>
        </form>
      ) : null}
    </div>
  );
}

/** PDF, spreadsheet and print. The links go to a file, so they are ordinary links and not page changes. */
export function Copies({ kind, query }: { kind: "report" | "bill"; query: string }) {
  const file = (type: string) => `/connect/org/download?kind=${kind}&type=${type}&${query}`;
  return (
    <div data-guide="copies" className="no-print flex flex-wrap gap-2">
      <a href={file("pdf")} download className="btn btn-sm btn-navy"><AppIcon name="download" size={17} /> PDF</a>
      <a href={file("csv")} download className="btn btn-sm btn-line"><AppIcon name="download" size={17} /> Spreadsheet</a>
      <Btn sm tone="line" onClick={() => window.print()}>Print</Btn>
    </div>
  );
}

/** What this person agreed to share, and changing it when they change their mind. */
export function SharingCard({ id, first, share, wellbeing, mayWellbeing, locked }: { id: string; first: string; share: boolean; wellbeing: boolean; mayWellbeing: boolean; locked: boolean }) {
  const { busy, act } = useAct();
  const [open, setOpen] = useState(false);
  const [a, setA] = useState(share);
  const [b, setB] = useState(wellbeing);
  const row = (label: string, text: string, on: boolean, change: (x: boolean) => void) => (
    <div className="flex items-center gap-4 rounded-[1.5rem] bg-card p-4"><span className="flex-1"><span className="block text-[16px] font-semibold text-fg">{label}</span><span className="block text-[14.5px] leading-snug text-fg/70">{text}</span></span><Switch on={on} label={label} onChange={change} /></div>
  );
  return (
    <section className="glass rounded-[1.9rem] p-5">
      <h2 className="flex items-center gap-2.5 text-[18.5px] font-semibold text-fg"><AppIcon name="lockHeart" size={22} /> What {first} agreed to share</h2>
      <p className="mt-2 text-[16px] leading-relaxed text-fg/80">{share ? (wellbeing && mayWellbeing ? "Their visits, and how they felt each time." : "Their visits, but not how they felt.") : "Nothing. Their visits only count in totals and on the bill, without their name."}</p>
      {!locked ? <Btn sm tone="line" className="mt-4" onClick={() => { setA(share); setB(wellbeing); setOpen(true); }}>{first} has changed their mind</Btn> : null}
      <Sheet open={open} close={() => setOpen(false)} title={`What is ${first} happy to share?`}>
        <p className="mb-4 text-[15.5px] leading-relaxed text-fg/75">Please ask {first} first. This changes straight away, and covers past visits too.</p>
        <div className="space-y-2.5">
          {row("Their visits", "When each visit was, and whether it happened", a, (x) => { setA(x); if (!x) setB(false); })}
          {mayWellbeing && a ? row("How they felt", "The visitor’s simple note, such as “Happy and well”", b, setB) : null}
        </div>
        <Btn className="mt-5 w-full" busy={busy} onClick={() => act(() => changeSharing(id, a, b), () => setOpen(false))}>Save</Btn>
      </Sheet>
    </section>
  );
}

/** One box and one button, for anything that needs a reason. */
export function WhyButton({ label, title, text, yes, tone = "line", danger, run, sm = true }: { label: string; title: string; text: string; yes: string; tone?: "line" | "navy" | "red"; danger?: boolean; sm?: boolean; run: (why: string) => ReturnType<typeof stopReferral> }) {
  const { busy, act } = useAct();
  const [open, setOpen] = useState(false);
  const [why, setWhy] = useState("");
  return (
    <>
      <Btn sm={sm} tone={tone} className={cx(danger && "!text-danger")} onClick={() => setOpen(true)}>{label}</Btn>
      <Sheet open={open} close={() => setOpen(false)} title={title}>
        <p className="mb-4 text-[15.5px] leading-relaxed text-fg/75">{text}</p>
        <textarea aria-label="Why?" placeholder="Why?" value={why} onChange={(e) => setWhy(e.target.value)} maxLength={300} className="field" />
        <Btn className="mt-4 w-full" busy={busy} onClick={() => act(() => run(why), () => setOpen(false))}>{yes}</Btn>
      </Sheet>
    </>
  );
}
export const StopReferral = ({ id, first, fresh }: { id: string; first: string; fresh: boolean }) => (
  <WhyButton label={fresh ? "Take this referral back" : `Ask us to stop ${first}’s visits`} title={fresh ? "Take it back?" : `Stop ${first}’s visits?`} text={fresh ? "We’ll stop looking at it. You can refer them again later." : "Our team will call you before anything changes, so nobody is left waiting for a visitor."} yes={fresh ? "Take it back" : "Ask to stop"} run={(why) => stopReferral(id, why)} />
);

export const Back = ({ href, children }: { href: string; children: string }) => <Link href={href} className="no-print tap inline-flex min-h-11 items-center gap-1 text-[15px] font-semibold text-link"><AppIcon name="chevronLeft" size={18} /> {children}</Link>;
