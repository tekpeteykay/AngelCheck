"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { cx } from "../ui";
import { useT } from "../Language";
import { AppIcon } from "./AppIcon";
import { buzz } from "./buzz";
import { Spinner } from "./client";

const FAR = 0.82; // let go past this much of the way, and it counts

/**
 * A glass handle that is slid across, for steps nobody should take by accident. The line of words under it does the
 * same with a plain tap, for anyone who finds sliding hard. The movement is in connect.css, under .cx-slider.
 */
export function SlideButton({ label, run, busy, guide }: { label: string; run: () => void; busy?: boolean; guide?: string }) {
  const t = useT();
  const track = useRef<HTMLDivElement>(null);
  const press = useRef<{ x: number; room: number; dir: number; by: number } | null>(null);
  const [done, setDone] = useState(false);

  const place = (by: number, room: number) => {
    track.current?.style.setProperty("--x", `${by}px`);
    track.current?.style.setProperty("--far", String(room ? by / room : 0));
  };
  const room = () => track.current!.clientWidth - track.current!.querySelector("button")!.offsetWidth - 12;
  const go = () => {
    if (busy || done) return;
    place(room(), room());
    setDone(true);
    run();
  };
  // Back to the start once it is dealt with: a panel has opened, or it didn't work and can be tried again.
  useEffect(() => {
    if (!done || busy) return;
    const timer = setTimeout(() => { place(0, 0); setDone(false); }, 900);
    return () => clearTimeout(timer);
  }, [done, busy]);

  /** A tap doesn't do it, so the handle gives a little hop to show the way. */
  const hint = () => {
    const el = track.current!;
    el.removeAttribute("data-hint");
    void el.offsetWidth; // so that it can play again
    el.setAttribute("data-hint", "");
  };
  const down = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 || !e.isPrimary || busy || done) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    track.current!.removeAttribute("data-hint");
    track.current!.setAttribute("data-held", "");
    press.current = { x: e.clientX, room: room(), dir: getComputedStyle(e.currentTarget).direction === "rtl" ? -1 : 1, by: 0 };
  };
  const move = (e: PointerEvent) => {
    const p = press.current;
    if (!p) return;
    const was = p.by / p.room > FAR;
    p.by = Math.max(0, Math.min(p.room, (e.clientX - p.x) * p.dir));
    if (p.by / p.room > FAR !== was) buzz(12);
    place(p.by, p.room);
  };
  const up = (cancelled: boolean) => {
    const p = press.current;
    press.current = null;
    track.current?.removeAttribute("data-held");
    if (!p) return;
    if (!cancelled && p.by / p.room > FAR) return go();
    place(0, 0);
    if (!cancelled && p.by < 6) hint();
  };

  return (
    <div>
      <div ref={track} data-guide={guide} data-done={done || undefined} className="cx-slider" onClick={(e) => { if (e.target === e.currentTarget) hint(); }}>
        <span aria-hidden className="cx-slider-fill" />
        <span aria-hidden className="cx-slider-words">{label}</span>
        <button
          type="button"
          aria-label={label}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={() => up(false)}
          onPointerCancel={() => up(true)}
          onLostPointerCapture={() => up(true)}
          onContextMenu={(e) => e.preventDefault()}
          // A keyboard or screen reader presses it like any other button. A finger has to slide.
          onClick={(e) => { if (e.detail === 0) go(); }}
          className="cx-slider-handle"
        >
          {done && busy ? <Spinner /> : done ? <span className="draw-tick inline-flex"><AppIcon name="tick" size={24} /></span> : <span className="cx-slider-arrows inline-flex"><AppIcon name="chevronRight" size={22} className="icon-directional" /><AppIcon name="chevronRight" size={22} className="icon-directional -ms-3.5" /></span>}
        </button>
      </div>
      <button type="button" disabled={busy || done} onClick={go} aria-label={label} className={cx("tap mx-auto mt-1 flex min-h-11 items-center px-4 text-[14.5px] font-medium text-white/80 underline underline-offset-4 transition-opacity", (busy || done) && "opacity-0")}>{t("Or tap here instead")}</button>
    </div>
  );
}
