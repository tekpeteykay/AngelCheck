"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { cx } from "../ui";

/**
 * Free UK postcode lookup with postcodes.io (no key, no cost, open government data).
 * As someone types a postcode, matching postcodes drop down. Choosing one (or typing a full,
 * valid postcode) looks up its town and county so those boxes fill themselves.
 * The house number and street are typed by the customer.
 */
const API = "https://api.postcodes.io/postcodes";
const FULL = /^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/i;

export type PostcodeInfo = { postcode: string; town: string; county: string; postTown: string };

/** The website's own look. The app passes its colours and sizes instead (see PostcodeBox). */
const site = {
  input: "field uppercase",
  list: "absolute inset-x-0 z-30 mt-1.5 max-h-72 overflow-auto rounded-2xl border border-navy-900/10 bg-white p-1.5 shadow-[0_20px_50px_-20px_rgba(8,21,64,0.45)]",
  option: "cursor-pointer rounded-xl px-3 py-2.5 text-[15px] font-medium text-navy-900",
  active: "bg-lime-500/20",
  idle: "hover:bg-mist",
  missing: "mt-1.5 text-[13px] font-medium text-[#d2373c]",
};

export function PostcodeLookup({
  value,
  onChange,
  onFound,
  hint,
  notFound,
  invalid,
  label,
  below,
  inputId,
  autoComplete = "postal-code",
  limit = 8,
  look = site,
  raise,
}: {
  value: string;
  onChange: (v: string) => void;
  onFound: (info: PostcodeInfo) => void;
  hint?: string;
  notFound: string;
  invalid?: boolean;
  label: ReactNode;
  below?: ReactNode;
  inputId?: string;
  autoComplete?: string;
  /** How many postcodes to offer. The service allows up to 100. */
  limit?: number;
  look?: typeof site;
  /** Bring the box to the top of the screen when the list opens, so a phone's keyboard doesn't hide it. */
  raise?: boolean;
}) {
  const id = useId();
  const boxId = inputId ?? `${id}-pc`;
  const [hits, setHits] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [missing, setMissing] = useState(false);
  const typed = useRef(false);
  const lastLooked = useRef("");
  const box = useRef<HTMLDivElement>(null);

  // Suggestions while typing.
  useEffect(() => {
    const q = value.trim();
    if (!typed.current || q.length < 2 || FULL.test(q)) return;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`${API}/${encodeURIComponent(q)}/autocomplete?limit=${limit}`, { signal: ctrl.signal });
        const j = await r.json();
        setHits(Array.isArray(j.result) ? j.result : []);
        setActive(-1);
        setOpen(true);
      } catch {
        /* offline or blocked: the box still works as a plain postcode field */
      }
    }, 220);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [value, limit]);

  // Once a full postcode is there, look up its town and county.
  useEffect(() => {
    const q = value.trim().toUpperCase();
    if (!FULL.test(q) || q.replace(/\s/g, "") === lastLooked.current) return;
    lastLooked.current = q.replace(/\s/g, "");
    const ctrl = new AbortController();
    (async () => {
      try {
        const r = await fetch(`${API}/${encodeURIComponent(q)}`, { signal: ctrl.signal });
        if (r.status === 404) {
          setMissing(true);
          return;
        }
        const j = await r.json();
        const p = j.result;
        if (!p) return;
        setMissing(false);
        setOpen(false);
        onFound({
          postcode: p.postcode,
          town: p.admin_district || p.parish || "",
          county: p.admin_county || (p.country === "England" ? p.region : p.country) || "",
          postTown: p.post_town || "",
        });
      } catch {
        /* lookup unavailable: nothing to fill, the customer types it */
      }
    })();
    return () => ctrl.abort();
  }, [value, onFound]);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const highlight = (n: number) => {
    setActive(n);
    document.getElementById(`${id}-opt-${n}`)?.scrollIntoView({ block: "nearest" });
  };
  const choose = (pc: string) => {
    typed.current = false;
    setOpen(false);
    onChange(pc);
  };
  const listId = `${id}-list`;
  const showList = open && hits.length > 0 && value.trim().length >= 2 && !FULL.test(value.trim());

  useEffect(() => {
    if (raise && showList) box.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [raise, showList]);

  return (
    <div ref={box} className={cx("relative", raise && "scroll-mt-6")}>
      <label htmlFor={boxId} className="block">
        {label}
      </label>
      <input
        id={boxId}
        name="postcode"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? `${id}-opt-${active}` : undefined}
        aria-invalid={invalid}
        autoComplete={autoComplete}
        autoCapitalize="characters"
        enterKeyHint="next"
        value={value}
        onChange={(e) => {
          typed.current = true;
          setMissing(false);
          onChange(e.target.value.toUpperCase());
        }}
        onKeyDown={(e) => {
          if (!showList) return;
          if (e.key === "ArrowDown") {
            e.preventDefault();
            highlight(Math.min(hits.length - 1, active + 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            highlight(Math.max(0, active - 1));
          } else if (e.key === "Enter" && active >= 0) {
            e.preventDefault();
            choose(hits[active]);
          } else if (e.key === "Escape") setOpen(false);
        }}
        className={look.input}
      />
      {showList ? (
        <ul id={listId} role="listbox" className={look.list}>
          {hits.map((h, n) => (
            <li
              key={h}
              id={`${id}-opt-${n}`}
              role="option"
              aria-selected={n === active}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(h)}
              onMouseEnter={() => setActive(n)}
              className={cx(look.option, n === active ? look.active : look.idle)}
            >
              {h}
            </li>
          ))}
        </ul>
      ) : null}
      {missing ? <p className={look.missing}>{notFound}</p> : below ?? (hint ? <p className="mt-1.5 text-[12.5px] text-navy-900/65">{hint}</p> : null)}
    </div>
  );
}
