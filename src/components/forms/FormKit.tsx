"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { LiquidButton } from "../LiquidButton";
import { Icon } from "../Icon";
import { cx } from "../ui";
import { countries } from "@/lib/countries";
import { asOptions, SelectField } from "./SelectField";
import { PhoneField } from "./PhoneField";
import { Rich } from "../Rich";
import { useT } from "../Language";
import { useFormText } from "./FormText";
import { HumanCheck, resetHumanChecks } from "./HumanCheck";

const PAGE_LOADED = typeof window === "undefined" ? 0 : Date.now();

export type SubmitState =
  | { status: "idle" }
  | { status: "sending" }
  | { status: "done"; ref: string; message: string; note?: string }
  | { status: "error"; message: string };

export function useFormSubmit(endpoint: string) {
  const t = useFormText();
  const tr = useT();
  const [state, setState] = useState<SubmitState>({ status: "idle" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const started = useRef(0);
  useEffect(() => {
    // Time from when the page loaded, not when this form appeared: the coverage
    // interest form only shows after a postcode check, so people can send it within seconds.
    started.current = PAGE_LOADED;
  }, []);

  /** True once sent, or what the server says is wrong, by box. */
  async function submit(form: HTMLFormElement, extra: Record<string, unknown> = {}): Promise<true | Record<string, string>> {
    const fd = new FormData(form);
    const data: Record<string, unknown> = { _started: started.current, ...extra };
    for (const [k, v] of fd.entries()) data[k] = typeof v === "string" ? v : "";
    // checkboxes → booleans
    form.querySelectorAll<HTMLInputElement>('input[type="checkbox"]').forEach((c) => {
      data[c.name] = c.checked;
    });
    setErrors({});
    setState({ status: "sending" });
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const json = await res.json();
      resetHumanChecks();
      if (!res.ok || !json.ok) {
        // The server answers in English.
        const wrong = Object.fromEntries(Object.entries<string>(json.errors || {}).map(([k, v]) => [k, tr(v)]));
        setErrors(wrong);
        setState({ status: "error", message: json.error ? tr(json.error) : t.common.genericError });
        const first = json.errors ? Object.keys(json.errors)[0] : null;
        if (first) form.querySelector<HTMLElement>(`#${first}, [name="${first}"]:not([type="hidden"])`)?.focus();
        return wrong;
      }
      setState({ status: "done", ref: json.ref, message: tr(json.message), note: json.note && tr(json.note) });
      return true;
    } catch {
      setState({ status: "error", message: t.common.networkError });
      return {};
    }
  }

  return { state, errors, submit, reset: () => setState({ status: "idle" }) };
}

export function Field({
  label,
  name,
  error,
  hint,
  required,
  children,
  className,
  dark,
}: {
  label: string;
  name: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: ReactNode;
  className?: string;
  dark?: boolean;
}) {
  return (
    <div className={className}>
      <label htmlFor={name} className={cx("mb-2 block text-[13.5px] font-semibold", dark ? "text-white" : "text-navy-900")}>
        {label}
        {required ? <span className="text-lime-600"> *</span> : <OptionalTag dark={dark} />}
      </label>
      {children}
      {hint && !error ? <p className={cx("mt-1.5 text-[12.5px]", dark ? "text-white/55" : "text-navy-900/65")}>{hint}</p> : null}
      {error ? (
        <p id={`${name}-error`} className="mt-1.5 text-[13px] font-medium text-[#d2373c]">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function Honeypot({ dark }: { dark?: boolean } = {}) {
  return (
    <>
      <div aria-hidden className="absolute -start-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Website
          {/* Named so browsers are unlikely to autofill it; an autofilled trap would drop real messages. */}
          <input type="text" name="ac_hp" tabIndex={-1} autoComplete="off" data-lpignore="true" data-1p-ignore="true" />
        </label>
      </div>
      <HumanCheck dark={dark} />
    </>
  );
}

export function PhoneInput({ error, dark, required }: { error?: string; dark?: boolean; required?: boolean }) {
  return <PhoneField error={error} dark={dark} required={required} insideField />;
}

const countryNames = countries.map((c) => c.name);

export function CountrySelect({ dark, defaultValue = "United Kingdom" }: { dark?: boolean; defaultValue?: string }) {
  const t = useT();
  return <SelectField name="country" options={asOptions(countryNames, t)} defaultValue={defaultValue} dark={dark} />;
}

export function Check({
  name,
  children,
  error,
  dark,
  required,
}: {
  name: string;
  children: ReactNode;
  error?: string;
  dark?: boolean;
  required?: boolean;
}) {
  return (
    <div>
      <label className="flex cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          name={name}
          id={name}
          aria-invalid={!!error}
          required={required}
          className="peer sr-only"
        />
        <span
          aria-hidden
          className={cx(
            "mt-0.5 inline-flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-[7px] border-[1.5px] text-transparent transition peer-checked:border-lime-500 peer-checked:bg-lime-500 peer-checked:text-navy-900 peer-focus-visible:ring-4 peer-focus-visible:ring-lime-400/50",
            dark ? "border-white/40" : "border-navy-800/30 bg-white",
            error && "border-[#d2373c]",
          )}
        >
          <Icon name="tick" size={15} strokeWidth={2.4} />
        </span>
        <span className={cx("text-[14px] leading-relaxed", dark ? "text-white/80" : "text-navy-900/75")}>{children}</span>
      </label>
      {error ? <p className="mt-1.5 ps-9 text-[13px] font-medium text-[#d2373c]">{error}</p> : null}
    </div>
  );
}

export function PrivacyCheck({ error, dark }: { error?: string; dark?: boolean }) {
  return (
    <Check name="privacy" error={error} dark={dark}>
      <PrivacyText dark={dark} /> <span className="text-lime-600">*</span>
    </Check>
  );
}

export function SubmitButton({ state, children, tone = "navy" }: { state: SubmitState; children: ReactNode; tone?: "navy" | "lime" }) {
  const sending = state.status === "sending";
  return (
    <LiquidButton
      type="submit"
      disabled={sending}
      size="lg"
      variant={tone}
      iconClassName={tone === "navy" ? "text-lime-400" : undefined}
      iconNode={sending ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" /> : undefined}
    >
      {sending ? <SendingText /> : children}
    </LiquidButton>
  );
}

export function FormStatus({ state, dark }: { state: SubmitState; dark?: boolean }) {
  if (state.status !== "error") return null;
  return (
    <p role="alert" className={cx("rounded-2xl px-4 py-3 text-[14px] font-medium", dark ? "bg-[#d2373c]/20 text-white" : "bg-[#d2373c]/10 text-[#a3242a]")}>
      {state.message}
    </p>
  );
}

export function Success({ state, onReset, dark, children }: { state: Extract<SubmitState, { status: "done" }>; onReset: () => void; dark?: boolean; children?: ReactNode }) {
  const t = useFormText();
  return (
    <div role="status" className={cx("rounded-[1.5rem] p-7 sm:p-9", dark ? "bg-white/8 text-white" : "bg-white text-navy-900")}>
      <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-lime-500 text-navy-900">
        <Icon name="heartCheck" size={26} />
      </span>
      <h3 className="mt-5 text-[26px] font-medium">{t.common.successTitle}</h3>
      <p className={cx("mt-3 max-w-xl leading-relaxed", dark ? "text-white/75" : "text-navy-900/70")}>{state.message}</p>
      {state.note ? <p className={cx("mt-3 max-w-xl text-[14px] leading-relaxed", dark ? "text-white/70" : "text-navy-900/65")}>{state.note}</p> : null}
      <p className={cx("mt-4 text-[14px]", dark ? "text-white/60" : "text-navy-900/65")}>
        {t.common.referenceLabel} <strong className={dark ? "text-lime-400" : "text-navy-800"}>{state.ref}</strong>
      </p>
      {children}
      <button type="button" onClick={onReset} className={cx("mt-6 text-[14px] font-semibold underline underline-offset-4", dark ? "text-lime-400" : "text-navy-800")}>
        {t.common.sendAnother}
      </button>
    </div>
  );
}

function OptionalTag({ dark }: { dark?: boolean }) {
  const t = useFormText();
  return <span className={cx("font-normal", dark ? "text-white/50" : "text-navy-900/65")}> {t.common.optional}</span>;
}

function SendingText() {
  return <>{useFormText().common.sending}</>;
}

function PrivacyText({ dark }: { dark?: boolean }) {
  const t = useFormText();
  return <Rich newTab text={t.common.privacy} linkClassName={cx("font-semibold underline underline-offset-2", dark ? "text-lime-400" : "text-navy-800")} />;
}
