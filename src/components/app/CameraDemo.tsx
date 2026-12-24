"use client";

import { useMemo, useRef, useState } from "react";
import type { CameraAsk } from "@/lib/app/store";
import { addDays, dayKey, longDay } from "@/lib/app/time";
import { cx } from "../ui";
import { CameraActionsCtx, CameraChoice, FamilyCameraCard, OfficeCameraCard, StaffCamera, type CameraActions } from "./Camera";
import { Btn } from "./client";
import { Cover } from "./kit";

type Pretend = { choice: "" | "yes" | "no"; said: "yes" | "no" | null; spans: { on: string; off: string | null }[]; camera: string; asks: CameraAsk[]; deleteOn: string; deletedAt: string | null; log: { at: string; by: string; what: string }[]; over: boolean };

const steps = [
  { tab: "Booking", title: "The family chooses", text: "Sarah is booking a visit for her mum, Margaret." },
  { tab: "Visitor", title: "The visitor asks again", text: "Amara has just arrived at Margaret’s." },
  { tab: "Family", title: "The family can see it’s on", text: "Sarah follows the visit from her own phone." },
  { tab: "Office", title: "The office looks after it", text: "Your team keeps track of every recording." },
];
const cameras = ["Camera 1", "Camera 2"];

/** The real camera screens with made-up people. Its buttons change only what is on this screen. */
export function CameraDemo({ start }: { start: string }) {
  const fresh = (): Pretend => ({ choice: "", said: null, spans: [], camera: "", asks: [], deleteOn: addDays(dayKey(start), 30), deletedAt: null, log: [], over: false });
  const [s, setS] = useState(fresh);
  const [step, setStep] = useState(0);
  // Each tap is a few pretend minutes after the last one, so the times look like a real visit.
  const taps = useRef(0);
  const actions = useMemo<CameraActions>(() => {
    const change = (by: string, what: string, f: (s: Pretend, at: string) => Partial<Pretend>) => {
      const at = new Date(Date.parse(start) + taps.current++ * 7 * 60_000).toISOString();
      setS((x) => ({ ...x, ...f(x, at), log: [...x.log, { at, by, what }] }));
      return Promise.resolve({ ok: true as const });
    };
    const off = (x: Pretend, at: string) => x.spans.map((p) => (p.off ? p : { ...p, off: at }));
    return {
      chooseCamera: (_, want) => change("Sarah", want ? "Asked for a camera" : "Asked for no camera", (x) => ({ choice: want ? "yes" : "no", ...(want ? {} : { said: x.spans.at(-1)?.off === null ? x.said : null }) })),
      cameraAnswer: (_, yes, camera = "") => change("Amara", yes ? `They said yes. ${camera} on` : "They said no. Camera off", (x, at) => (yes ? { said: "yes", camera, spans: [...x.spans, { on: at, off: null }] } : { said: "no", spans: off(x, at) })),
      cameraPause: (_, on) => change("Amara", on ? "Camera on again" : "Camera off", (x, at) => (on ? { spans: [...x.spans, { on: at, off: null }] } : { spans: off(x, at), ...(x.choice === "yes" ? {} : { said: null }) })),
      askRecording: (_, note) => change("Sarah", "Asked about the recording", (x, at) => ({ asks: [...x.asks, { at, by: "sarah", note: note.trim() || "Could I see the part in the garden?" }] })),
      answerAsk: (_, asked, reply) => change("Office", "Answered a question about the recording", (x, at) => ({ asks: x.asks.map((a) => (a.at === asked ? { ...a, reply: reply.trim() || "Yes, we’ll call you to arrange it.", replied_at: at } : a)) })),
      openRecording: async (_, why) => { await change("Office", `Opened the camera system: ${why.toLowerCase()}`, () => ({})); return { ok: true, url: "" }; },
      recordingDeleted: () => change("Office", "Marked the recording as deleted", (_, at) => ({ deletedAt: at })),
      keepLonger: (_, days, why) => { const until = addDays(dayKey(start), days); return change("Office", `Keeping it until ${longDay(until)}${why ? `: ${why}` : ""}`, () => ({ deleteOn: until })); },
    };
  }, [start]);

  const on = s.spans.at(-1)?.off === null;
  const wanted = s.choice === "yes";
  const finish = () => { if (on) void actions.cameraPause("demo", false); setS((x) => ({ ...x, over: true })); };
  const go = (n: number) => {
    if (n === 3 && !s.over) finish(); // the office's part comes after the visit
    setStep(n);
    window.scrollTo({ top: 0 });
  };
  const again = () => { taps.current = 0; setS(fresh()); go(0); };
  const nothing = (text: string) => <p className="glass rounded-[1.9rem] p-5 text-[16px] leading-relaxed text-navy-900">{text}</p>;
  const here = steps[step];

  return (
    <CameraActionsCtx.Provider value={actions}>
      <p className="mb-4 rounded-2xl bg-[#fff1cf] px-4 py-3 text-center text-[14.5px] font-medium text-[#5a3e00]">Demo with made-up people. Nothing is saved.</p>
      <div role="tablist" aria-label="Parts of the demo" className="mb-5 grid grid-cols-4 rounded-full bg-white/60 p-1">
        {steps.map((x, i) => <button key={x.tab} type="button" role="tab" aria-selected={i === step} onClick={() => go(i)} className={cx("min-h-12 rounded-full text-[14.5px] font-semibold transition-colors", i === step ? "bg-navy-800 text-white" : "text-navy-900/75")}>{x.tab}</button>)}
      </div>
      <div key={step} className="cx-in space-y-4">
        <div className="melt flex min-h-[13rem] flex-col justify-end !rounded-[2rem] p-5" style={{ "--melt": "40%" } as React.CSSProperties}>
          <Cover src="/images/trust-and-safeguarding.jpg" priority />
          <h2 className="text-[25px] font-semibold leading-tight">{here.title}</h2>
          <p className="mt-1 text-[15.5px] leading-snug text-white/90">{here.text}</p>
        </div>
        {step === 0 ? (
          <>
            <h3 className="px-1 text-[22px] font-semibold leading-tight text-navy-900">Would you like the visitor to wear a camera?</h3>
            <CameraChoice first="Margaret" me={false} office={false} value={s.choice} onChange={(v) => void actions.chooseCamera("demo", v === "yes")} />
          </>
        ) : null}
        {step === 1 ? (s.over ? nothing("The visit has finished. Start again to see this part.") : wanted || on ? <StaffCamera id="demo" first="Margaret" here c={{ wanted, said: s.said, on, spans: s.spans }} cameras={cameras} /> : nothing("The family hasn’t asked for a camera, so the visitor isn’t asked to wear one. Choose “Yes, please” under Booking to see this part.")) : null}
        {step === 2 ? (
          <>
            <FamilyCameraCard id="demo" first="Margaret" me={false} repeats={false} live={!s.over} canChange={!s.over} over={s.over} c={{ wanted, said: s.said, on, spans: s.spans, deleteOn: s.deleteOn, deleted: !!s.deletedAt, asks: s.asks }} />
            {!s.over ? <Btn tone="line" className="w-full" onClick={finish}>Finish the visit</Btn> : null}
          </>
        ) : null}
        {step === 3 ? (s.spans.length ? <OfficeCameraCard id="demo" first="Margaret" on={false} o={{ camera: s.camera, wornBy: "Amara Bello", deleteOn: s.deleteOn, deletedAt: s.deletedAt, due: false, asks: s.asks.map((a) => ({ ...a, who: "Sarah Whitlock", until: addDays(dayKey(a.at), 30) })), log: s.log, hasLink: false }} /> : nothing("The camera was never on, so there’s no recording to look after.")) : null}
        <Btn className="w-full" disabled={step === 0 && !s.choice} onClick={() => (step < 3 ? go(step + 1) : again())}>{step < 3 ? `Next: ${steps[step + 1].tab}` : "Start again"}</Btn>
      </div>
    </CameraActionsCtx.Provider>
  );
}
