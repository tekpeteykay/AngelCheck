"use client";

import Link from "next/link";
import { createContext, useContext, useState, type ReactNode } from "react";
import type { Result } from "@/app/connect/actions";
import { answerAsk, askRecording, cameraAnswer, cameraPause, chooseCamera, keepLonger, openRecording, recordingDeleted, saveCameras, showCameraDemo, switchCameras } from "@/app/connect/camera-actions";
import type { FamilyCamera } from "@/lib/app/camera";
import type { CameraAsk, CameraSettings } from "@/lib/app/store";
import { clock, friendlyTime, longDay } from "@/lib/app/time";
import { cameraKeep, cameraReady, cameraWhy } from "@/lib/app/words";
import { cx } from "../ui";
import { AppIcon } from "./AppIcon";
import { ActForm, ActionButton, Btn, Chips, Field, FormChips, MainButton, Outside, Sheet, useAct } from "./client";

/** What the buttons below do. The demo swaps these for ones that save nothing. */
const real = { answerAsk, askRecording, cameraAnswer, cameraPause, chooseCamera, keepLonger, openRecording, recordingDeleted };
export type CameraActions = typeof real;
export const CameraActionsCtx = createContext<CameraActions>(real);
const useActions = () => useContext(CameraActionsCtx);

type Spans = FamilyCamera["spans"];
const Badge = ({ dark }: { dark?: boolean }) => <span className={cx("inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full", dark ? "bg-white/15 text-lime-400" : "bg-mist text-navy-800")}><AppIcon name="camera" size={21} /></span>;

/** "On from 10:04 to 10:31", then each time it was off in between. */
export function CameraTimes({ spans }: { spans: Spans }) {
  if (!spans.length) return null;
  const last = spans.at(-1)!;
  const gaps = spans.slice(1).map((s, i) => [spans[i].off!, s.on]);
  return (
    <>
      <p className="text-[16px] font-medium text-navy-900">{last.off ? `On from ${clock(spans[0].on)} to ${clock(last.off)}` : `On since ${clock(spans[0].on)}`}</p>
      {gaps.length ? <p className="mt-0.5 text-[15px] text-navy-900/70">Off for a while: {gaps.map(([a, b]) => (clock(a) === clock(b) ? clock(a) : `${clock(a)} to ${clock(b)}`)).join(", ")}</p> : null}
    </>
  );
}

// ---------- the family ----------
/** Two big choices, used when booking. */
export function CameraChoice({ first, me, office, value, onChange }: { first: string; me: boolean; office: boolean; value: "" | "yes" | "no"; onChange: (v: "yes" | "no") => void }) {
  const options = [
    ["yes", "Yes, please", me ? "Your visitor will still ask you at the door each time." : `${first} must be happy with it too. We’ll ask at the door each time.`],
    ["no", "No, thank you", "The visit is just the same without one."],
  ] as const;
  return (
    <div className="space-y-4">
      <p className="text-[16px] leading-relaxed text-navy-900/75">A small camera on the visitor’s uniform records picture and sound during the visit.{office ? " Please ask the family before you choose." : ""}</p>
      <div role="radiogroup" aria-label="Body camera" className="space-y-2.5">
        {options.map(([v, title, text]) => (
          <button key={v} type="button" role="radio" aria-checked={value === v} onClick={() => onChange(v)} className={cx("tap flex w-full items-center gap-4 rounded-[1.8rem] p-5 text-left", value === v ? "bg-navy-800 text-white" : "glass text-navy-900")}>
            <span className={cx("inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full", value === v ? "bg-lime-500 text-navy-900" : "border-2 border-navy-900/20")}>{value === v ? <AppIcon name="tick" size={17} /> : null}</span>
            <span className="flex-1"><span className="block font-display text-[19px] font-semibold">{title}</span><span className="mt-0.5 block text-[15px] leading-snug opacity-80">{text}</span></span>
          </button>
        ))}
      </div>
      <p className="px-1 text-[14.5px] text-navy-900/65">You can change your mind at any time.</p>
    </div>
  );
}

function ChangeCamera({ id, first, me, wanted, repeats, live }: { id: string; first: string; me: boolean; wanted: boolean; repeats: boolean; live: boolean }) {
  const { chooseCamera } = useActions();
  const { busy, act } = useAct();
  const [open, setOpen] = useState(false);
  const go = (all: boolean) => act(() => chooseCamera(id, !wanted, all), () => setOpen(false));
  return (
    <>
      <Btn sm tone="line" onClick={() => setOpen(true)}>{wanted ? "No camera, please" : "Ask for a camera"}</Btn>
      <Sheet open={open} close={() => setOpen(false)} title={wanted ? "No camera?" : "Would you like the visitor to wear a camera?"}>
        <p className="text-[16px] leading-relaxed text-navy-900/75">
          {wanted ? (live ? "We’ll ask the visitor to turn it off straight away." : "The visit will go ahead just the same.") : `It records picture and sound during the visit. ${me ? "Your visitor will still ask you" : `${first} must be happy with it too, and we’ll ask`} at the door each time.`}
        </p>
        <div className="mt-6 grid gap-2.5">
          <Btn busy={busy} onClick={() => go(false)}>{repeats ? "Just this visit" : wanted ? "No camera" : "Yes, please"}</Btn>
          {repeats ? <Btn tone="line" busy={busy} onClick={() => go(true)}>This and all regular visits</Btn> : null}
          <Btn tone="line" className="!border-0" onClick={() => setOpen(false)}>Go back</Btn>
        </div>
      </Sheet>
    </>
  );
}

type Changing = { id: string; first: string; me: boolean; repeats: boolean; live: boolean; canChange: boolean };

/** What the family sees: the choice before, whether it's on during, and the times after. Never the video. */
export function FamilyCameraCard({ c, over, office, ...v }: Changing & { c: FamilyCamera; over: boolean; office?: boolean }) {
  const { askRecording } = useActions();
  const { busy, act } = useAct();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const waiting = c.asks.some((a) => !a.replied_at);
  const line = c.on
    ? null
    : !c.wanted && !over
      ? "No camera for this visit."
      : c.said === "no"
        ? c.spans.length ? (v.me ? "You asked for it to be turned off." : `${v.first} asked for it to be turned off.`) : v.me ? "You said no this time, so it stayed off." : `${v.first} said no this time, so it stayed off.`
        : c.spans.length ? (over ? null : "Off for the moment.") : v.live ? "The visitor will ask before turning it on." : `The visitor will ask ${v.me ? "you" : v.first} at the door before turning it on.`;
  return (
    <section className="glass rounded-[1.9rem] p-5">
      <div className="flex items-center gap-3.5">
        <Badge />
        <h2 className="flex-1 text-[18.5px] font-semibold text-navy-900">Body camera</h2>
        {c.on ? <span className="inline-flex h-8 items-center gap-1.5 rounded-full bg-navy-800 px-3 text-[13px] font-semibold text-white"><span className="live-dot mx-0.5" /> On now</span> : null}
      </div>
      <div className="mt-3.5">
        <CameraTimes spans={c.spans} />
        {line ? <p className={cx("text-[15.5px] leading-snug text-navy-900/75", c.spans.length > 0 && "mt-1.5")}>{line}</p> : null}
        {c.spans.length && !office ? <p className="mt-2.5 text-[14px] leading-snug text-navy-900/65">{c.deleted ? "The recording has been deleted." : `We don’t show the video here. The recording is due to be deleted on ${longDay(c.deleteOn!)}.`}</p> : null}
      </div>
      {!office ? c.asks.map((a) => <Asked key={a.at} a={a} who="You asked" />) : null}
      {v.canChange || (c.spans.length && !office && !c.deleted) ? (
        <div className="mt-4 flex flex-wrap gap-2">
          {v.canChange ? <ChangeCamera id={v.id} first={v.first} me={v.me} wanted={c.wanted} repeats={v.repeats} live={c.on} /> : null}
          {c.spans.length && !office && !c.deleted && !waiting ? <Btn sm tone="line" onClick={() => setOpen(true)}>Ask about the recording</Btn> : null}
        </div>
      ) : null}
      <Sheet open={open} close={() => setOpen(false)} title="Ask about the recording">
        <p className="mb-4 text-[15.5px] leading-relaxed text-navy-900/75">Tell us what you’d like to know or see. Our team will reply here within a month, and usually much sooner.{v.me ? "" : ` We may need to check with ${v.first} first.`}</p>
        <textarea aria-label="What would you like to know?" value={note} onChange={(e) => setNote(e.target.value)} maxLength={600} placeholder="For example: could I see the part around lunchtime?" className="field" />
        <Btn className="mt-4 w-full" busy={busy} onClick={() => act(() => askRecording(v.id, note), () => { setOpen(false); setNote(""); })}>Send</Btn>
      </Sheet>
    </section>
  );
}

function Asked({ a, who, children }: { a: CameraAsk; who: string; children?: ReactNode }) {
  return (
    <div className="mt-4 rounded-[1.4rem] bg-white/75 p-4 text-[15.5px] leading-snug text-navy-900">
      <p className="text-[13.5px] text-navy-900/60">{who}, {friendlyTime(a.at)}</p>
      <p className="mt-1 whitespace-pre-line break-words">{a.note}</p>
      {a.reply ? <p className="mt-3 whitespace-pre-line break-words border-l-[3px] border-lime-500 pl-3">{a.reply}</p> : children ?? <p className="mt-2 text-[14px] text-navy-900/65">We’re looking into it.</p>}
    </div>
  );
}

// ---------- the visitor ----------
const KEEP = "ac-connect-camera";

/** Asks at the door, then shows whether the camera is on. The visitor works the real camera; this only keeps the record. */
export function StaffCamera({ id, first, here, c, cameras }: { id: string; first: string; here: boolean; c: Pick<FamilyCamera, "wanted" | "said" | "on" | "spans">; cameras: string[] }) {
  const { cameraAnswer, cameraPause } = useActions();
  const { busy, act } = useAct();
  const [pick, setPick] = useState(false);
  const [again, setAgain] = useState(false);
  const say = (yes: boolean, camera = "") => act(() => cameraAnswer(id, yes, camera), () => { setPick(false); setAgain(false); });
  const started = c.spans.length > 0;
  const yes = () => (cameras.length === 1 ? say(true, cameras[0]) : setPick(true));

  if (!here) return c.wanted ? <section className="glass flex items-center gap-3.5 rounded-[1.7rem] p-4"><Badge /><p className="flex-1 text-[15.5px] leading-snug text-navy-900"><strong className="font-semibold">Bring a body camera.</strong> Keep it off until you’ve asked {first} at the door.</p></section> : null;

  // The family changed their mind while it was on.
  if (!c.wanted) return c.on ? (
    <section className="rounded-[2rem] bg-[#8f1d22] p-5 text-white">
      <h2 className="text-[19px] font-semibold">Please turn the camera off now</h2>
      <p className="mb-4 mt-1 text-[15.5px] leading-snug">The family has asked for no camera.</p>
      <Btn tone="white" className="w-full" busy={busy} onClick={() => act(() => cameraPause(id, false))}>It’s off</Btn>
    </section>
  ) : null;

  const reminder = <p className="mt-4 rounded-2xl bg-[#fff1cf] p-3.5 text-[15px] leading-snug text-[#5a3e00]"><strong className="font-semibold">Turn it off</strong> for the bathroom, dressing and private calls.</p>;

  return (
    <section className="glass rounded-[2rem] p-5">
      <div className="flex items-center gap-3.5">
        <Badge />
        <h2 className="flex-1 text-[18.5px] font-semibold text-navy-900">{c.said === null || again ? "Ask about the camera" : c.on ? "Camera on" : c.said === "no" ? "Camera stays off" : "Camera off for now"}</h2>
        {c.on ? <span className="live-dot mr-1" /> : null}
      </div>
      {c.said === null || again ? (
        <>
          <p className="mt-4 rounded-[1.4rem] bg-white/75 p-4 font-display text-[20px] font-semibold leading-snug text-navy-900">“Are you still happy for me to wear the camera?”</p>
          <p className="mt-2.5 px-1 text-[14.5px] leading-snug text-navy-900/70">It records picture and sound. If {first} isn’t sure or can’t tell you, keep it off.</p>
          <div className="mt-4 grid gap-2.5">
            <Btn busy={busy} icon="tick" onClick={yes}>{first} said yes, camera is on</Btn>
            <Btn tone="line" busy={busy} onClick={() => say(false)}>{first} said no, keep it off</Btn>
          </div>
        </>
      ) : c.said === "no" ? (
        <>
          <p className="mt-3 text-[15.5px] leading-snug text-navy-900/75">{first} said no. That’s fine, carry on with the visit.</p>
          <Btn sm tone="line" className="mt-3.5" onClick={() => setAgain(true)}>{first} changed their mind</Btn>
        </>
      ) : (
        <>
          <div className="mt-3"><CameraTimes spans={c.spans} /></div>
          <div className="mt-4 grid gap-2.5">
            {c.on ? <Btn busy={busy} onClick={() => act(() => cameraPause(id, false))}>I’ve turned it off for now</Btn> : <Btn busy={busy} onClick={() => act(() => cameraPause(id, true))}>It’s back on</Btn>}
            <Btn tone="line" busy={busy} onClick={() => say(false)}>{first} wants it off</Btn>
          </div>
        </>
      )}
      {c.said !== "no" || again ? reminder : null}
      <PickCamera open={pick} close={() => setPick(false)} cameras={cameras} busy={busy} onPick={(x) => say(true, x)} started={started} />
    </section>
  );
}

function PickCamera({ open, close, cameras, busy, onPick, started }: { open: boolean; close: () => void; cameras: string[]; busy: boolean; onPick: (camera: string) => void; started: boolean }) {
  const [camera, setCamera] = useState(() => {
    // Visitors usually wear the same one, so this phone remembers it.
    try { return typeof window === "undefined" ? "" : localStorage.getItem(KEEP) ?? ""; } catch { return ""; }
  });
  const ok = cameras.includes(camera);
  const go = () => {
    try { localStorage.setItem(KEEP, camera); } catch { /* only a convenience */ }
    onPick(camera);
  };
  return (
    <Sheet open={open} close={close} title="Which camera are you wearing?">
      <p className="mb-4 text-[15.5px] text-navy-900/75">{started ? "Use the one you started with." : "Look for the name on the camera."}</p>
      <Chips options={cameras.map((x) => ({ value: x, label: x }))} value={ok ? [camera] : []} onChange={(x) => setCamera(x[0])} />
      <div className="mt-6"><MainButton variant="navy" icon="tick" busy={busy} disabled={!ok} onClick={go}>Camera is on</MainButton></div>
    </Sheet>
  );
}

// ---------- the office ----------
export type OfficeCamera = { camera: string; wornBy: string; deleteOn: string; deletedAt: string | null; due: boolean; asks: (CameraAsk & { who: string; until: string })[]; log: { at: string; by: string; what: string }[]; hasLink: boolean };

/** Everything about one recording: where to find it, who asked, and when it goes. */
export function OfficeCameraCard({ id, first, o, on }: { id: string; first: string; o: OfficeCamera; on: boolean }) {
  const { recordingDeleted } = useActions();
  const waiting = o.asks.some((a) => !a.replied_at);
  return (
    <section className="glass rounded-[1.9rem] p-5">
      <h2 className="text-[18.5px] font-semibold text-navy-900">The recording</h2>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-[16px] font-medium text-navy-900">
        <div><dt className="text-[13.5px] font-normal text-navy-900/60">Camera</dt><dd className="break-words">{o.camera}</dd></div>
        <div><dt className="text-[13.5px] font-normal text-navy-900/60">Worn by</dt><dd className="break-words">{o.wornBy}</dd></div>
        <div className="col-span-2"><dt className="text-[13.5px] font-normal text-navy-900/60">{o.deletedAt ? "Deleted" : "Delete on"}</dt><dd>{o.deletedAt ? friendlyTime(o.deletedAt) : longDay(o.deleteOn)}{waiting ? <span className="block text-[14.5px] font-normal text-navy-900/70">Keep it until you’ve answered the question.</span> : null}</dd></div>
      </dl>
      {o.asks.map((a) => <Asked key={a.at} a={a} who={`${a.who} asked`}><Answer id={id} at={a.at} first={first} until={a.until} /></Asked>)}
      {!o.deletedAt ? (
        <div className="mt-4 flex flex-wrap gap-2">
          <OpenSystem id={id} hasLink={o.hasLink} />
          <KeepLonger id={id} />
          {!waiting && !on ? <ActionButton sm tone={o.due ? "navy" : "line"} run={recordingDeleted.bind(null, id)} sure={{ title: "Has it been deleted?", text: "This app can’t delete the video. Please delete it in your camera system first, then tell us here.", yes: "Yes, it’s deleted" }}>I’ve deleted it</ActionButton> : null}
        </div>
      ) : null}
      <details className="mt-4 text-[14.5px] text-navy-900/75">
        <summary className="min-h-11 cursor-pointer py-2.5 font-semibold text-navy-900">History</summary>
        <ul className="space-y-2">{o.log.map((l, i) => <li key={i}><span className="block text-navy-900">{l.what}</span>{l.by}, {friendlyTime(l.at)}</li>)}</ul>
      </details>
    </section>
  );
}

function Answer({ id, at, first, until }: { id: string; at: string; first: string; until: string }) {
  const { answerAsk } = useActions();
  const { busy, act } = useAct();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  return (
    <>
      <p className="mt-2 text-[14px] text-navy-900/65">Answer by {longDay(until)}</p>
      <Btn sm className="mt-3" onClick={() => setOpen(true)}>Answer</Btn>
      <Sheet open={open} close={() => setOpen(false)} title="Your answer">
        <p className="mb-4 text-[15.5px] leading-relaxed text-navy-900/75">Before you share a recording, check that {first} is happy with that, and that nobody else’s private moments are in it.</p>
        <textarea aria-label="Your answer" value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} placeholder="What did you find, or how can they see it?" className="field" />
        <Btn className="mt-4 w-full" busy={busy} onClick={() => act(() => answerAsk(id, at, text), () => setOpen(false))}>Send answer</Btn>
      </Sheet>
    </>
  );
}

function OpenSystem({ id, hasLink }: { id: string; hasLink: boolean }) {
  const { openRecording } = useActions();
  const { act, busy } = useAct();
  const [open, setOpen] = useState(false);
  const [why, setWhy] = useState<string[]>([]);
  const [link, setLink] = useState<string | null>(null);
  const close = () => { setOpen(false); setLink(null); setWhy([]); };
  const next = () => act(async (): Promise<Result> => { const r = await openRecording(id, why[0] ?? ""); if (!r.ok) return r; setLink(r.url); return { ok: true }; });
  return (
    <>
      <Btn sm tone="line" icon="outside" onClick={() => setOpen(true)}>Find the video</Btn>
      <Sheet open={open} close={close} title={link === null ? "Why do you need it?" : "Written down, thank you"}>
        {link === null ? (
          <>
            <p className="mb-4 text-[15.5px] leading-relaxed text-navy-900/75">The video is in your camera system. We keep a note here of who looked and why.</p>
            <Chips options={cameraWhy.map((x) => ({ value: x, label: x }))} value={why} onChange={setWhy} />
            <Btn className="mt-6 w-full" busy={busy} disabled={!why.length} onClick={next}>Next</Btn>
          </>
        ) : (
          <>
            <p className="text-[15.5px] leading-relaxed text-navy-900/75">Look for the camera, the day and the times shown on this visit.</p>
            {link && hasLink ? <Outside href={link} className="btn btn-navy mt-6 w-full"><AppIcon name="outside" size={20} /> Open the camera system</Outside> : <p className="mt-4 text-[15.5px] text-navy-900">Open your camera system the way you usually do. To get a button for it here, add its link on the Body cameras page.</p>}
          </>
        )}
      </Sheet>
    </>
  );
}

function KeepLonger({ id }: { id: string }) {
  const { keepLonger } = useActions();
  const { busy, act } = useAct();
  const [open, setOpen] = useState(false);
  const [days, setDays] = useState("30");
  const [why, setWhy] = useState("");
  return (
    <>
      <Btn sm tone="line" onClick={() => setOpen(true)}>Keep it longer</Btn>
      <Sheet open={open} close={() => setOpen(false)} title="Keep it for how long?">
        <Chips options={cameraKeep.map((d) => ({ value: String(d), label: `${d} days from today` }))} value={[days]} onChange={(x) => setDays(x[0])} />
        <label htmlFor="keep-why" className="mb-1.5 mt-5 block px-1 text-[15px] font-semibold text-navy-900">Why is it needed?</label>
        <input id="keep-why" value={why} onChange={(e) => setWhy(e.target.value)} maxLength={200} className="field" />
        <p className="mt-2 px-1 text-[14px] leading-snug text-navy-900/65">If your camera system deletes videos by itself, save this one there too.</p>
        <Btn className="mt-5 w-full" busy={busy} onClick={() => act(() => keepLonger(id, Number(days), why), () => setOpen(false))}>Save</Btn>
      </Sheet>
    </>
  );
}

export function CameraSwitch({ on, cameras, ready }: { on: boolean; cameras: number; ready: CameraSettings["ready"] }) {
  const { busy, act } = useAct();
  const [open, setOpen] = useState(false);
  const [ticks, setTicks] = useState<string[]>([]);
  return (
    <section className={cx("rounded-[2rem] p-5", on ? "mist-lime text-navy-900" : "mist-navy")}>
      <h2 className="text-[20px] font-semibold">{on ? "Cameras are switched on" : "Cameras are switched off"}</h2>
      <p className="mb-4 mt-1 text-[15.5px] leading-snug opacity-85">{on ? `Families can ask for one when they book.${ready ? ` Switched on by ${ready.by}, ${friendlyTime(ready.at)}.` : ""}` : cameras ? "Families and visitors don’t see anything about cameras yet." : "Families and visitors don’t see anything about cameras yet. Add your cameras below to begin."}</p>
      {on ? (
        <ActionButton tone="line" sm run={() => switchCameras(false)} sure={{ title: "Switch cameras off?", text: "Families can’t ask for one, and visitors won’t be asked to turn one on. Recordings you already have stay on this page.", yes: "Switch off" }}>Switch off</ActionButton>
      ) : (
        <Btn tone="lime" disabled={!cameras} onClick={() => setOpen(true)}>Switch on</Btn>
      )}
      <Sheet open={open} close={() => setOpen(false)} title="Before you switch it on">
        <div className="space-y-2.5">
          {cameraReady.map((r) => (
            <label key={r.key} className="flex cursor-pointer items-start gap-3.5 rounded-[1.5rem] bg-white p-4 text-[15.5px] leading-snug text-navy-900">
              <input type="checkbox" checked={ticks.includes(r.key)} onChange={(e) => setTicks(e.target.checked ? [...ticks, r.key] : ticks.filter((x) => x !== r.key))} className="mt-0.5 h-6 w-6 shrink-0 accent-[#0c1f5b]" />
              {r.label}
            </label>
          ))}
        </div>
        <p className="mt-4 px-1 text-[14.5px] leading-snug text-navy-900/70">UK rules ask for these. <Outside href="https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/cctv-and-video-surveillance/" className="font-semibold underline">Read the ICO’s guidance</Outside>. We’ll keep a note of who switched it on.</p>
        <Btn className="mt-5 w-full" busy={busy} disabled={ticks.length < cameraReady.length} onClick={() => act(() => switchCameras(true, ticks), () => setOpen(false))}>Switch on</Btn>
      </Sheet>
    </section>
  );
}

export function CameraSetup({ s }: { s: Pick<CameraSettings, "cameras" | "url" | "keepDays"> }) {
  return (
    <section className="glass rounded-[2rem] p-5">
      <h2 className="mb-4 text-[18.5px] font-semibold text-navy-900">Your cameras</h2>
      <ActForm action={saveCameras} submit="Save">
        <div className="space-y-5">
          <Field area name="cameras" label="Camera names" defaultValue={s.cameras.join("\n")} placeholder={"Camera 1\nCamera 2"} hint="One on each line. Put the same name on the camera itself." />
          <Field name="url" type="url" inputMode="url" label="Link to your camera system (optional)" defaultValue={s.url} placeholder="https://" hint="Any supplier works. The video stays there, never in this app." />
          <div>
            <p className="mb-2 px-1 text-[14.5px] font-semibold text-navy-900">Keep recordings for</p>
            <FormChips name="keepDays" options={cameraKeep.map((d) => ({ value: String(d), label: `${d} days` }))} initial={[String(s.keepDays)]} />
            <p className="mt-2 px-1 text-[13.5px] leading-snug text-navy-900/60">We remind you when the day comes. Set the same time in your camera system. This changes new recordings only.</p>
          </div>
        </div>
      </ActForm>
    </section>
  );
}

export function DemoCard({ on }: { on: boolean }) {
  return (
    <section className="glass rounded-[2rem] p-5">
      <h2 className="text-[18.5px] font-semibold text-navy-900">Demo</h2>
      <p className="mb-4 mt-1 text-[15.5px] leading-snug text-navy-900/75">Show someone how cameras will work, with made-up people. Only the office can open it, and nothing is saved.</p>
      <div className="flex flex-wrap gap-2">
        {on ? <Link href="/connect/cameras/demo" className="btn btn-sm btn-navy"><AppIcon name="play" size={17} /> Open the demo</Link> : null}
        <ActionButton sm tone="line" run={() => showCameraDemo(!on)}>{on ? "Hide the demo" : "Show the demo"}</ActionButton>
      </div>
    </section>
  );
}
