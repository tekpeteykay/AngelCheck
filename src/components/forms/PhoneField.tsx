"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { AsYouType, getExampleNumber, isValidPhoneNumber, parsePhoneNumber, validatePhoneNumberLength, type CountryCode } from "libphonenumber-js";
import examples from "libphonenumber-js/mobile/examples";
import { countries } from "@/lib/countries";
import { useT } from "../Language";
import { Flag } from "./Flags";
import { cx } from "../ui";
import { useSavedValue } from "./useTalk";

const dialCountries = countries.filter((c) => c.dial);

function exampleNumber(cc: CountryCode) {
  try {
    return getExampleNumber(cc, examples)?.formatNational();
  } catch {
    return undefined;
  }
}

/**
 * Phone number with a flag + dial-code picker. The visible box only accepts digits and
 * formats them for the chosen country, stops at the longest valid length, and checks the
 * number is real for that country. A number typed or pasted with its own code (+233…) picks
 * the country itself. A hidden input, "phone" unless named otherwise, carries +44… to the server.
 */
export function PhoneField({
  name = "phone",
  id = name,
  value,
  onValue,
  error,
  dark,
  required,
  defaultCountry = "GB",
  insideField = false,
  autoComplete = "tel-national",
  autoFocus,
  labelledBy,
  menu,
}: {
  name?: string;
  /** The number already saved, however it was written. */
  value?: string;
  /** Told the number, as +44…, each time it changes. */
  onValue?: (phone: string) => void;
  autoComplete?: string;
  autoFocus?: boolean;
  labelledBy?: string;
  /** Shows the list of countries somewhere other than under the box. The app uses a panel. */
  menu?: (open: boolean, close: () => void, list: ReactNode) => ReactNode;
  /** True when a <Field> wrapper already prints the server error below. */
  insideField?: boolean;
  id?: string;
  error?: string;
  dark?: boolean;
  required?: boolean;
  defaultCountry?: string;
}) {
  const t = useT();
  const savedCode = useSavedValue(`${name}_country`);
  const savedPhone = useSavedValue(name);
  const [first] = useState(() => savedNumber(savedPhone ?? value ?? "", savedCode || defaultCountry));
  const [code, setCode] = useState(first.code);
  const [text, setText] = useState(first.text);
  const [touched, setTouched] = useState(!!first.text); // a number that was already wrong says so straight away
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const wrap = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const listId = useId();

  const country = dialCountries.find((c) => c.code === code) ?? dialCountries[0];
  const cc = country.code as CountryCode;
  const digits = text.replace(/\D/g, "");

  const placeholder = exampleNumber(cc) || t("Phone number");

  const valid = digits.length > 0 && !hasCode(text) && safeValid(digits, cc);
  const e164 = fullNumber(text, cc, country.dial);
  const localError = touched && digits && !valid ? t("That isn’t a valid number for {country}. Check the number of digits.", { country: t(country.name) }) : touched && required && !digits ? t("Please enter a phone number.") : "";
  const shownError = error || localError;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // Pressing Next or Save counts as finishing with the box, even if the cursor is still in it.
  useEffect(() => {
    const form = input.current?.form;
    const onSubmit = () => setTouched(true);
    form?.addEventListener("submit", onSubmit);
    return () => form?.removeEventListener("submit", onSubmit);
  }, []);

  function show(nextText: string, nextCode: string) {
    setText(nextText);
    setCode(nextCode);
    const c = dialCountries.find((x) => x.code === nextCode) ?? dialCountries[0];
    onValue?.(fullNumber(nextText, c.code as CountryCode, c.dial));
  }

  function onType(typed: string) {
    if (hasCode(typed)) {
      if (typed.length > text.length && typed.replace(/\D/g, "").length === 18) return; // longer than any number in the world
      const next = splitNumber(typed.replace(/[^\d+\s()-]/g, ""), code);
      return show(next.text, next.code);
    }
    const d = typed.replace(/\D/g, "");
    // Block one digit too many. A longer paste is shown with a message, and a number that's already too long can be shortened.
    if (d.length === digits.length + 1 && safeLength(d, cc) === "TOO_LONG") return;
    show(d ? new AsYouType(cc).input(d) : "", code);
  }

  function pick(c: string) {
    setOpen(false);
    setQuery("");
    const d = (hasCode(text) ? text.replace(/^\s*(\+|00)/, "+").replace(country.dial, "") : text).replace(/\D/g, "");
    show(d ? new AsYouType(c as CountryCode).input(d) : "", c);
    requestAnimationFrame(() => input.current?.focus());
  }

  const filtered = dialCountries.filter((c) => {
    const q = query.trim().toLowerCase();
    return !q || `${c.name} ${t(c.name)}`.toLowerCase().includes(q) || c.dial.includes(q.replace(/^\+?/, "+")) || c.code.toLowerCase() === q;
  });

  const list = (
    <>
      <div className={menu ? "pb-3" : cx("border-b p-2", dark ? "border-white/15" : "border-mist-200")}>
        <input
          autoFocus={!menu}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("Search country or code")}
          aria-label={t("Search country or code")}
          className={cx("field !rounded-xl !py-2.5", dark && "field-dark")}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              if (filtered[0]) pick(filtered[0].code);
            }
          }}
        />
      </div>
      <ul id={listId} role="listbox" aria-label={t("Country codes")} className={menu ? "h-[52svh] overflow-y-auto" : "max-h-64 overflow-y-auto p-1.5"}>
        {filtered.map((c) => (
          <li key={c.code} role="option" aria-selected={c.code === code}>
            <button
              type="button"
              data-selected={c.code === code || undefined}
              onClick={() => pick(c.code)}
              className="field-option flex w-full items-center gap-3 text-start"
            >
              <Flag code={c.code} className="h-[15px] w-[22px] shrink-0" />
              <span className="flex-1 truncate">{t(c.name)}</span>
              <span dir="ltr" className="tabular-nums opacity-75">{c.dial}</span>
            </button>
          </li>
        ))}
        {filtered.length === 0 ? <li className="px-4 py-3 text-[14px] opacity-75">{t("No match")}</li> : null}
      </ul>
    </>
  );

  return (
    <div ref={wrap} className="relative">
      {/* Phone numbers read left to right in every language */}
      <div className="flex gap-2" dir="ltr">
        <button
          type="button"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={listId}
          aria-label={t("Country code: {country}. Change", { country: `${t(country.name)} ${country.dial}` })}
          onClick={() => setOpen((o) => !o)}
          className={cx("field !w-auto shrink-0 flex items-center gap-2 !pe-3", dark && "field-dark")}
        >
          <Flag code={country.code} className="h-[15px] w-[22px]" />
          <span className="tabular-nums">{country.dial}</span>
          <svg width="12" height="12" viewBox="0 0 14 14" aria-hidden className={cx("transition-transform", open && "rotate-180")}>
            <path d="M2.5 5.2c1.6 1.9 3 3.1 4.5 3.1s2.9-1.2 4.5-3.1" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </button>
        <input
          ref={input}
          id={id}
          type="tel"
          inputMode="tel"
          autoComplete={autoComplete}
          autoFocus={autoFocus}
          aria-labelledby={labelledBy}
          placeholder={placeholder}
          value={text}
          onChange={(e) => onType(e.target.value)}
          onBlur={() => setTouched(true)}
          aria-invalid={!!shownError}
          aria-describedby={shownError ? `${id}-error` : undefined}
          className={cx("field min-w-0 flex-1", dark && "field-dark", valid && "!border-lime-600")}
        />
      </div>
      <input type="hidden" name={name} value={e164} />
      <input type="hidden" name={`${name}_country`} value={country.code} />

      {shownError && !(error && insideField) ? (
        <p id={`${id}-error`} className="field-error mt-1.5 text-[13px] font-medium text-[#d2373c]">
          {localError || error}
        </p>
      ) : null}

      {menu ? menu(open, () => setOpen(false), list) : open ? (
        <div className={cx("field-menu absolute start-0 top-[calc(100%+8px)] z-40 w-[min(100%,340px)]", dark && "field-menu-dark")}>{list}</div>
      ) : null}
    </div>
  );
}

function safeValid(d: string, cc: CountryCode) {
  try {
    return isValidPhoneNumber(d, cc);
  } catch {
    return false;
  }
}
function safeLength(d: string, cc: CountryCode) {
  try {
    return validatePhoneNumberLength(d, cc);
  } catch {
    return undefined;
  }
}
function toE164(d: string, cc: CountryCode) {
  const t = new AsYouType(cc);
  t.input(d);
  return t.getNumber()?.number ?? d;
}
/** Typed with its country code in front: "+44 7400…" or "0044 7400…". */
const hasCode = (s: string) => /^\s*(\+|00)/.test(s);

/** What the server gets: "+447400123456", or the digits so far when it isn't a real number yet. */
function fullNumber(text: string, cc: CountryCode, dial: string) {
  const d = text.replace(/\D/g, "");
  if (!d) return "";
  if (hasCode(text)) return `+${d.replace(/^00/, "")}`;
  return safeValid(d, cc) ? toE164(d, cc) : `${dial}${d.replace(/^0/, "")}`;
}

/**
 * Splits a number into its country and what people type at home: "+447400123456" is GB and "07400 123456".
 * A half-typed one with a code keeps the code in the box until the number is whole.
 */
function splitNumber(number: string, code: string): { code: string; text: string } {
  const d = number.replace(/\D/g, "");
  if (!d) return { code, text: hasCode(number) ? number.trim() : "" };
  if (!hasCode(number)) return { code, text: new AsYouType(code as CountryCode).input(d) };
  const plus = `+${number.trim().startsWith("+") ? d : d.slice(2)}`;
  const home = dialCountries.find((c) => c.code === code && plus.startsWith(c.dial)) ?? dialCountries.filter((c) => plus.startsWith(c.dial)).sort((a, b) => b.dial.length - a.dial.length)[0];
  try {
    const p = parsePhoneNumber(plus);
    if (p.isValid()) return { code: dialCountries.find((c) => c.code === p.country)?.code ?? home?.code ?? code, text: p.formatNational() };
  } catch {}
  return { code: home?.code ?? code, text: number.trim().startsWith("+") ? new AsYouType().input(plus) : number.trim() };
}

/** A number from before, for the box: the code always goes in the picker, even when the number isn't whole or real. */
function savedNumber(number: string, code: string) {
  const s = splitNumber(number, code);
  const dial = dialCountries.find((c) => c.code === s.code)?.dial;
  if (!dial || !hasCode(s.text)) return s;
  const plus = `+${s.text.replace(/\D/g, "").replace(/^00/, "")}`;
  if (!plus.startsWith(dial)) return s;
  const d = plus.slice(dial.length);
  return { code: s.code, text: d ? new AsYouType(s.code as CountryCode).input(s.code === "GB" && !d.startsWith("0") ? `0${d}` : d) : "" };
}
