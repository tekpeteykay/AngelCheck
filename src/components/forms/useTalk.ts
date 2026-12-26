"use client";

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { clearDraft, readDraft, writeDraft, type Values } from "./draft";

// The workings of a form that asks one small thing at a time and saves itself.
// Every step stays on the page (hidden when it isn't its turn), so the form still sends as one.
// The website draws it with <Talk>, the app with its own look.

export type TalkStep = {
  key: string;
  /** The boxes this step holds, so a problem with one of them can bring people back here. */
  names: string[];
  skip?: (v: Values) => boolean;
  /** What is wrong, by box. Empty when the step is fine. */
  check?: (v: Values) => Values;
  /** A last look that needs the server. False keeps them on the step. */
  verify?: (v: Values) => Promise<boolean>;
  /** Tapping a choice moves on by itself. */
  auto?: boolean;
};

const SavedValues = createContext<Values | null>(null);
export const SavedValuesProvider = SavedValues.Provider;
/** For boxes that keep their own state: what the person had there last time. */
export const useSavedValue = (name: string) => useContext(SavedValues)?.[name];

export const firstWord = (s = "") => s.trim().split(/\s+/)[0] ?? "";
const isTyped = (el: Element) => el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && !["hidden", "radio", "checkbox", "file", "date"].includes(el.type));

/** Everything filled in so far. Ticks are left out: consent is given fresh each time. */
function readForm(form: HTMLFormElement): Values {
  const out: Values = {};
  const ticks = new Set([...form.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')].map((c) => c.name));
  for (const [k, v] of new FormData(form).entries()) if (typeof v === "string" && k !== "ac_hp" && !k.startsWith("cf-") && !ticks.has(k)) out[k] = v;
  return out;
}

/** Puts old answers back into the plain boxes. */
function fillForm(form: HTMLFormElement, saved: Values) {
  for (const el of form.elements) {
    if (el instanceof HTMLInputElement && el.type === "radio") {
      if (saved[el.name] === el.value && !el.checked) el.checked = true;
    } else if ((isTyped(el) || (el instanceof HTMLInputElement && el.type === "date")) && "name" in el) {
      const box = el as HTMLInputElement;
      if (saved[box.name] !== undefined && box.value !== saved[box.name]) box.value = saved[box.name];
    }
  }
}

export function useTalk<S extends TalkStep>({ id, steps: build, days, prefer, onRestore, onReviewed }: {
  id: string;
  /** The questions, worded for the answers so far. Always the same steps in the same order. */
  steps: (v: Values) => S[];
  days?: number;
  /** Values from the link that brought them here. They win over what was saved. */
  prefer?: Values;
  onRestore?: (v: Values) => void;
  /** Called instead of showing the last step when they finish changing an answer. */
  onReviewed?: () => void;
}) {
  const form = useRef<HTMLFormElement>(null);
  const [at, setAt] = useState(0);
  const [values, setValues] = useState<Values>({});
  const [errors, setErrors] = useState<Values>({});
  const [saved, setSaved] = useState<Values | null>(null);
  const [resumed, setResumed] = useState(false); // true when `saved` came from an earlier visit
  const [round, setRound] = useState(0);
  const [returnTo, setReturnTo] = useState<number | null>(null); // where they were when they went back to change something
  const [checking, setChecking] = useState(false);
  const live = useRef({ touched: false, closed: false, step: "", timer: undefined as ReturnType<typeof setTimeout> | undefined });
  const steps = build(values);
  const last = steps.length - 1;
  const step = steps[at];

  const wrong = (s: TalkStep, v: Values) => (s.skip?.(v) ? {} : s.check?.(v) ?? {});
  const firstWrong = (v: Values, upTo = last) => steps.findIndex((s, i) => i <= upTo && Object.keys(wrong(s, v)).length > 0);

  const keep = useCallback(() => {
    const l = live.current;
    clearTimeout(l.timer);
    if (!form.current || l.closed) return;
    const v = readForm(form.current);
    setValues(v);
    if (l.touched) writeDraft(id, l.step, v, days);
  }, [id, days]);

  /** On any tap or key in the form. The short wait lets boxes with their own state settle first. */
  const touch = () => {
    live.current.touched = true;
    clearTimeout(live.current.timer);
    live.current.timer = setTimeout(keep, 200);
  };

  // Pick up where they left off. Storage can only be read once the page is running in the browser.
  useEffect(() => {
    const d = readDraft(id);
    if (!d) return;
    const v = { ...d.values, ...prefer };
    const was = Math.max(0, steps.findIndex((s) => s.key === d.step));
    const bad = firstWrong(v, was);
    live.current.closed = true; // nothing is saved again until the boxes hold the old answers
    onRestore?.(v);
    /* eslint-disable react-hooks/set-state-in-effect */
    setSaved(v);
    setResumed(true);
    setValues(v);
    setRound(1);
    setAt(bad >= 0 ? bad : was);
    /* eslint-enable react-hooks/set-state-in-effect */
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // Boxes without their own state are filled here.
  useLayoutEffect(() => {
    if (!saved || !form.current) return;
    live.current.closed = false;
    live.current.touched = true;
    fillForm(form.current, saved);
  }, [round, saved]);

  useEffect(() => {
    live.current.step = step.key;
    keep();
  }, [step.key, round, keep]);

  // Phones can close a page without warning, so save the moment it goes out of sight.
  useEffect(() => {
    const hide = () => document.visibilityState === "hidden" && keep();
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", keep);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", keep);
    };
  }, [keep]);

  const panel = (key: string) => form.current?.querySelector<HTMLElement>(`[data-step="${key}"]`);
  const move = (i: number, field?: string) => {
    flushSync(() => setAt(i));
    const p = panel(steps[i].key);
    const boxes = p ? [...p.querySelectorAll<HTMLInputElement>("input, textarea")].filter((el) => isTyped(el) && el.offsetParent) : [];
    const box = (field && boxes.find((b) => b.name === field || b.id === field || b.id === `f-${field}`)) || (steps[i].auto ? null : boxes[0]);
    (box ?? p?.querySelector<HTMLElement>("[data-ask]"))?.focus({ preventScroll: true });
    const top = form.current?.getBoundingClientRect().top ?? 0;
    if (top < 0 || top > window.innerHeight * 0.6) form.current?.scrollIntoView({ block: "start" });
  };
  const fail = (e: Values) => {
    setErrors(e);
    const p = panel(step.key);
    const bad = Object.keys(e).map((n) => p?.querySelector<HTMLElement>(`#${n}, #f-${n}, [name="${n}"]:not([type="hidden"])`)).find(Boolean);
    bad?.focus();
  };

  const next = async () => {
    const v = readForm(form.current!);
    const e = wrong(step, v);
    if (Object.keys(e).length) return fail(e);
    setErrors({});
    if (step.verify) {
      setChecking(true);
      const ok = await step.verify(v).finally(() => setChecking(false));
      if (!ok) return;
    }
    let i = at + 1;
    if (returnTo !== null) {
      // The new answer can open a question they haven't had yet, so that comes first.
      const bad = firstWrong(v, returnTo);
      if (bad >= 0) return move(bad);
      setReturnTo(null);
      if (returnTo === last && onReviewed) return onReviewed();
      i = returnTo;
    }
    while (i < last && steps[i].skip?.(v)) i++;
    move(Math.min(i, last));
  };
  const back = () => {
    setErrors({});
    setReturnTo(null);
    let i = at - 1;
    while (i > 0 && steps[i].skip?.(values)) i--;
    if (i >= 0) move(i);
  };
  /** Puts answers we already know into the boxes, leaving the others as they are. Pass "" to empty one. */
  const fill = (known: Values) => {
    const v = { ...readForm(form.current!), ...known };
    live.current.closed = true; // as above, until the boxes hold the new answers
    flushSync(() => {
      onRestore?.(v);
      setSaved(v);
      setValues(v);
      setRound((r) => r + 1);
    });
  };
  const stepOf = (name: string) => steps.findIndex((s) => s.key === name || s.names.includes(name));
  /** Go back to one answer, then straight to the end again. */
  const change = (name: string) => {
    const i = stepOf(name);
    if (i < 0) return;
    setErrors({});
    setReturnTo(i < at ? (returnTo ?? at) : null);
    move(i, name);
  };
  /** Problems the server found: open the first step that has one. */
  const reject = (e: Values) => {
    setErrors(e);
    const i = Object.keys(e).map(stepOf).filter((x) => x >= 0).sort((a, b) => a - b)[0];
    if (i === undefined || i === last) return;
    setReturnTo(last);
    move(i);
  };
  /** Sent, so there's nothing left to keep. */
  const finish = () => {
    live.current.closed = true;
    clearTimeout(live.current.timer);
    clearDraft(id);
  };
  const restart = () => {
    finish();
    window.location.reload();
  };

  // A tap on a choice moves on. Arrow keys only change the choice, so keyboard users aren't rushed along.
  const tapped = useRef(false);
  const events = {
    onInput: touch,
    onChange: touch,
    onKeyUp: touch,
    onPointerDown: () => { tapped.current = true; },
    onKeyDown: () => { tapped.current = false; },
    onClick: (e: React.MouseEvent) => {
      touch();
      const el = e.target;
      if (step.auto && tapped.current && el instanceof HTMLInputElement && el.type === "radio") setTimeout(next, 220);
    },
  };

  return { form, at, last, step, steps, values, errors, setErrors, saved, resumed, round, checking, events, next, back, change, fill, reject, finish, restart };
}
