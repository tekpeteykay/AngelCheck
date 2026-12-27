"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useT } from "../Language";
import { buzz } from "./buzz";
import { useToast } from "./client";

const READY = 74; // pulled this far, letting go looks for news
const ROOM = 128; // it gets harder to pull the closer it gets to this
const REST = 66; // how far down the screen waits meanwhile

/** Pulling the screen down draws the halo; letting go fetches the newest version of the screen. The look is in connect.css (.cx-halo). */
export function PullDown() {
  const t = useT();
  const toast = useToast();
  const router = useRouter();
  const path = usePathname();
  const halo = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"rest" | "busy" | "done">("rest");
  const [loading, start] = useTransition();
  const began = useRef(0);
  const busy = useRef(false);

  /** Moves the page, and the halo in the gap above it. */
  const place = useCallback((by: number, moving = false) => {
    const page = document.querySelector<HTMLElement>(".cx-col");
    const el = halo.current;
    if (!page || !el) return;
    page.style.transition = moving ? "none" : "transform 0.45s cubic-bezier(0.22, 1, 0.36, 1)";
    page.style.transform = by ? `translateY(${by}px)` : "";
    el.toggleAttribute("data-moving", moving);
    el.style.setProperty("--by", `${by}px`);
    el.style.setProperty("--drawn", String(Math.min(1, by / READY)));
  }, []);

  const look = useCallback(() => {
    if (busy.current) return;
    if (!navigator.onLine) {
      place(0);
      return toast(t("You’re offline. Please try again when you have signal."), true);
    }
    busy.current = true;
    began.current = Date.now();
    setState("busy");
    place(REST);
    start(() => router.refresh());
  }, [place, router, t, toast]);

  // It has arrived. The halo goes round at least once, or a quick answer would only be a flicker.
  useEffect(() => {
    if (state !== "busy" || loading) return;
    let back: ReturnType<typeof setTimeout>;
    const timer = setTimeout(() => {
      setState("done");
      back = setTimeout(() => { place(0); busy.current = false; setState("rest"); }, 420);
    }, Math.max(60, 850 - (Date.now() - began.current)));
    return () => { clearTimeout(timer); if (busy.current) clearTimeout(back); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the second timer belongs to "done"
  }, [loading]);

  // A chat scrolls by itself and always shows the newest, and a booking is a form.
  const off = /^\/connect\/messages\/./.test(path) || path === "/connect/book";
  useEffect(() => {
    if (off) return;
    let touch: { x: number; y: number; by: number; on: boolean } | null = null;
    const down = (e: TouchEvent) => {
      touch = null;
      const on = e.target as Element;
      if (e.touches.length > 1 || busy.current || window.scrollY > 0 || document.querySelector("dialog[open]") || on.closest?.("nav, input, textarea, .cx-slider")) return;
      for (let p: Element | null = on; p && p !== document.body; p = p.parentElement) if (p.scrollTop > 0) return;
      touch = { x: e.touches[0].clientX, y: e.touches[0].clientY, by: 0, on: false };
    };
    const move = (e: TouchEvent) => {
      if (!touch) return;
      const x = e.touches[0].clientX - touch.x;
      const y = e.touches[0].clientY - touch.y;
      if (!touch.on) {
        if (Math.hypot(x, y) < 10) return;
        // Sideways is a swipe, up is scrolling, and a panel may have opened under the finger.
        if (y < Math.abs(x) * 1.5 || document.querySelector("dialog[open]")) return void (touch = null);
        touch.on = true;
      }
      const by = window.scrollY > 0 ? 0 : ROOM * (1 - Math.exp(-Math.max(0, y - 10) / (ROOM * 1.5)));
      if (by >= READY !== touch.by >= READY) buzz(10);
      halo.current?.toggleAttribute("data-ready", by >= READY);
      touch.by = by;
      place(by, true);
    };
    const up = (e: TouchEvent) => {
      const was = touch;
      touch = null;
      halo.current?.removeAttribute("data-ready");
      if (!was?.on) return;
      if (e.type === "touchend" && was.by >= READY) look();
      else place(0);
    };
    window.addEventListener("touchstart", down, { passive: true });
    window.addEventListener("touchmove", move, { passive: true });
    window.addEventListener("touchend", up);
    window.addEventListener("touchcancel", up);
    return () => {
      window.removeEventListener("touchstart", down);
      window.removeEventListener("touchmove", move);
      window.removeEventListener("touchend", up);
      window.removeEventListener("touchcancel", up);
      if (touch?.on) place(0);
    };
  }, [off, look, place]);

  return (
    <>
      <div ref={halo} aria-hidden className="cx-halo" data-state={state}>
        <svg viewBox="0 0 120 56" width="92" height="43">
          <ellipse cx="60" cy="28" rx="48" ry="15" className="cx-halo-bed" />
          <ellipse cx="60" cy="28" rx="48" ry="15" pathLength={1} className="cx-halo-glow" />
          <ellipse cx="60" cy="28" rx="48" ry="15" pathLength={1} className="cx-halo-line" />
        </svg>
      </div>
      <p role="status" className="sr-only">{state === "busy" ? t("Looking for news") : state === "done" ? t("Up to date") : ""}</p>
      {/* The same without pulling, for keyboards and screen readers. Everyone else's screen also refreshes by itself. */}
      {off ? null : <button type="button" onClick={look} className="btn btn-sm btn-navy fixed start-4 top-4 z-[60] [&:not(:focus-visible)]:sr-only">{t("Look for news")}</button>}
    </>
  );
}
