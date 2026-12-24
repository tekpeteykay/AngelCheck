"use client";

import { useEffect, useRef, useState } from "react";
import { joinTeam } from "@/app/connect/actions";
import { dayNames } from "@/lib/app/time";
import { firstName } from "@/lib/app/words";
import { normalisePhone } from "@/lib/validation";
import { cx } from "../ui";
import { Btn, Chips, MainButton, useAct } from "./client";

type Answers = { name: string; phone: string; days: string[]; about: string };
type Step = "hello" | "name" | "phone" | "days" | "about";

/** Joining the team, one question at a time. Answers are kept on this phone until they finish, so a break loses nothing. */
export function JoinSteps({ token, id, by, visitor, ...known }: { token: string; id: string; by: string; visitor: boolean; name: string; phone: string; days: number[]; about: string }) {
  const steps: Step[] = visitor ? ["hello", "name", "phone", "days", "about"] : ["hello", "name", "phone"];
  const [at, setAt] = useState(0);
  const [a, setA] = useState<Answers>({ name: known.name, phone: known.phone, days: known.days.map(String), about: known.about });
  const [error, setError] = useState("");
  const { busy, act } = useAct();
  const key = `ac-join-${id}`;
  const last = at === steps.length - 1;
  const step = steps[at];
  const count = steps.length;

  const ready = useRef(false);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key) ?? "null") as { at: number; a: Answers } | null;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- only this phone knows what was typed before
      if (saved?.a && saved.at > 0 && saved.at < count) { setA((x) => ({ ...x, ...saved.a })); setAt(saved.at); }
    } catch {}
  }, [key, count]);
  useEffect(() => {
    if (!ready.current) { ready.current = true; return; } // nothing typed yet
    try { localStorage.setItem(key, JSON.stringify({ at, a })); } catch {}
  }, [key, at, a]);

  const set = (patch: Partial<Answers>) => { setA({ ...a, ...patch }); setError(""); };
  const next = () => {
    if (step === "name" && a.name.trim().length < 2) return setError("Please tell us your name.");
    if (step === "phone" && !normalisePhone(a.phone.trim().replace(/^0(?!0)/, "+44"))) return setError(a.phone.trim() ? "That number doesn’t look right. Start with + and your country code, or 0 for a UK number." : "Please add a phone number.");
    if (!last) return setAt(at + 1);
    act(async () => {
      const r = await joinTeam(token, { ...a, days: a.days.map(Number) });
      if (r.ok) try { localStorage.removeItem(key); } catch {}
      return r;
    });
  };

  const title: Record<Step, string> = {
    hello: `Hello ${firstName(a.name) || "there"}, welcome to AngelCheck`,
    name: "What should we call you?",
    phone: "What’s the best number to reach you on?",
    days: "Which days usually suit you?",
    about: "Say a little hello to families",
  };
  const text: Record<Step, string> = {
    hello: `${by} has invited you to join ${visitor ? "as a visitor" : "the office team"}. ${visitor ? "Four" : "Two"} quick questions and you’re in.`,
    name: visitor ? "Families and the office will see your name." : "The team and families will see your name.",
    phone: "The office uses it if they need you about a visit.",
    days: "Pick as many as you like. You can change them later.",
    about: "They love to know who’s coming. A sentence or two is plenty, or leave it for now. Next, we’ll ask for a few details for our checks.",
  };
  return (
    <form noValidate className="mt-8 flex min-h-[60svh] flex-col" onSubmit={(e) => { e.preventDefault(); if (!busy) next(); }}>
      {at > 0 ? (
        <div role="img" aria-label={`Question ${at} of ${count - 1}`} className="mb-7 flex gap-1.5">
          {steps.slice(1).map((s, i) => <span key={s} className={cx("h-1.5 flex-1 rounded-full transition-colors duration-500", i < at ? "bg-lime-500" : "bg-navy-900/12")} />)}
        </div>
      ) : null}
      <div key={step} className="cx-in">
        <h1 id="join-q" className="text-[31px] font-semibold leading-tight text-navy-900">{title[step]}</h1>
        <p className="mt-2.5 text-[16.5px] leading-relaxed text-navy-900/75">{text[step]}</p>
        <div className="mt-7">
          {step === "name" ? <input aria-labelledby="join-q" name="name" autoComplete="name" autoFocus maxLength={80} value={a.name} onChange={(e) => set({ name: e.target.value })} className="field" /> : null}
          {step === "phone" ? <input aria-labelledby="join-q" name="phone" type="tel" autoComplete="tel" autoFocus maxLength={30} placeholder="07700 900123" value={a.phone} onChange={(e) => set({ phone: e.target.value })} className="field" /> : null}
          {step === "days" ? <Chips many options={dayNames.map((d, i) => ({ value: String(i + 1), label: d }))} value={a.days} onChange={(days) => set({ days })} /> : null}
          {step === "about" ? <textarea aria-labelledby="join-q" name="about" maxLength={500} placeholder="I love a good story and a strong cup of tea…" value={a.about} onChange={(e) => set({ about: e.target.value })} className="field" /> : null}
        </div>
        {error ? <p role="alert" className="mt-3 px-1 text-[15px] font-semibold text-[#a02026]">{error}</p> : null}
      </div>
      <div className="mt-auto space-y-3 pt-9">
        <MainButton type="submit" busy={busy}>{at === 0 ? "Let’s go" : last ? "Join the team" : "Next"}</MainButton>
        {at > 0 ? <Btn tone="line" className="w-full" disabled={busy} onClick={() => { setError(""); setAt(at - 1); }}>Back</Btn> : null}
      </div>
    </form>
  );
}
