"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { cx } from "../ui";
import { AppIcon } from "./AppIcon";

const WIDE = 84; // how far a row slides to uncover its button
const HOLD = 500;

/**
 * A row that slides aside to uncover a round red bin, as in the phone's own messages.
 * Swiping, or pressing and holding, only shows the bin. Nothing happens until it is tapped.
 * One row is open at a time: `open` is that row's id, kept by the list.
 */
export function SwipeRow({ id, open, setOpen, label, onBin, onTap, className, children }: { id: string; open: string; setOpen: (id: string) => void; label: string; onBin: () => void; onTap: () => void; className?: string; children: ReactNode }) {
  const row = useRef<HTMLDivElement>(null);
  const press = useRef<{ x: number; y: number; at: number; from: number; dx: number; sliding: boolean; hold: ReturnType<typeof setTimeout> } | null>(null);
  /** Lifting the finger after a swipe or a hold also counts as a tap, which must not choose the row. */
  const skip = useRef(false);
  const isOpen = open === id;

  /** `by` is how far towards the start of the line, so it works in Arabic too. */
  const place = (by: number, moving: boolean) => {
    const el = row.current;
    if (!el) return;
    el.toggleAttribute("data-moving", moving);
    const rtl = getComputedStyle(el).direction === "rtl";
    el.style.setProperty("--slide", `${rtl ? by : -by}px`);
    el.style.setProperty("--shown", String(Math.min(1, Math.max(0, by / WIDE))));
  };
  const settle = (show: boolean) => {
    place(show ? WIDE : 0, false);
    if (show !== isOpen) setOpen(show ? id : "");
  };
  const letGo = () => {
    if (press.current) clearTimeout(press.current.hold);
    press.current = null;
  };

  useEffect(() => {
    place(isOpen ? WIDE : 0, false);
    if (!isOpen) return;
    const away = (e: PointerEvent) => { if (!row.current?.contains(e.target as Node) && !(e.target as Element).closest?.("dialog")) setOpen(""); };
    window.addEventListener("pointerdown", away);
    return () => window.removeEventListener("pointerdown", away);
  }, [isOpen, setOpen]);
  useEffect(() => letGo, []);

  const end = (cancelled: boolean) => {
    const p = press.current;
    letGo();
    setTimeout(() => { skip.current = false; }, 400);
    if (!p?.sliding) return;
    const flick = p.dx / Math.max(1, performance.now() - p.at);
    settle(cancelled ? isOpen : Math.abs(flick) > 0.45 ? flick > 0 : p.from + p.dx > WIDE / 2);
  };

  return (
    <div ref={row} className="cx-swipe">
      <button type="button" aria-label={label} onClick={onBin} onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) settle(true); }} className="cx-bin"><AppIcon name="bin" size={25} /></button>
      <div
        className="cx-slide"
        onPointerDown={(e) => {
          letGo();
          skip.current = !!open && !isOpen; // another row is open: this touch only closes it
          if (e.button !== 0 || !e.isPrimary || skip.current) return;
          press.current = {
            x: e.clientX, y: e.clientY, at: performance.now(), from: isOpen ? WIDE : 0, dx: 0, sliding: false,
            hold: setTimeout(() => { letGo(); skip.current = true; navigator.vibrate?.(12); settle(true); }, HOLD),
          };
        }}
        onPointerMove={(e) => {
          const p = press.current;
          if (!p) return;
          const x = e.clientX - p.x;
          const y = e.clientY - p.y;
          if (!p.sliding) {
            if (Math.hypot(x, y) < 8) return;
            if (Math.abs(x) <= Math.abs(y)) return letGo(); // scrolling the page
            clearTimeout(p.hold);
            p.sliding = skip.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
          }
          p.dx = getComputedStyle(e.currentTarget).direction === "rtl" ? x : -x;
          const by = p.from + p.dx;
          place(by < 0 ? by / 8 : by > WIDE ? WIDE + (by - WIDE) / 4 : by, true);
        }}
        onPointerUp={() => end(false)}
        onPointerCancel={() => end(true)}
        onContextMenu={(e) => { e.preventDefault(); if (press.current) skip.current = true; letGo(); settle(true); }}
      >
        <button
          type="button"
          onClick={() => {
            if (skip.current) skip.current = false;
            else if (isOpen) settle(false);
            else onTap();
          }}
          className={cx("w-full", className)}
        >
          {children}
        </button>
      </div>
    </div>
  );
}
