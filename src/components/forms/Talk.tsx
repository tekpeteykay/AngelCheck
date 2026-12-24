"use client";

import { type ReactNode } from "react";
import { fill } from "@/lib/cms/merge";
import { Icon } from "../Icon";
import { LiquidButton } from "../LiquidButton";
import { cx } from "../ui";
import { Honeypot } from "./FormKit";
import { useFormText } from "./FormText";
import { SavedValuesProvider, useTalk, type TalkStep } from "./useTalk";
import type { Values } from "./draft";

export type Ask = TalkStep & {
  /** The question, as a person would say it. */
  ask: string;
  note?: ReactNode;
  /** Short name for the answer on the last page. */
  label?: string;
  /** Their answer in words, for the bubbles and the last page. */
  said?: (v: Values) => string;
  optional?: boolean;
  /** Words on the button when it isn't "Continue". */
  button?: string;
  body: (errors: Values, v: Values) => ReactNode;
};

/** A website form that feels like a chat: one small question at a time, saved as they go. The last step sends it. */
export function Talk({ id, days, steps: build, prefer, onRestore, send, sending, submit, submitIcon, status, dark, top, className }: {
  id: string;
  days?: number;
  steps: (v: Values) => Ask[];
  prefer?: Values;
  onRestore?: (v: Values) => void;
  /** True once sent, or what is wrong, by box. */
  send: (form: HTMLFormElement, v: Values) => Promise<true | Values>;
  sending: boolean;
  submit: ReactNode;
  submitIcon?: "card" | "arrowUpRight";
  status?: ReactNode;
  dark?: boolean;
  top?: ReactNode;
  className?: string;
}) {
  const t = useFormText().ask;
  const { form, events, at, last, steps, values: v, errors, setErrors, saved, round, checking, next, back, change, reject, finish, restart } = useTalk({ id, steps: build, days, prefer, onRestore });
  const onLast = at === last;
  const shown = steps.filter((s) => !s.skip?.(v));
  const n = shown.indexOf(steps[at]) + 1;
  const current = steps[at];
  const before = onLast ? [] : steps.slice(0, at).filter((s) => !s.skip?.(v) && s.said?.(v)).slice(-2);
  const answers = steps.slice(0, last).filter((s) => !s.skip?.(v) && s.said);
  const empty = !!current.optional && current.names.every((x) => !v[x]);
  const busy = sending || checking;
  const link = cx("min-h-11 cursor-pointer font-semibold underline underline-offset-4", dark ? "text-lime-400" : "text-navy-800");

  return (
    <form
      ref={form}
      noValidate
      className={cx("relative scroll-mt-28", className)}
      {...events}
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        if (!onLast) return next();
        setErrors({});
        const r = await send(e.currentTarget, v);
        if (r === true) finish();
        else reject(r);
      }}
    >
      <Honeypot dark={dark} />
      {top}
      {saved ? (
        <div role="status" className={cx("mb-6 flex items-center gap-4 rounded-2xl px-4 py-1.5 text-[14px]", dark ? "bg-lime-500/15 text-white" : "bg-lime-300/50 text-navy-900")}>
          <span className="flex-1 py-2">{t.welcome}</span>
          <button type="button" onClick={restart} className={cx(link, "shrink-0")}>{t.again}</button>
        </div>
      ) : null}

      <div className="mb-7">
        <div className={cx("h-1.5 overflow-hidden rounded-full", dark ? "bg-white/15" : "bg-mist-200")}>
          <div className="h-full rounded-full bg-lime-500 transition-[width] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]" style={{ width: `${(n / shown.length) * 100}%` }} />
        </div>
        <p className={cx("mt-2.5 flex justify-between gap-3 text-[13px]", dark ? "text-white/65" : "text-navy-900/65")}>
          <span>{fill(t.progress, { n, total: shown.length })}</span>
          <span className="flex items-center gap-1.5"><Icon name="tick" size={13} /> {t.saved}</span>
        </p>
      </div>

      {before.length ? (
        <ul className="mb-6 space-y-2.5">
          {before.map((s) => (
            <li key={s.key} className="flex flex-col items-end text-end">
              <span className={cx("px-2 text-[12.5px]", dark ? "text-white/55" : "text-navy-900/60")}>{s.label ?? s.ask}</span>
              <button type="button" onClick={() => change(s.key)} aria-label={`${t.change}: ${s.label ?? s.ask}`} className={cx("mt-1 max-w-[85%] cursor-pointer whitespace-pre-line break-words rounded-[1.3rem] rounded-ee-md px-4 py-2.5 text-start text-[15px] transition", dark ? "bg-white/15 text-white hover:bg-white/25" : "bg-navy-800 text-white hover:bg-navy-700")}>
                <span className="line-clamp-3">{s.said!(v)}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <SavedValuesProvider value={saved}>
        <div key={round}>
          {steps.map((s, i) => (
            <div key={s.key} data-step={s.key} hidden={i !== at} role="group" aria-labelledby={`${id}-${s.key}`} className="talk-in">
              <h3 id={`${id}-${s.key}`} data-ask tabIndex={-1} className={cx("font-display text-[25px] font-medium leading-[1.2] outline-none sm:text-[28px]", dark ? "text-white" : "text-navy-900")}>{s.ask}</h3>
              {s.note ? <div className={cx("mt-1.5 text-[14.5px] leading-relaxed", dark ? "text-white/70" : "text-navy-900/70")}>{s.note}</div> : null}
              {i === last && answers.length ? (
                <dl className={cx("mt-5 divide-y rounded-[1.3rem] px-5", dark ? "divide-white/10 bg-white/8" : "divide-navy-900/8 bg-mist")}>
                  {answers.map((a) => (
                    <div key={a.key} className="flex items-start justify-between gap-4 py-3">
                      <div className="min-w-0">
                        <dt className={cx("text-[13px]", dark ? "text-white/60" : "text-navy-900/65")}>{a.label ?? a.ask}</dt>
                        <dd className={cx("whitespace-pre-line break-words text-[15.5px]", dark ? "text-white" : "text-navy-900")}>{a.said!(v) || t.none}</dd>
                      </div>
                      <button type="button" onClick={() => change(a.key)} aria-label={`${t.change}: ${a.label ?? a.ask}`} className={cx(link, "-my-1 shrink-0 text-[14px]")}>{t.change}</button>
                    </div>
                  ))}
                </dl>
              ) : null}
              <div className="mt-5">{s.body(errors, v)}</div>
            </div>
          ))}
        </div>
      </SavedValuesProvider>

      {onLast && status ? <div className="mt-5">{status}</div> : null}
      <div className="mt-8 flex items-center justify-between gap-3">
        {at > 0 ? (
          <button type="button" onClick={back} className={cx("inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-full px-4 text-[15px] font-semibold", dark ? "text-white hover:bg-white/10" : "text-navy-800 hover:bg-mist")}>
            <Icon name="arrowLeft" size={18} className="rtl:rotate-180" /> {t.back}
          </button>
        ) : <span />}
        <LiquidButton
          key={onLast ? "send" : "next"}
          type="submit"
          disabled={busy}
          size="lg"
          variant={onLast || dark ? "lime" : "navy"}
          icon={onLast ? submitIcon : "arrowRight"}
          iconClassName={onLast || dark ? undefined : "text-lime-400"}
          iconNode={busy ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" /> : undefined}
        >
          {onLast ? submit : empty ? t.skip : current.button ?? t.next}
        </LiquidButton>
      </div>
    </form>
  );
}

/** Big, easy-to-tap answers in place of a dropdown. */
export function Choices({ name, options, value, onPick, defaultValue, error, dark, label }: {
  name: string;
  options: { value: string; label: string; note?: string }[];
  value?: string;
  onPick?: (v: string) => void;
  defaultValue?: string;
  error?: string;
  dark?: boolean;
  label: string;
}) {
  return (
    <div>
      <div role="radiogroup" aria-label={label} className="grid gap-2.5 sm:grid-cols-2">
        {options.map((o) => (
          <label key={o.value} className="cursor-pointer">
            <input type="radio" name={name} value={o.value} {...(onPick ? { checked: value === o.value, onChange: () => onPick(o.value) } : { defaultChecked: defaultValue === o.value })} className="peer sr-only" />
            <span className={cx("flex min-h-14 flex-col justify-center rounded-[1.15rem] border-[1.5px] px-5 py-3 text-[16px] font-medium transition peer-checked:border-lime-500 peer-checked:bg-lime-500 peer-checked:text-navy-900 peer-focus-visible:ring-4 peer-focus-visible:ring-lime-400/50", dark ? "border-white/20 text-white hover:bg-white/10" : "border-navy-800/15 bg-white text-navy-900 hover:border-navy-800/40")}>
              {o.label}
              {o.note ? <span className="mt-0.5 text-[13.5px] font-normal opacity-75">{o.note}</span> : null}
            </span>
          </label>
        ))}
      </div>
      {error ? <p className="mt-2 text-[13px] font-medium text-[#d2373c]">{error}</p> : null}
    </div>
  );
}
