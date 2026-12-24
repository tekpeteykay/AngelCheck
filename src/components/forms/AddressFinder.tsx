"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Icon } from "../Icon";
import { useT } from "../Language";
import { cx } from "../ui";

export type AddressText = {
  addressSearchLabel: string;
  addressSearchPlaceholder: string;
  addressSearchHint: string;
  addressSearching: string;
  addressNoResults: string;
  addressManual: string;
  addressSearchAgain: string;
  addressUnavailable: string;
};

type Hit = { id: string; text: string };

/**
 * Type-ahead UK address search. Picking a result fills the address, town and postcode boxes.
 * Keyboard: arrow keys move through results, Enter picks, Escape closes.
 */
export function AddressFinder({
  text,
  onPick,
  onManual,
  invalid,
}: {
  text: AddressText;
  onPick: (a: { line1: string; town: string; postcode: string }) => void;
  onManual: () => void;
  invalid?: boolean;
}) {
  const t = useT();
  const id = useId();
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [state, setState] = useState<"idle" | "loading" | "empty" | "error">("idle");
  const seq = useRef(0);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 3) return;
    const n = ++seq.current;
    const t = setTimeout(async () => {
      setState("loading");
      try {
        const r = await fetch(`/api/address/search?q=${encodeURIComponent(term)}`);
        const j = await r.json();
        if (n !== seq.current) return;
        if (!r.ok) throw new Error(j.error || "failed");
        setHits(j.hits ?? []);
        setActive(-1);
        setOpen(true);
        setState(j.hits?.length ? "idle" : "empty");
      } catch {
        if (n === seq.current) {
          setState("error");
          setOpen(true);
        }
      }
    }, 280);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  async function pick(h: Hit) {
    setOpen(false);
    setQ(h.text);
    setState("loading");
    try {
      const r = await fetch(`/api/address/${encodeURIComponent(h.id)}`);
      if (!r.ok) throw new Error();
      onPick(await r.json());
      setState("idle");
    } catch {
      setState("error");
      setOpen(true);
    }
  }

  const listId = `${id}-list`;
  const showList = open && q.trim().length >= 3;
  return (
    <div ref={box} className="relative">
      <label htmlFor={`${id}-input`} className="mb-2 block text-[13.5px] font-semibold text-navy-900">
        {text.addressSearchLabel}
        <span className="text-lime-600"> *</span>
      </label>
      <div className="relative">
        <span className="pointer-events-none absolute start-4 top-1/2 -translate-y-1/2 text-navy-900/50">
          <Icon name="search" size={18} />
        </span>
        <input
          id={`${id}-input`}
          type="text"
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? `${id}-opt-${active}` : undefined}
          aria-invalid={invalid}
          autoComplete="off"
          enterKeyHint="search"
          value={q}
          placeholder={text.addressSearchPlaceholder}
          onChange={(e) => {
            setQ(e.target.value);
            if (e.target.value.trim().length < 3) {
              setOpen(false);
              setState("idle");
            }
          }}
          onFocus={() => hits.length && setOpen(true)}
          onKeyDown={(e) => {
            if (!showList || !hits.length) return;
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((a) => Math.min(hits.length - 1, a + 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => Math.max(0, a - 1));
            } else if (e.key === "Enter" && active >= 0) {
              e.preventDefault();
              pick(hits[active]);
            } else if (e.key === "Escape") setOpen(false);
          }}
          className="field !ps-11"
        />
        {state === "loading" ? <span className="absolute end-4 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin rounded-full border-2 border-navy-900/20 border-t-navy-800" aria-hidden /> : null}
      {showList ? (
          <ul id={listId} role="listbox" aria-label={text.addressSearchLabel} className="absolute inset-x-0 top-full z-30 mt-1.5 max-h-80 overflow-auto rounded-2xl border border-navy-900/10 bg-white p-1.5 shadow-[0_20px_50px_-20px_rgba(8,21,64,0.45)]">
            {state === "error" || state === "empty" ? (
              <li className="px-3 py-3 text-[14px] text-navy-900/75">{state === "error" ? text.addressUnavailable : text.addressNoResults}</li>
            ) : null}
            {state !== "error"
              ? hits.map((h, n) => (
                  <li
                    key={h.id}
                    id={`${id}-opt-${n}`}
                    role="option"
                    aria-selected={n === active}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pick(h)}
                    onMouseEnter={() => setActive(n)}
                    className={cx("flex cursor-pointer items-start gap-2.5 rounded-xl px-3 py-2.5 text-[14.5px] text-navy-900", n === active ? "bg-lime-500/20" : "hover:bg-mist")}
                  >
                    <span className="mt-0.5 shrink-0 text-navy-800/70"><Icon name="pin" size={16} /></span>
                    <span>{h.text}</span>
                  </li>
                ))
              : null}
            <li role="presentation" className="border-t border-navy-900/8 mt-1 pt-1">
              <button type="button" onClick={() => { setOpen(false); onManual(); }} className="w-full cursor-pointer rounded-xl px-3 py-2.5 text-start text-[14px] font-semibold text-navy-800 underline hover:bg-mist">
                {text.addressManual}
              </button>
            </li>
          </ul>
        ) : null}
      </div>
      <p className="mt-1.5 text-[12.5px] text-navy-900/65">{text.addressSearchHint}</p>
      <p className="sr-only" role="status" aria-live="polite">
        {state === "loading" ? text.addressSearching : showList && hits.length ? t("{count} addresses found", { count: hits.length }) : state === "empty" ? text.addressNoResults : ""}
      </p>
      <button type="button" onClick={onManual} className="mt-2 cursor-pointer text-[13.5px] font-semibold text-navy-800 underline">
        {text.addressManual}
      </button>
    </div>
  );
}
