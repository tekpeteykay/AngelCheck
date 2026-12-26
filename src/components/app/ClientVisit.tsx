"use client";

import { useState } from "react";
import { cancelBooking, cancelVisit, moveVisit, payNow, rateVisit } from "@/app/connect/actions";
import { addDays, dayKey } from "@/lib/app/time";
import { AppIcon } from "./AppIcon";
import { ActionButton, Btn, Chips, MainButton, Sheet, useAct } from "./client";
import { TimePicker } from "./TimePicker";
import { DayPicker } from "./WeekStrip";
import { useT } from "../Language";
import type { Result } from "@/app/connect/actions";
import type { VisitView } from "@/lib/app/visits";
import { say } from "@/lib/i18n/translate";

export function PayButton({ token, back }: { token: string; back: string }) {
  const t = useT();
  const { busy, act } = useAct();
  return (
    <section className="mist-navy rounded-[1.9rem] p-5">
      <h2 className="text-[18.5px] font-semibold">{t("Ready to pay?")}</h2>
      <p className="mb-4 mt-1 text-[15px] leading-snug text-white/80">{t("You’ll go to our secure payment page, then come straight back here.")}</p>
      <MainButton data-guide="pay" busy={busy} onClick={() => act(() => payNow(token, back))}>{t("Pay now")}</MainButton>
    </section>
  );
}

/** For a booking that hasn't been paid for yet. `done` can add where to go next. */
export function CancelBooking({ token, sm, done = (r) => r }: { token: string; sm?: boolean; done?: (r: Result) => Result }) {
  const t = useT();
  return (
    <ActionButton tone="line" sm={sm} className={sm ? "!text-danger" : "w-full !text-danger"} run={async () => done(await cancelBooking(token))} sure={{ title: t("Cancel this booking?"), text: t("You haven’t paid, so there’s nothing to pay. We’ll let our team know."), yes: t("Yes, cancel the booking") }}>{t("Cancel this booking")}</ActionButton>
  );
}

type Changing = { id: string; date: string; time: string; office: boolean; name: string; payment: VisitView["payment"] };

export function ClientVisitButtons(v: Changing) {
  const t = useT();
  const [open, setOpen] = useState<"" | "move" | "cancel">("");
  return (
    <div data-guide="change" className="grid grid-cols-2 gap-2.5">
      <Btn tone="line" onClick={() => setOpen("move")}>{t("Change time")}</Btn>
      <Btn tone="line" className="!text-danger" onClick={() => setOpen("cancel")}>{t("Cancel visit")}</Btn>
      <ChangeVisit {...v} open={open} close={() => setOpen("")} />
    </div>
  );
}

/** The two panels for changing a visit, opened from its page or by swiping it in a list. */
export function ChangeVisit({ id, date, time, office, name, payment, open, close }: Changing & { open: "" | "move" | "cancel"; close: () => void }) {
  const t = useT();
  const { busy, act } = useAct();
  const [day, setDay] = useState(date);
  const [at, setAt] = useState(time);
  const [why, setWhy] = useState<string[]>([]);
  const min = office ? dayKey() : addDays(dayKey(), 1);
  const reasons = [say("Plans have changed"), say("Not feeling well"), say("In hospital"), say("Family is visiting"), say("Something else")];
  const money = office ? "" : { paid: t("This visit is already paid for. Our team will be in touch about the payment."), due: t("This visit hasn’t been paid for, so there’s nothing to pay."), plan: t("Only this visit will be cancelled. The plan carries on."), none: "" }[payment];
  return (
    <>
      <Sheet open={open === "move"} close={close} title={t("Pick a new time")}>
        <DayPicker value={day} onChange={setDay} min={min} />
        <div className="mt-4"><TimePicker value={at} onChange={setAt} /></div>
        {!office ? <p className="mt-4 text-[14.5px] leading-snug text-fg/70">{t("We’ll check your visitor is free and let you know.")}</p> : null}
        <div className="mt-5"><MainButton variant="navy" busy={busy} onClick={() => act(() => moveVisit(id, day, at), close)}>{t("Save new time")}</MainButton></div>
      </Sheet>
      <Sheet open={open === "cancel"} close={close} title={t("Cancel this visit?")}>
        {money ? <p className="mb-3 text-[15.5px] font-medium leading-relaxed text-fg">{money}</p> : null}
        <p className="mb-4 text-[15.5px] leading-relaxed text-fg/75">{t("We’ll let everyone know. Would you like to tell us why?")}</p>
        <Chips options={reasons.map((r) => ({ value: r, label: t(r) }))} value={why} onChange={setWhy} />
        <div className="mt-6 grid gap-2.5">
          <Btn tone="red" busy={busy} onClick={() => act(() => cancelVisit(id, why[0] ?? ""), close)}>{t("Yes, cancel {name}’s visit", { name })}</Btn>
          <Btn tone="line" onClick={close}>{t("Keep the visit")}</Btn>
        </div>
      </Sheet>
    </>
  );
}

const words = ["", say("Not good"), say("Could be better"), say("It was okay"), say("Really good"), say("Wonderful")];
export function RateVisit({ id, staff, rating }: { id: string; staff: string; rating: number | null }) {
  const t = useT();
  const { busy, act } = useAct();
  const [n, setN] = useState(rating ?? 0);
  const [note, setNote] = useState("");
  const [sent, setSent] = useState(!!rating);
  return (
    <section className="glass rounded-[1.9rem] p-5 text-center">
      <h2 className="text-[18.5px] font-semibold text-fg">{sent ? t("Thank you. {name} will love that.", { name: staff }) : t("How was the visit with {name}?", { name: staff })}</h2>
      <div data-guide="rate" className="mt-3 flex justify-center">
        {[1, 2, 3, 4, 5].map((x) => (
          <button key={x} type="button" disabled={sent} aria-label={x === 1 ? t("1 star") : t("{n} stars", { n: x })} aria-pressed={n === x} onClick={() => setN(x)} className={`tap inline-flex h-13 w-13 items-center justify-center ${x <= n ? "text-lime-600" : "text-fg/25 dark:text-fg/45"}`}><AppIcon name="star" size={37} fill={x <= n} /></button>
        ))}
      </div>
      {n && !sent ? (
        <div className="cx-in">
          <p className="text-[15px] font-medium text-fg/75">{t(words[n])}</p>
          <textarea aria-label={t("Anything to add?")} placeholder={n < 3 ? t("What went wrong? Our team will read this.") : t("Anything to add? (optional)")} value={note} onChange={(e) => setNote(e.target.value)} className="field mt-3 !min-h-24 text-start" />
          <Btn className="mt-3 w-full" busy={busy} onClick={() => act(() => rateVisit(id, n, note), () => setSent(true))}>{t("Send")}</Btn>
        </div>
      ) : null}
    </section>
  );
}
