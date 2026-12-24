"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import type { T } from "@/lib/i18n/translate";
import { cx } from "../ui";
import { useSavedValue } from "./useTalk";

export type SelectOption = { value: string; label: string };

/**
 * Dropdown whose open list looks like the input boxes. Browsers draw the list of a normal
 * <select> themselves (white, with the box's text colour), which was unreadable on navy forms.
 * Keyboard works like a native one: arrows, Home/End, Enter/Space, Escape and typing a name.
 * A hidden input named `name` carries the value to the server.
 */
export function SelectField({
  id,
  name,
  options,
  defaultValue = "",
  placeholder = "",
  dark,
  invalid,
}: {
  id?: string;
  name: string;
  options: SelectOption[];
  defaultValue?: string;
  /** Shown while nothing is chosen. */
  placeholder?: string;
  dark?: boolean;
  invalid?: boolean;
}) {
  const uid = useId();
  const buttonId = id ?? name;
  const listId = `${uid}-list`;
  const saved = useSavedValue(name);
  const [value, setValue] = useState(options.some((o) => o.value === saved) ? saved! : defaultValue);
  const [open, setOpen] = useState(false);
  const [up, setUp] = useState(false);
  const [active, setActive] = useState(0);
  const wrap = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const typed = useRef({ text: "", at: 0 });

  const selected = options.findIndex((o) => o.value === value);
  const label = selected >= 0 ? options[selected].label : placeholder;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  // Keep the highlighted row in view without moving the page.
  useLayoutEffect(() => {
    const ul = list.current;
    const li = ul?.children[active] as HTMLElement | undefined;
    if (!open || !ul || !li) return;
    if (li.offsetTop < ul.scrollTop) ul.scrollTop = li.offsetTop;
    else if (li.offsetTop + li.offsetHeight > ul.scrollTop + ul.clientHeight) ul.scrollTop = li.offsetTop + li.offsetHeight - ul.clientHeight;
  }, [open, active]);

  function show() {
    const r = wrap.current?.getBoundingClientRect();
    if (r) {
      const needed = Math.min(options.length * 46 + 12, 288) + 8;
      const below = window.innerHeight - r.bottom;
      setUp(below < needed && r.top > below);
    }
    setActive(Math.max(0, selected));
    setOpen(true);
  }

  function pick(i: number) {
    if (options[i]) setValue(options[i].value);
    setOpen(false);
  }

  function onKeyDown(e: KeyboardEvent) {
    const last = options.length - 1;
    if (e.key === "Tab") {
      if (open) pick(active);
      return;
    }
    if (e.key === "Escape") {
      if (open) e.preventDefault();
      setOpen(false);
      return;
    }
    const typing = Date.now() - typed.current.at < 700;
    if (e.key === "Enter" || (e.key === " " && !typing)) {
      e.preventDefault();
      if (open) pick(active);
      else show();
      return;
    }
    const moves: Record<string, number> = { ArrowDown: active + 1, ArrowUp: active - 1, Home: 0, End: last };
    if (e.key in moves) {
      e.preventDefault();
      if (open) setActive(Math.min(last, Math.max(0, moves[e.key])));
      else show();
      return;
    }
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      const text = (typing ? typed.current.text : "") + e.key.toLowerCase();
      typed.current = { text, at: Date.now() };
      const hit = options.findIndex((o) => o.label.toLowerCase().startsWith(text));
      if (!open) show();
      if (hit >= 0) setActive(hit);
    }
  }

  return (
    <div ref={wrap} className="relative">
      <button
        type="button"
        id={buttonId}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open ? `${uid}-${active}` : undefined}
        aria-invalid={invalid}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={onKeyDown}
        onBlur={() => setOpen(false)}
        className={cx("field flex items-center gap-3 text-start", dark && "field-dark")}
      >
        <span className="min-w-0 flex-1 truncate">{label || "\u00a0"}</span>
        <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden className={cx("shrink-0 transition-transform", open && "rotate-180")}>
          <path d="M2.5 5.2c1.6 1.9 3 3.1 4.5 3.1s2.9-1.2 4.5-3.1" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      </button>
      <input type="hidden" name={name} value={value} />
      {open ? (
        <div className={cx("field-menu absolute inset-x-0 z-40", up ? "bottom-[calc(100%+8px)]" : "top-[calc(100%+8px)]", dark && "field-menu-dark")}>
          <ul ref={list} id={listId} role="listbox" aria-labelledby={buttonId} className="relative max-h-72 overflow-y-auto p-1.5">
            {options.map((o, i) => (
              <li
                key={o.value}
                id={`${uid}-${i}`}
                role="option"
                aria-selected={i === selected}
                data-active={i === active || undefined}
                className="field-option"
                // Keeps focus on the box, so the list isn't closed by blur before the click lands.
                onMouseDown={(e) => e.preventDefault()}
                onPointerMove={() => setActive(i)}
                onClick={() => pick(i)}
              >
                {o.label}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

/** Plain list of words → options whose value is the word itself. Visitors see it in their language; the team always gets it in English. */
export const asOptions = (words: string[], t: T): SelectOption[] => words.map((w) => ({ value: w, label: t(w) }));
