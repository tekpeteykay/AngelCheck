"use client";

import { useEffect, useRef, useState } from "react";
import { joinTeam } from "@/app/connect/actions";
import { dayName } from "@/lib/app/time";
import { firstName } from "@/lib/app/words";
import { readPhone } from "@/lib/validation";
import { cx } from "../ui";
import { Btn, Chips, MainButton, useAct } from "./client";
import { PhoneBox } from "./PhoneBox";
import { useT } from "../Language";

type Answers = { name: string; phone: string; days: string[]; about: string };
type Step = "hello" | "name" | "phone" | "days" | "about";

/** Joining the team, one question at a time. Answers are kept on this phone until they finish, so a break loses nothing. */
export function JoinSteps({ token, id, by, visitor, ...known }: { token: string; id: string; by: string; visitor: boolean; name: string; phone: string; days: number[]; about: string }) {
  const t = useT();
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
    if (step === "name" && a.name.trim().length < 2) return setError(t("Please tell us your name."));
    if (step === "phone" && !readPhone(a.phone)) return setError(a.phone ? t("That number doesn’t look right. Please check the digits and the country.") : t("Please add a phone number."));
    if (!last) return setAt(at + 1);
    act(async () => {
      const r = await joinTeam(token, { ...a, days: a.days.map(Number) });
      if (r.ok) try { localStorage.removeItem(key); } catch {}
      return r;
    });
  };

  const title: Record<Step, string> = {
    hello: firstName(a.name) ? t("Hello {name}, welcome to AngelCheck", { name: firstName(a.name) }) : t("Hello, welcome to AngelCheck"),
    name: t("What should we call you?"),
    phone: t("What’s the best number to reach you on?"),
    days: t("Which days usually suit you?"),
    about: t("Say a little hello to families"),
  };
  const text: Record<Step, string> = {
    hello: visitor ? t("{name} has invited you to join as a visitor. Four quick questions and you’re in.", { name: by }) : t("{name} has invited you to join the office team. Two quick questions and you’re in.", { name: by }),
    name: visitor ? t("Families and the office will see your name.") : t("The team and families will see your name."),
    phone: t("The office uses it if they need you about a visit."),
    days: t("Pick as many as you like. You can change them later."),
    about: t("They love to know who’s coming. A sentence or two is plenty, or leave it for now. Next, we’ll ask for a few details for our checks."),
  };
  return (
    <form noValidate className="mt-8 flex min-h-[60svh] flex-col" onSubmit={(e) => { e.preventDefault(); if (!busy) next(); }}>
      {at > 0 ? (
        <div role="img" aria-label={t("Question {n} of {total}", { n: at, total: count - 1 })} className="mb-7 flex gap-1.5">
          {steps.slice(1).map((s, i) => <span key={s} className={cx("h-1.5 flex-1 rounded-full transition-colors duration-500", i < at ? "bg-lime-500" : "bg-fg/12 dark:bg-fg/25")} />)}
        </div>
      ) : null}
      <div key={step} className="cx-in">
        <h1 id="join-q" className="text-[31px] font-semibold leading-tight text-fg">{title[step]}</h1>
        <p className="mt-2.5 text-[16.5px] leading-relaxed text-fg/75">{text[step]}</p>
        <div className="mt-7">
          {step === "name" ? <input aria-labelledby="join-q" name="name" autoComplete="name" autoFocus maxLength={80} value={a.name} onChange={(e) => set({ name: e.target.value })} className="field" /> : null}
          {step === "phone" ? <PhoneBox labelledBy="join-q" autoFocus value={a.phone} onValue={(phone) => set({ phone })} error={error} /> : null}
          {step === "days" ? <Chips many options={[1, 2, 3, 4, 5, 6, 7].map((d) => ({ value: String(d), label: dayName(d, t) }))} value={a.days} onChange={(days) => set({ days })} /> : null}
          {step === "about" ? <textarea aria-labelledby="join-q" name="about" maxLength={500} placeholder={t("I love a good story and a strong cup of tea…")} value={a.about} onChange={(e) => set({ about: e.target.value })} className="field" /> : null}
        </div>
        {error && step !== "phone" ? <p role="alert" className="mt-3 px-1 text-[15px] font-semibold text-danger">{error}</p> : null}
      </div>
      <div className="mt-auto space-y-3 pt-9">
        <MainButton type="submit" busy={busy}>{at === 0 ? t("Let’s go") : last ? t("Join the team") : t("Next")}</MainButton>
        {at > 0 ? <Btn tone="line" className="w-full" disabled={busy} onClick={() => { setError(""); setAt(at - 1); }}>{t("Back")}</Btn> : null}
      </div>
    </form>
  );
}
