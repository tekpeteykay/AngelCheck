"use client";

import { useState } from "react";
import { approveVisitor, askAgain, declineVisitor, pauseApproval, recordCheck, undoCheck } from "@/app/connect/vetting-actions";
import type { VetRecord } from "@/lib/app/store";
import { vetChecks, type VetKey } from "@/lib/app/words";
import { AppIcon } from "./AppIcon";
import { ActForm, ActionButton, Btn, Chips, Field, FormChips, Outside, Sheet } from "./client";

const day = (s: string) => new Date(`${s.slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/London" });

/** One check: what was done, by whom, and the form to record it. */
export function CheckCard({ id, check, record, due, locked, today }: { id: string; check: VetKey; record?: VetRecord; /** The day it should be done again. A reminder only: it never stops their visits. */ due?: string; locked: boolean; today: string }) {
  const c = vetChecks.find((x) => x.key === check)!;
  const [open, setOpen] = useState(false);
  const [limited, setLimited] = useState(record ? (record.until ? "yes" : "no") : "");
  const over = !!record?.until && record.until < today;
  return (
    <div className="leaf p-4">
      <div className="flex items-start gap-3.5">
        <span className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${over ? "bg-bad-soft text-bad" : record ? "bg-lime-500 text-navy-900" : "bg-well text-fg/50"}`}><AppIcon name={over ? "alert" : record ? "tick" : "clock"} size={19} /></span>
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-[17px] font-semibold text-fg">{c.title}</h3>
          {record ? (
            <>
              <p className="mt-0.5 text-[15px] leading-snug text-fg/80">{record.how}, {day(record.on)}</p>
              {check === "work" ? <p className={`mt-0.5 text-[15px] leading-snug ${over ? "font-semibold text-bad" : "text-fg/80"}`}>{record.until ? `${over ? "Ran out after" : "Until"} ${day(record.until)}` : "No end date"}</p> : null}
              {due ? <p className={`mt-0.5 text-[15px] leading-snug ${due <= today ? "font-semibold text-bad" : "text-fg/80"}`}>{due <= today ? "Was due again on" : "Due again on"} {day(due)}</p> : null}
              {record.note ? <p className="mt-1 whitespace-pre-line break-words text-[14.5px] text-fg/70">{record.note}</p> : null}
              <p className="mt-1 text-[13.5px] text-fg/60">Recorded by {record.by}, {day(record.at)}</p>
            </>
          ) : <p className="mt-0.5 text-[15px] text-fg/65">Not done yet</p>}
        </div>
      </div>
      {!locked ? (
        <div className="mt-3 flex flex-wrap gap-2">
          <Btn data-guide={record ? undefined : "record"} sm tone={record ? "line" : "navy"} onClick={() => setOpen(true)}>{record ? "Check again" : "Record this check"}</Btn>
        </div>
      ) : null}
      <Sheet open={open} close={() => setOpen(false)} title={c.title}>
        <p className="mb-5 text-[15.5px] leading-relaxed text-fg/75">
          {c.help}{" "}
          {check === "work" ? <Outside href="https://www.gov.uk/view-right-to-work" className="font-semibold text-fg underline">Check a share code on GOV.UK</Outside> : null}
          {check === "dbs" ? <Outside href="https://www.gov.uk/find-out-dbs-check" className="font-semibold text-fg underline">Which level do we need?</Outside> : null}
        </p>
        <ActForm action={recordCheck.bind(null, id, check)} submit="Save this check" onDone={() => setOpen(false)}>
          <div className="space-y-5">
            <div><p className="mb-2 px-1 text-[14.5px] font-semibold text-fg">{c.ask}</p><FormChips name="how" options={c.ways.map((w) => ({ value: w, label: w }))} initial={record ? [record.how] : []} /></div>
            <Field name="on" type="date" max={today} label={c.dated} defaultValue={record ? "" : check === "dbs" ? "" : today} />
            {check === "work" ? (
              <>
                <div><p className="mb-2 px-1 text-[14.5px] font-semibold text-fg">Does it have an end date?</p><Chips name="limited" options={[{ value: "no", label: "No end date" }, { value: "yes", label: "Yes, it ends" }]} value={limited ? [limited] : []} onChange={([x]) => setLimited(x)} /></div>
                {limited === "yes" ? <Field name="until" type="date" min={today} label="Last day they can work" defaultValue={record?.until} hint="We’ll remind you 8 weeks, 4 weeks and 1 week before." /> : null}
              </>
            ) : null}
            <Field name="note" label="Note (optional)" area maxLength={500} hint="Only the office sees this. Please don’t write details from a DBS certificate." />
            <label className="flex cursor-pointer items-start gap-3.5 rounded-[1.6rem] bg-card p-4 text-[16px] leading-snug text-fg"><input type="checkbox" name="confirm" className="mt-0.5 h-6 w-6 shrink-0 accent-accent" /><span>{c.confirm}</span></label>
          </div>
        </ActForm>
        {record ? <ActionButton tone="line" className="mt-2.5 w-full !text-danger" run={undoCheck.bind(null, id, check)}>Take this check back</ActionButton> : null}
      </Sheet>
    </div>
  );
}

export function Decide({ id, first, status, left }: { id: string; first: string; status: "collecting" | "sent" | "approved" | "declined"; left: string[] }) {
  const [ask, setAsk] = useState(false);
  if (status === "declined") return null;
  if (status === "approved") return <ActionButton tone="line" className="w-full" run={pauseApproval.bind(null, id)} sure={{ title: `Pause ${first}’s approval?`, text: `${first} won’t be able to see or take visits until you approve them again.`, yes: "Pause" }}>Pause approval</ActionButton>;
  return (
    <div data-guide="decide" className="space-y-2.5">
      {left.length ? <p className="rounded-[1.6rem] bg-card/70 p-4 text-[15.5px] leading-snug text-fg/80">You can approve {first} once every check is done. Still to do: {left.join(", ").toLowerCase().replace(/\bdbs\b/, "DBS").replace(/\buk\b/, "UK")}.</p> : <ActionButton tone="lime" className="w-full" icon="tick" run={approveVisitor.bind(null, id)} sure={{ title: `Approve ${first}?`, text: `${first} will be able to see and take visits. We’ll delete their ID photo, share code and their referees’ contact details, so save anything you need to keep first.`, yes: "Yes, approve" }}>Approve {first}</ActionButton>}
      {status === "sent" ? <Btn tone="line" className="w-full" onClick={() => setAsk(true)}>Ask {first} to change something</Btn> : null}
      <ActionButton tone="line" className="w-full !text-danger" run={declineVisitor.bind(null, id)} sure={{ title: `Not going ahead with ${first}?`, text: `${first} will be signed out and the details they sent will be deleted. We won’t email them, so please tell them yourself.`, yes: "Yes, stop here" }}>Not going ahead</ActionButton>
      <Sheet open={ask} close={() => setAsk(false)} title={`What does ${first} need to change?`}>
        <ActForm action={askAgain.bind(null, id)} submit="Send" onDone={() => setAsk(false)}><Field name="ask" label="Your message" area maxLength={400} placeholder="Your share code has run out. Please get a new one." /></ActForm>
      </Sheet>
    </div>
  );
}
