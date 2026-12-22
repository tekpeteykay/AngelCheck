"use client";

import { Rich } from "../Rich";
import { useFormText } from "./FormText";
import { cx } from "../ui";
import { Icon } from "../Icon";
import { Check, FormStatus, Honeypot, useFormSubmit } from "./FormKit";

/** Compact single-email form used for "register interest" paths. */
export function InterestForm({
  kind,
  area,
  cta,
  dark = true,
}: {
  kind: "coverage-interest" | "connect-interest";
  area?: string;
  cta?: string;
  dark?: boolean;
}) {
  const all = useFormText();
  const t = all.interest;
  const { state, errors, submit, reset } = useFormSubmit(`/api/forms/${kind}`);
  if (state.status === "done")
    return (
      <div role="status" className={cx("flex items-start gap-3 rounded-2xl p-4", dark ? "bg-white/10 text-white" : "bg-white text-navy-900")}>
        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-lime-500 text-navy-900">
          <Icon name="tick" size={18} />
        </span>
        <div className="text-[14.5px]">
          <p>{state.message}</p>
          {state.note ? <p className={cx("mt-1.5 text-[13px] leading-relaxed", dark ? "text-white/70" : "text-navy-900/65")}>{state.note}</p> : null}
          <button type="button" onClick={reset} className={cx("mt-1 text-[13px] font-semibold underline", dark ? "text-lime-400" : "text-navy-800")}>
            {t.another}
          </button>
        </div>
      </div>
    );
  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); submit(e.currentTarget, area ? { service_area: area } : {}); }} className="relative space-y-3">
      <Honeypot dark={dark} />
      {kind === "coverage-interest" && !area ? (
        <>
          <label htmlFor={`${kind}-area`} className="sr-only">{t.areaPlaceholder}</label>
          <input id={`${kind}-area`} name="service_area" placeholder={t.areaPlaceholder} className={cx("field", dark && "field-dark")} />
        </>
      ) : null}
      <div className="flex flex-col gap-2 sm:flex-row">
        <label htmlFor={`${kind}-email`} className="sr-only">{t.emailPlaceholder}</label>
        <input
          id={`${kind}-email`}
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder={t.emailPlaceholder}
          aria-invalid={!!errors.email}
          className={cx("field", dark && "field-dark")}
        />
        <button type="submit" disabled={state.status === "sending"} className="h-[52px] shrink-0 rounded-full bg-lime-500 px-6 font-semibold text-navy-900 transition hover:bg-lime-400 disabled:opacity-70">
          {state.status === "sending" ? all.common.sending : cta || t.button}
        </button>
      </div>
      {errors.email ? <p className="text-[13px] font-medium text-[#ff8a8e]">{errors.email}</p> : null}
      <Check name="privacy" dark={dark} error={errors.privacy}>
        <Rich newTab text={t.privacy} linkClassName="underline" />
      </Check>
      <FormStatus state={state} dark={dark} />
    </form>
  );
}
