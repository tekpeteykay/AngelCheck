"use client";

import { useState, type InputHTMLAttributes } from "react";

/** Password box with an eye button to show or hide what was typed. */
export function PasswordInput({ className = "", wrapClassName = "", ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & { wrapClassName?: string }) {
  const [show, setShow] = useState(false);
  return (
    <span className={`relative block ${wrapClassName}`}>
      <input {...props} type={show ? "text" : "password"} className={`${className} !pr-12`} />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        aria-label={show ? "Hide password" : "Show password"}
        aria-pressed={show}
        title={show ? "Hide password" : "Show password"}
        className="absolute right-1.5 top-1/2 grid h-9 w-9 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-navy-900/60 hover:bg-mist hover:text-navy-900"
      >
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M2.5 12c2.2-4.1 5.6-6.5 9.5-6.5s7.3 2.4 9.5 6.5c-2.2 4.1-5.6 6.5-9.5 6.5S4.7 16.1 2.5 12Z" />
          <circle cx="12" cy="12" r="3.2" />
          {show ? null : <path d="M4 20 20 4" />}
        </svg>
      </button>
    </span>
  );
}
