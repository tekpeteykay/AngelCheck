"use client";

import { useEffect, useId, useRef, useState } from "react";
import { AsYouType, getExampleNumber, isValidPhoneNumber, parsePhoneNumberWithError, validatePhoneNumberLength, type CountryCode } from "libphonenumber-js";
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
 * number is real for that country. A hidden input named "phone" carries +44… to the server.
 */
export function PhoneField({
  id = "phone",
  error,
  dark,
  required,
  defaultCountry = "GB",
  insideField = false,
}: {
  /** True when a <Field> wrapper already prints the server error below. */
  insideField?: boolean;
  id?: string;
  error?: string;
  dark?: boolean;
  required?: boolean;
  defaultCountry?: string;
}) {
  const t = useT();
  const savedCode = useSavedValue("phone_country");
  const savedPhone = useSavedValue("phone");
  const [code, setCode] = useState(savedCode || defaultCountry);
  const [text, setText] = useState(() => localNumber(savedPhone, savedCode));
  const [touched, setTouched] = useState(false);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const wrap = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const listId = useId();

  const country = dialCountries.find((c) => c.code === code) ?? dialCountries[0];
  const cc = country.code as CountryCode;
  const digits = text.replace(/\D/g, "");

  const placeholder = exampleNumber(cc) || t("Phone number");

  const valid = digits.length > 0 && safeValid(digits, cc);
  const e164 = valid ? toE164(digits, cc) : digits ? `${country.dial}${digits.replace(/^0/, "")}` : "";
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

  function onType(value: string) {
    let next = value.replace(/[^\d\s()-]/g, "");
    const d = next.replace(/\D/g, "");
    if (d && safeLength(d, cc) === "TOO_LONG") return; // block extra digits
    next = d ? new AsYouType(cc).input(d) : "";
    setText(next);
  }

  function pick(c: string) {
    setCode(c);
    setOpen(false);
    setQuery("");
    const d = text.replace(/\D/g, "");
    setText(d ? new AsYouType(c as CountryCode).input(d) : "");
    requestAnimationFrame(() => input.current?.focus());
  }

  const filtered = dialCountries.filter((c) => {
    const q = query.trim().toLowerCase();
    return !q || `${c.name} ${t(c.name)}`.toLowerCase().includes(q) || c.dial.includes(q.replace(/^\+?/, "+")) || c.code.toLowerCase() === q;
  });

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
          autoComplete="tel-national"
          placeholder={placeholder}
          value={text}
          onChange={(e) => onType(e.target.value)}
          onBlur={() => setTouched(true)}
          aria-invalid={!!shownError}
          aria-describedby={shownError ? `${id}-error` : undefined}
          className={cx("field min-w-0 flex-1", dark && "field-dark", valid && "!border-lime-600")}
        />
      </div>
      <input type="hidden" name="phone" value={e164} />
      <input type="hidden" name="phone_country" value={country.code} />

      {shownError && !(error && insideField) ? (
        <p id={`${id}-error`} className="mt-1.5 text-[13px] font-medium text-[#d2373c]">
          {localError || error}
        </p>
      ) : null}

      {open ? (
        <div className={cx("field-menu absolute start-0 top-[calc(100%+8px)] z-40 w-[min(100%,340px)]", dark && "field-menu-dark")}>
          <div className={cx("border-b p-2", dark ? "border-white/15" : "border-mist-200")}>
            <input
              autoFocus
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
          <ul id={listId} role="listbox" aria-label={t("Country codes")} className="max-h-64 overflow-y-auto p-1.5">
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
        </div>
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
/** "+447400123456" as people type it at home: "07400 123456". Half-typed numbers come back too. */
function localNumber(saved?: string, code?: string) {
  const c = dialCountries.find((x) => x.code === code);
  if (!saved || !c) return "";
  try {
    return parsePhoneNumberWithError(saved).formatNational();
  } catch {
    return new AsYouType(c.code as CountryCode).input(saved.startsWith(c.dial) ? saved.slice(c.dial.length) : saved);
  }
}
