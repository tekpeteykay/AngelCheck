"use client";

import Link from "next/link";
import { useState } from "react";
import { closeFollowUp, noteFollowUp, reopenFollowUp, takeFollowUp } from "@/app/connect/followup-actions";
import { outcomes } from "@/lib/app/followup-words";
import type { FollowUpView } from "@/lib/app/followups";
import { friendlyTime } from "@/lib/app/time";
import { cx } from "../ui";
import { AppIcon } from "./AppIcon";
import { Btn, Chips, MainButton, Sheet, useAct } from "./client";

/** One thing for the office to follow up: who to call, who has it, and everything done so far. */
export function FollowUpCard({ f, link }: { f: FollowUpView; link?: boolean }) {
  const { busy, act } = useAct();
  const [sheet, setSheet] = useState<"" | "note" | "close">("");
  const [text, setText] = useState("");
  const [did, setDid] = useState<string[]>([]);
  const shut = () => { setSheet(""); setText(""); setDid([]); };
  const closed = f.status === "closed";
  const dark = !closed;
  const line = dark ? "light" : "line";
  return (
    <section className={cx("rounded-[1.9rem] p-5", f.status === "open" ? "bg-alarm text-white" : closed ? "glass text-fg" : "mist-navy")}>
      <h2 className="flex items-start gap-2.5 text-[18.5px] font-semibold leading-tight"><AppIcon name={closed ? "tick" : "alert"} size={22} className="mt-px shrink-0" /> {f.title}</h2>
      <p className={cx("mt-1 text-[14.5px]", dark ? "text-white/85" : "text-fg/65")}>{friendlyTime(f.created_at)}. {closed ? "Dealt with." : f.owner ? (f.mine ? "You’re dealing with this." : `${f.owner} is dealing with this.`) : "Nobody has this yet."}</p>
      {f.note ? <p className="mt-3 whitespace-pre-line text-[16px] leading-relaxed">“{f.note}”</p> : null}
      {!closed && f.calls.length ? (
        <div className="mt-4 flex flex-wrap gap-2">
          {f.calls.map((c) => <a key={c.phone} href={`tel:${c.phone}`} className="btn btn-sm btn-line-light"><AppIcon name="phone" size={16} /> Call {c.label}</a>)}
        </div>
      ) : null}
      <ol className={cx("mt-4 space-y-2.5 border-t pt-4", dark ? "border-white/25" : "border-fg/10")}>
        {f.log.map((l, i) => (
          <li key={i} className="text-[14.5px] leading-snug">
            <span className={dark ? "text-white/80" : "text-fg/65"}>{friendlyTime(l.at)}, {l.by}</span>
            <span className="block whitespace-pre-line break-words">{l.what}</span>
          </li>
        ))}
      </ol>
      <div className="mt-5 space-y-2.5">
        {f.status === "open" ? <Btn data-guide="take" tone="white" className="w-full" busy={busy} onClick={() => act(() => takeFollowUp(f.id))}>I’m dealing with this</Btn> : null}
        {f.status === "handling" ? <Btn data-guide="done" tone="lime" className="w-full" icon="tick" onClick={() => setSheet("close")}>Mark as dealt with</Btn> : null}
        <div className="flex flex-wrap gap-2">
          <Btn sm tone={line} icon="pencil" onClick={() => setSheet("note")}>Add a note</Btn>
          {f.status === "handling" && !f.mine ? <Btn sm tone={line} busy={busy} onClick={() => act(() => takeFollowUp(f.id, true))}>Take over</Btn> : null}
          {closed ? <Btn sm tone={line} busy={busy} onClick={() => act(() => reopenFollowUp(f.id))}>Open again</Btn> : null}
          {link && f.visit_id ? <Link href={`/connect/visits/${f.visit_id}`} className={cx("btn btn-sm", dark ? "btn-line-light" : "btn-line")}>See the visit</Link> : null}
        </div>
      </div>
      <Sheet open={sheet === "note"} close={shut} title="Add a note">
        <textarea aria-label="Note" value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} placeholder="Called twice, no reply. Trying the neighbour." className="field !min-h-32" />
        <p className="mt-2 px-1 text-[14px] text-fg/65">Only the office sees this. It can’t be changed later.</p>
        <div className="mt-5"><MainButton variant="navy" busy={busy} onClick={() => act(() => noteFollowUp(f.id, text), shut)}>Save note</MainButton></div>
      </Sheet>
      <Sheet open={sheet === "close"} close={shut} title="What was done?">
        <Chips many options={outcomes.map((o) => ({ value: o, label: o }))} value={did} onChange={setDid} />
        <textarea aria-label="What happened?" value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} placeholder="What happened, and is anything still to do?" className="field mt-4 !min-h-32" />
        <p className="mt-2 px-1 text-[14px] text-fg/65">Only the office sees this. It stays on record.</p>
        <div className="mt-5"><MainButton variant="navy" icon="tick" busy={busy} onClick={() => act(() => closeFollowUp(f.id, did, text), shut)}>Mark as dealt with</MainButton></div>
      </Sheet>
    </section>
  );
}
