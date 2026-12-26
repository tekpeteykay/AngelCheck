"use client";

import { useEffect, useState } from "react";
import { addVisitPhoto, arrive, finishVisit, needHelp, noAnswer, runningLate, setOff, tickTask } from "@/app/connect/actions";
import type { VisitView } from "@/lib/app/visits";
import { addDays, clock, dayKey, shortDay } from "@/lib/app/time";
import { delayReasons, moods, photoUrl } from "@/lib/app/words";
import { cx } from "../ui";
import { AppIcon } from "./AppIcon";
import { Btn, Chips, MainButton, Sheet, shrink, Spinner, useAct, useToast } from "./client";
import { useT } from "../Language";
import { withParts } from "./parts";
import { GuidePart } from "./Guide";

/** Where the phone is, asked for once when the visitor taps "I've arrived". Null if they'd rather not, or it takes too long. */
const where = () =>
  new Promise<{ lat: number; lng: number; accuracy: number } | null>((ok) => {
    if (!navigator.geolocation) return ok(null);
    const stop = setTimeout(() => ok(null), 12000);
    navigator.geolocation.getCurrentPosition(
      (p) => { clearTimeout(stop); ok({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy }); },
      () => { clearTimeout(stop); ok(null); },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 },
    );
  });

export function StaffVisit({ v, today, cameraOn, office }: { v: VisitView; today: boolean; cameraOn: boolean; office: string }) {
  const t = useT();
  const { busy, act } = useAct();
  const [sheet, setSheet] = useState<"" | "off" | "none">("");
  const [eta, setEta] = useState("15");
  const [note, setNote] = useState("");
  const [finishing, setFinishing] = useState(false);
  if (v.status === "finished" || v.status === "cancelled" || v.status === "requested") return null;
  if (v.status === "no_answer") return <p className="glass rounded-[1.7rem] p-5 text-[16px] leading-relaxed text-fg">{t("You told us there was no answer. The office is dealing with it. Please keep your phone close.")}</p>;
  // Someone who forgot to finish can still do it on a later day.
  if (!today && v.status !== "arrived" && dayKey(v.starts_at) < dayKey()) return <p className="glass rounded-[1.7rem] p-5 text-[16px] leading-relaxed text-fg">{t("This visit’s day has passed. The office will close it. If you did go, please send them a message.")}</p>;
  if (!today && v.status !== "arrived") return v.status === "confirmed" ? <p className="mist-lime rounded-[1.7rem] p-4 text-center text-[15.5px] font-medium text-fg">{dayKey(v.starts_at) === addDays(dayKey(), 1) ? t("This visit is tomorrow. The buttons will show on the day.") : t("This visit is on {day}. The buttons will show on the day.", { day: shortDay(v.starts_at, t) })}</p> : null;

  return (
    <>
      <GuidePart name={`visit-${v.status}`} />
      {v.status === "confirmed" || v.status === "on_way" ? (
        <section className="mist-navy space-y-2.5 rounded-[2rem] p-5">
          {v.status === "confirmed" ? (
            <>
              <h2 className="mb-3 text-[19px] font-semibold">{t("Ready to go?")}</h2>
              <MainButton data-guide="off" onClick={() => setSheet("off")}>{t("I’m on my way")}</MainButton>
              <Btn tone="light" className="w-full" busy={busy} onClick={() => act(async () => arrive(v.id, await where()))}>{t("I’m already here")}</Btn>
            </>
          ) : (
            <>
              <h2 className="text-[19px] font-semibold">{t("The family knows you’re coming")}</h2>
              <p className="!mb-4 text-[15px] leading-snug text-white/80">{t("Tap this at the door. We’ll check you’re at the right address, just this once.")}</p>
              <MainButton data-guide="arrive" busy={busy} icon="tick" onClick={() => act(async () => arrive(v.id, await where()))}>{t("I’ve arrived")}</MainButton>
            </>
          )}
        </section>
      ) : null}

      {v.status === "arrived" ? (
        <section className="mist-navy rounded-[2rem] p-5">
          <div className="flex items-center justify-between"><h2 className="text-[19px] font-semibold">{t("With {name}", { name: v.person.first })}</h2><Since at={v.times.arrived!} of={v.minutes} /></div>
          {v.tasks.length ? <p className="mt-1 text-[14.5px] text-white/75">{t("Tick things off as you go. The family sees them.")}</p> : null}
          <Tasks v={v} />
          <div className="mt-4"><MainButton data-guide="finish" icon="tick" onClick={() => setFinishing(true)}>{t("Finish visit")}</MainButton></div>
        </section>
      ) : null}

      {v.status === "confirmed" || v.status === "on_way" ? <RunningLate v={v} /> : null}
      <div className="grid grid-cols-2 gap-2.5">
        <Btn data-guide="none" tone="line" onClick={() => setSheet("none")}>{t("No answer")}</Btn>
        <HelpButton visitId={v.id} office={office} />
      </div>

      <Sheet open={sheet === "off"} close={() => setSheet("")} title={t("How long will it take?")}>
        <Chips options={[5, 10, 15, 20, 30, 45, 60].map((m) => ({ value: String(m), label: t("{n} min", { n: m }) }))} value={[eta]} onChange={(x) => setEta(x[0])} />
        <p className="mt-4 text-[14.5px] text-fg/70">{t("We’ll tell the family you’re on the way.")}</p>
        <div className="mt-5"><MainButton variant="navy" busy={busy} onClick={() => act(() => setOff(v.id, Number(eta)), () => setSheet(""))}>{t("Set off")}</MainButton></div>
      </Sheet>
      <Sheet open={sheet === "none"} close={() => setSheet("")} title={t("No answer at the door?")}>
        <ol className="mb-4 list-decimal space-y-1.5 ps-5 text-[16px] leading-snug text-fg"><li>{t("Knock and ring again. Give it a few minutes.")}</li><li>{t("Try calling {name}.", { name: v.person.first })}</li><li>{withParts(t("If you can see or hear that something is wrong, [call 999 first]."), (words) => <a href="tel:999" className="font-semibold text-danger underline">{words}</a>)}</li></ol>
        <textarea aria-label={t("What did you notice?")} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("What did you notice? Lights on, car outside, curtains closed…")} className="field" />
        <Btn tone="red" className="mt-4 w-full" busy={busy} onClick={() => act(() => noAnswer(v.id, note), () => setSheet(""))}>{t("Tell the office now")}</Btn>
      </Sheet>
      <Finish v={v} cameraOn={cameraOn} open={finishing} close={() => setFinishing(false)} />
    </>
  );
}

const MIN = 60_000;
/** New arrival times to pick from, counted from the start of the visit, or from now if that has passed. */
const newTimes = (startsAt: string) => {
  const from = Math.ceil(Math.max(Date.now(), Date.parse(startsAt)) / (5 * MIN)) * 5 * MIN;
  return [5, 10, 15, 20, 30, 45, 60, 90].map((m) => new Date(from + m * MIN).toISOString());
};

function RunningLate({ v }: { v: VisitView }) {
  const t = useT();
  const { busy, act } = useAct();
  const [open, setOpen] = useState(false);
  const [times, setTimes] = useState<string[]>([]);
  const [due, setDue] = useState("");
  const [why, setWhy] = useState("");
  const [note, setNote] = useState("");
  const start = () => { setTimes(newTimes(v.starts_at)); setDue(""); setWhy(v.delay?.reason ?? ""); setNote(v.delay?.note ?? ""); setOpen(true); };
  const heading = "mb-2.5 mt-6 px-1 text-[15px] font-semibold text-fg";
  return (
    <>
      {v.expected ? (
        <div className="flex items-center gap-3 rounded-[1.6rem] bg-warn p-4 text-warn-fg">
          <AppIcon name="clock" size={24} className="shrink-0" />
          <p className="min-w-0 flex-1 text-[15.5px] font-medium leading-snug">{t("We’re expecting you at about {time}.", { time: clock(v.expected) })}</p>
          <button type="button" onClick={start} className="tap -my-2 min-h-11 shrink-0 px-1 text-[15px] font-semibold underline">{t("Change")}</button>
        </div>
      ) : <Btn data-guide="late" tone="line" icon="clock" className="w-full" onClick={start}>{t("I’m running late")}</Btn>}
      <Sheet open={open} close={() => setOpen(false)} title={t("When will you get there?")}>
        <p className="mb-3.5 px-1 text-[15px] text-fg/70">{t("The visit is at {time}. Pick your new time.", { time: clock(v.starts_at) })}</p>
        <Chips options={times.map((x) => ({ value: x, label: clock(x) }))} value={[due]} onChange={(x) => setDue(x[0])} />
        <h3 className={heading}>{t("What’s held you up?")}</h3>
        <Chips options={delayReasons.map((r) => ({ value: r.id, label: t(r.label) }))} value={[why]} onChange={(x) => setWhy(x[0])} />
        <textarea aria-label={t("Anything else for the office?")} value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder={why === "other" ? t("What’s happened?") : t("Anything else for the office? (optional)")} className="field mt-4 !min-h-20" />
        <p className="mt-2.5 px-1 text-[14.5px] leading-snug text-fg/70">{t("The family only sees your new time. The reason goes to the office.")}</p>
        <div className="mt-5"><MainButton variant="navy" busy={busy} disabled={!due || !why} onClick={() => act(() => runningLate(v.id, due, why, note), () => setOpen(false))}>{t("Send new time")}</MainButton></div>
      </Sheet>
    </>
  );
}

function Tasks({ v }: { v: VisitView }) {
  const t = useT();
  const { act } = useAct();
  const [now, setNow] = useState<Record<number, boolean>>({});
  if (!v.tasks.length) return null;
  return (
    <ul data-guide="tasks" className="mt-3 space-y-2">
      {v.tasks.map((task, i) => {
        const on = now[i] ?? !!task.done_at;
        return (
          <li key={i}>
            <button type="button" role="checkbox" aria-checked={on} onClick={() => { setNow({ ...now, [i]: !on }); act(async () => { const r = await tickTask(v.id, i, !on); if (!r.ok) setNow((x) => ({ ...x, [i]: on })); return r; }); }} className="tap flex min-h-14 w-full items-center gap-3.5 rounded-[1.2rem] bg-white/10 px-4 text-start text-[16px]">
              <span className={cx("inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors", on ? "draw-tick bg-lime-500 text-navy-900" : "border-2 border-white/50")}>{on ? <AppIcon name="tick" size={18} /> : null}</span>
              <span className={on ? "text-white/75 dark:text-white/95" : ""}>{t(task.label)}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function Since({ at, of }: { at: string; of: number }) {
  const t = useT();
  const [m, setM] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setM(Math.max(0, Math.floor((Date.now() - Date.parse(at)) / 60000)));
    tick();
    const timer = setInterval(tick, 20000);
    return () => clearInterval(timer);
  }, [at]);
  return m === null ? null : <span className="glass-chip rounded-full px-3.5 py-1.5 text-[14.5px] font-semibold tabular-nums">{t("{n} of {total} min", { n: m, total: of })}</span>;
}

function Finish({ v, cameraOn, open, close }: { v: VisitView; cameraOn: boolean; open: boolean; close: () => void }) {
  const t = useT();
  const { busy, act } = useAct();
  const toast = useToast();
  const [mood, setMood] = useState("");
  const [note, setNote] = useState("");
  const [photos, setPhotos] = useState<{ name: string; url: string }[]>([]);
  const [adding, setAdding] = useState(false);
  const [secret, setSecret] = useState("");
  const [concern, setConcern] = useState(false);
  const add = async (file?: File) => {
    if (!file) return;
    setAdding(true);
    try {
      const small = await shrink(file);
      if (!small) return toast(t("We couldn’t open that photo. Please try another one."), true);
      const f = new FormData();
      f.set("photo", small, "photo.jpg");
      const r = await addVisitPhoto(v.id, f);
      if (r.ok) setPhotos((p) => [...p, { name: r.name, url: photoUrl(r.name) }]);
      else toast(t(r.error), true);
    } catch {
      toast(t("That photo didn’t send. Please try again."), true);
    } finally {
      setAdding(false);
    }
  };
  return (
    <Sheet open={open} close={close} title={t("How was {name} today?", { name: v.person.first })}>
      {cameraOn ? <p className="mb-4 flex items-center gap-2.5 rounded-2xl bg-warn p-3.5 text-[15px] font-medium leading-snug text-warn-fg"><AppIcon name="camera" size={20} className="shrink-0" /> {t("Please turn the camera off as you leave. Finishing marks it as off.")}</p> : null}
      <div className="grid grid-cols-4 gap-2">
        {moods.map((m) => (
          <button key={m.id} type="button" aria-pressed={mood === m.id} onClick={() => setMood(m.id)} className={cx("tap flex flex-col items-center gap-2 rounded-[1.4rem] px-1 py-3.5 text-center text-[13px] font-medium leading-tight", mood === m.id ? "bg-pick text-white" : "bg-card text-fg")}><AppIcon name={m.id} size={34} className={mood === m.id ? "text-lime-400" : ""} />{t(m.label)}</button>
        ))}
      </div>
      <label htmlFor="note" className="mb-1.5 mt-6 block px-1 text-[15px] font-semibold text-fg">{t("A few words for the family")}</label>
      <textarea id="note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={1500} placeholder={t("What did you do together? What made them smile?")} className="field !min-h-32" />
      <div className="mt-4 flex flex-wrap gap-2.5">
        {photos.map((p) => (
          <span key={p.name} className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.url} alt={t("Added")} className="h-20 w-20 rounded-[1.2rem] object-cover" />
            <button type="button" aria-label={t("Remove photo")} onClick={() => setPhotos(photos.filter((x) => x !== p))} className="absolute -end-2 -top-2 inline-flex h-8 w-8 items-center justify-center rounded-full bg-navy-900 text-white"><AppIcon name="close" size={14} /></button>
          </span>
        ))}
        {photos.length < 4 ? (
          <label className="tap flex h-20 min-w-20 cursor-pointer items-center justify-center gap-2 rounded-[1.2rem] border-2 border-dashed border-fg/25 dark:border-fg/40 px-4 text-[15px] font-semibold text-fg">
            {adding ? <Spinner /> : <AppIcon name="camera" size={22} />} {photos.length ? "" : t("Add a photo")}
            <input type="file" accept="image/*" className="sr-only" disabled={adding} onChange={(e) => { void add(e.target.files?.[0]); e.target.value = ""; }} />
          </label>
        ) : null}
      </div>
      <p className="mt-2 px-1 text-[13.5px] text-fg/65">{t("Only take photos if {name} says it’s okay.", { name: v.person.first })}</p>
      <div className="mt-6 rounded-[1.6rem] bg-card p-4">
        <label htmlFor="secret" className="block text-[15px] font-semibold text-fg">{t("For the office only")}</label>
        <p className="mb-2.5 text-[14px] text-fg/65">{t("The family won’t see this.")}</p>
        <textarea id="secret" value={secret} onChange={(e) => setSecret(e.target.value)} maxLength={1500} placeholder={t("Anything we should know?")} className="field !min-h-20" />
        <label className="mt-3 flex cursor-pointer items-center gap-3 text-[15px] font-medium text-fg"><input type="checkbox" checked={concern} onChange={(e) => setConcern(e.target.checked)} className="h-6 w-6 shrink-0 accent-danger" /> {t("I’m worried about something")}</label>
      </div>
      <div className="mt-6"><MainButton variant="navy" icon="tick" busy={busy} disabled={adding} onClick={() => act(() => finishVisit(v.id, { mood, note, photos: photos.map((p) => p.name), private_note: secret, concern }), close)}>{t("Finish and send")}</MainButton></div>
    </Sheet>
  );
}

/** Where the office's number is kept on this phone, for the page that shows when there is no signal. */
const OFFICE = "ac-office-phone";

export function HelpButton({ visitId, office }: { visitId: string | null; office: string }) {
  const t = useT();
  const { busy, act } = useAct();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  useEffect(() => {
    try { if (office) localStorage.setItem(OFFICE, office); else localStorage.removeItem(OFFICE); } catch { /* the button here still works */ }
  }, [office]);
  return (
    <>
      <Btn data-guide="help" tone="line" className="w-full !text-danger" icon="alert" onClick={() => setOpen(true)}>{t("I need help")}</Btn>
      <Sheet open={open} close={() => setOpen(false)} title={t("We’re here")}>
        <a href="tel:999" className="btn btn-red w-full"><AppIcon name="phone" size={20} /> {t("Call 999")}</a>
        <p className="mb-5 mt-2.5 text-center text-[14.5px] text-fg/70">{t("If anyone is in danger or badly hurt, do this first.")}</p>
        {office ? <><a href={`tel:${office}`} className="btn btn-navy w-full"><AppIcon name="phone" size={20} /> {t("Call the office")}</a><p className="mb-5 mt-2.5 text-center text-[14.5px] text-fg/70">{t("Works without internet, as long as you can make calls.")}</p></> : null}
        <textarea aria-label={t("What’s happening?")} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("What’s happening? (optional)")} className="field" />
        <Btn className="mt-3 w-full" busy={busy} onClick={() => act(() => needHelp(visitId, note), () => setOpen(false))}>{t("Alert the office")}</Btn>
      </Sheet>
    </>
  );
}
