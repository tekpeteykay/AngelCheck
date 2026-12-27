"use client";

import Link from "next/link";
import { createContext, useContext, useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { cx } from "../ui";
import { AppIcon, type AppIconName } from "./AppIcon";
import { buzz } from "./buzz";

const ONE = 84; // how far a row slides to uncover one button
const MORE = 67; // and how much further for each button after that
const FULL = 0.6; // pulled past this much of its width, letting go does what the button at the edge does
const HOLD = 500;

const Group = createContext<[string, (id: string) => void] | null>(null);
/** Put this round a list of rows, so that only one of them is open at a time. */
export function SwipeGroup({ children }: { children: ReactNode }) {
  return <Group.Provider value={useState("")}>{children}</Group.Provider>;
}

/** `run` is given a function that slides the row back. Call it once the action, or the panel it opened, is finished with. */
export type SwipeAction = { label: string; icon: AppIconName; tone: "red" | "blue"; run: (close: () => void) => void };

/**
 * A row that slides aside to uncover one or more round buttons, as in the phone's own messages.
 * They pour out of the row like drops, and the last one, at the edge, grows longer as the row is pulled. Letting go
 * after a full pull does the same as tapping that one. A short swipe only shows them, and so does pressing and holding,
 * unless `onHold` has something better to show (see Peek.tsx).
 * The row itself is a link when it has an `href`, and otherwise a button.
 */
export function SwipeRow({ actions, href, onTap, onHold, card, guide, className, children }: { actions: SwipeAction[]; href?: string; onTap?: (row: HTMLElement) => void; onHold?: (from: DOMRect) => void; /** Marks the row for opening.ts. */ card?: string; guide?: string; className?: string; children: ReactNode }) {
  const id = useId();
  const own = useState("");
  const [open, setOpen] = useContext(Group) ?? own;
  const extra = actions.length - 1;
  const wide = ONE + MORE * extra;
  const edge = actions[extra];
  const row = useRef<HTMLDivElement>(null);
  const press = useRef<{ x: number; y: number; at: number; from: number; dx: number; sliding: boolean; hold: ReturnType<typeof setTimeout> } | null>(null);
  /** Lifting the finger after a swipe or a hold also counts as a tap, which must not choose the row. */
  const skip = useRef(false);
  const isOpen = open === id;

  /** Pulled all the way: the row stays out of sight until the panel about it is closed. */
  const full = useRef(false);
  const armed = useRef(false);
  const still = useRef<ReturnType<typeof setTimeout>>(undefined);

  /** `by` is how far the row has moved towards the start of the line. The drawing is all in connect.css. */
  const place = (by: number, moving: boolean) => {
    const el = row.current;
    if (!el) return;
    el.toggleAttribute("data-moving", moving);
    el.toggleAttribute("data-armed", armed.current);
    el.style.setProperty("--by", `${by}px`);
    el.style.setProperty("--shown", String(Math.min(1, Math.max(0, by / wide))));
    // The liquid edge is only needed while the drops are joined to the row. Without it the buttons are perfectly sharp.
    clearTimeout(still.current);
    if (!moving) still.current = setTimeout(() => el.removeAttribute("data-liquid"), 600);
    else el.toggleAttribute("data-liquid", by < wide);
  };
  const width = () => row.current?.offsetWidth ?? 0;
  const settle = (show: boolean) => {
    armed.current = full.current = false;
    if (!show || !isOpen) row.current?.setAttribute("data-liquid", "");
    place(show ? wide : 0, false);
    if (show !== isOpen) setOpen(show ? id : "");
  };
  // Draws it too: after a full pull the row may be told to come back before it ever counted as open.
  const close = () => {
    armed.current = full.current = false;
    place(0, false);
    setOpen("");
  };
  /** The same as tapping the button at the edge. */
  const pullOut = () => {
    full.current = true;
    place(width(), false);
    setOpen(id);
    edge.run(close);
  };
  const letGo = () => {
    if (press.current) clearTimeout(press.current.hold);
    press.current = null;
  };

  useEffect(() => {
    if (!isOpen) armed.current = full.current = false;
    place(full.current ? width() : isOpen ? wide : 0, false);
    if (!isOpen) return;
    const away = (e: PointerEvent) => { if (!row.current?.contains(e.target as Node) && !(e.target as Element).closest?.("dialog")) setOpen(""); };
    window.addEventListener("pointerdown", away);
    return () => window.removeEventListener("pointerdown", away);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- place only draws, and is made afresh each time
  }, [isOpen, setOpen, wide]);
  const wasOpen = useRef(false);
  useEffect(() => { wasOpen.current = isOpen; }, [isOpen]);
  useEffect(() => () => { if (wasOpen.current) setOpen(""); }, [setOpen]); // the row was removed while open
  useEffect(() => () => { letGo(); clearTimeout(still.current); }, []);

  const end = (cancelled: boolean, at: number) => {
    const p = press.current;
    letGo();
    setTimeout(() => { skip.current = false; }, 400);
    if (!p?.sliding) return;
    if (armed.current && !cancelled) return pullOut();
    const flick = p.dx / Math.max(1, at - p.at);
    settle(cancelled ? isOpen : Math.abs(flick) > 0.45 ? flick > 0 : p.from + p.dx > wide / 2);
  };

  /** Says whether a tap was meant for the row, and not the end of a swipe or a way to close it. */
  const tapped = (el: HTMLElement) => {
    if (skip.current) return (skip.current = false);
    if (isOpen) {
      settle(false);
      return false;
    }
    onTap?.(el);
    return true;
  };

  /** Held, or clicked with the right button. */
  const held = () => {
    if (!onHold || isOpen) return settle(true);
    onHold(row.current!.getBoundingClientRect());
  };

  return (
    <div ref={row} data-guide="swipe" className="cx-swipe" style={{ "--extra": extra } as CSSProperties}>
      <span aria-hidden className="cx-pour"><span className="cx-pour-in"><span className="cx-neck" data-tone={actions[0].tone} />{actions.map((a, i) => <span key={a.label} className="cx-drop" data-tone={a.tone} data-edge={i === extra || undefined} style={{ "--from-edge": extra - i } as CSSProperties} />)}</span></span>
      {actions.map((a, i) => (
        <button key={a.label} type="button" aria-label={a.label} title={a.label} onClick={() => a.run(close)} onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) settle(true); }} className="cx-bin" data-edge={i === extra || undefined} style={{ "--from-edge": extra - i } as CSSProperties}><span><AppIcon name={a.icon} size={25} /></span></button>
      ))}
      <div
        className="cx-slide"
        onDragStart={(e) => e.preventDefault()}
        onPointerDown={(e) => {
          letGo();
          skip.current = !!open && !isOpen; // another row is open: this touch only closes it
          if (e.button !== 0 || !e.isPrimary || skip.current) return;
          press.current = {
            x: e.clientX, y: e.clientY, at: e.timeStamp, from: isOpen ? wide : 0, dx: 0, sliding: false,
            hold: setTimeout(() => { letGo(); skip.current = true; buzz(12); held(); }, HOLD),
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
          const ready = by > width() * FULL;
          if (ready !== armed.current) buzz(12);
          armed.current = ready;
          place(by < 0 ? by / 8 : Math.min(by, width()), true);
        }}
        onPointerUp={(e) => end(false, e.timeStamp)}
        onPointerCancel={(e) => end(true, e.timeStamp)}
        onContextMenu={(e) => { e.preventDefault(); if (press.current) skip.current = true; letGo(); held(); }}
      >
        {href ? (
          <Link href={href} data-card={card} data-guide={guide} className={cx("w-full", className)} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; if (!tapped(e.currentTarget)) e.preventDefault(); }}>{children}</Link>
        ) : (
          <button type="button" data-guide={guide} className={cx("w-full", className)} onClick={(e) => tapped(e.currentTarget)}>{children}</button>
        )}
        {/* Only shows for the office with a mouse (connect.css). */}
        <button type="button" tabIndex={-1} aria-label="More" title="More" className="cx-more" onPointerDown={(e) => e.stopPropagation()} onClick={() => settle(!isOpen)}><AppIcon name="dots" size={22} /></button>
      </div>
    </div>
  );
}
