"use client";

import { useState } from "react";
import { cancelVisit, moveVisit, payNow, rateVisit } from "@/app/connect/actions";
import { addDays, dayKey } from "@/lib/app/time";
import { AppIcon } from "./AppIcon";
import { Btn, Chips, MainButton, Sheet, useAct } from "./client";
import { TimePicker } from "./TimePicker";
import { DayPicker } from "./WeekStrip";

export function PayButton({ token, back }: { token: string; back: string }) {
  const { busy, act } = useAct();
  return (
    <section className="mist-navy rounded-[1.9rem] p-5">
      <h2 className="text-[18.5px] font-semibold">Ready to pay?</h2>
      <p className="mb-4 mt-1 text-[15px] leading-snug text-white/80">You’ll go to our secure payment page, then come straight back here.</p>
      <MainButton busy={busy} onClick={() => act(() => payNow(token, back))}>Pay now</MainButton>
    </section>
  );
}

export function ClientVisitButtons({ id, date, time, office, name }: { id: string; date: string; time: string; office: boolean; name: string }) {
  const { busy, act } = useAct();
  const [open, setOpen] = useState<"" | "move" | "cancel">("");
  const [day, setDay] = useState(date);
  const [at, setAt] = useState(time);
  const [why, setWhy] = useState<string[]>([]);
  const min = office ? dayKey() : addDays(dayKey(), 1);
  const reasons = ["Plans have changed", "Not feeling well", "In hospital", "Family is visiting", "Something else"];
  return (
    <div className="grid grid-cols-2 gap-2.5">
      <Btn tone="line" onClick={() => setOpen("move")}>Change time</Btn>
      <Btn tone="line" className="!text-[#a02026]" onClick={() => setOpen("cancel")}>Cancel visit</Btn>
      <Sheet open={open === "move"} close={() => setOpen("")} title="Pick a new time">
        <DayPicker value={day} onChange={setDay} min={min} />
        <div className="mt-4"><TimePicker value={at} onChange={setAt} /></div>
        {!office ? <p className="mt-4 text-[14.5px] leading-snug text-navy-900/70">We’ll check your visitor is free and let you know.</p> : null}
        <div className="mt-5"><MainButton variant="navy" busy={busy} onClick={() => act(() => moveVisit(id, day, at), () => setOpen(""))}>Save new time</MainButton></div>
      </Sheet>
      <Sheet open={open === "cancel"} close={() => setOpen("")} title="Cancel this visit?">
        <p className="mb-4 text-[15.5px] leading-relaxed text-navy-900/75">We’ll let everyone know. Would you like to tell us why?</p>
        <Chips options={reasons.map((r) => ({ value: r, label: r }))} value={why} onChange={setWhy} />
        <div className="mt-6 grid gap-2.5">
          <Btn tone="red" busy={busy} onClick={() => act(() => cancelVisit(id, why[0] ?? ""), () => setOpen(""))}>Yes, cancel {name}’s visit</Btn>
          <Btn tone="line" onClick={() => setOpen("")}>Keep the visit</Btn>
        </div>
      </Sheet>
    </div>
  );
}

const words = ["", "Not good", "Could be better", "It was okay", "Really good", "Wonderful"];
export function RateVisit({ id, staff, rating }: { id: string; staff: string; rating: number | null }) {
  const { busy, act } = useAct();
  const [n, setN] = useState(rating ?? 0);
  const [note, setNote] = useState("");
  const [sent, setSent] = useState(!!rating);
  return (
    <section className="glass rounded-[1.9rem] p-5 text-center">
      <h2 className="text-[18.5px] font-semibold text-navy-900">{sent ? `Thank you. ${staff} will love that.` : `How was the visit with ${staff}?`}</h2>
      <div className="mt-3 flex justify-center">
        {[1, 2, 3, 4, 5].map((x) => (
          <button key={x} type="button" disabled={sent} aria-label={`${x} ${x === 1 ? "star" : "stars"}`} aria-pressed={n === x} onClick={() => setN(x)} className={`tap inline-flex h-13 w-13 items-center justify-center ${x <= n ? "text-lime-600" : "text-navy-900/25"}`}><AppIcon name="star" size={37} fill={x <= n} /></button>
        ))}
      </div>
      {n && !sent ? (
        <div className="cx-in">
          <p className="text-[15px] font-medium text-navy-900/75">{words[n]}</p>
          <textarea aria-label="Anything to add?" placeholder={n < 3 ? "What went wrong? Our team will read this." : "Anything to add? (optional)"} value={note} onChange={(e) => setNote(e.target.value)} className="field mt-3 !min-h-24 text-left" />
          <Btn className="mt-3 w-full" busy={busy} onClick={() => act(() => rateVisit(id, n, note), () => setSent(true))}>Send</Btn>
        </div>
      ) : null}
    </section>
  );
}
