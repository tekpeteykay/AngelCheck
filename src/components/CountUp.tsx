"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";

// Counts the number inside a value (e.g. "50", "£0", "24/7", "1,200+") up from 0
// when it scrolls into view, then stops on the real value.
const useIsoLayout = typeof window === "undefined" ? useEffect : useLayoutEffect;

function split(value: string) {
  const m = value.match(/^(\D*?)(\d[\d,]*(?:\.\d+)?)(.*)$/);
  if (!m) return null;
  const raw = m[2].replace(/,/g, "");
  const n = Number(raw);
  if (!Number.isFinite(n)) return null;
  const decimals = raw.includes(".") ? raw.split(".")[1].length : 0;
  return { pre: m[1], n, post: m[3], decimals, commas: m[2].includes(",") };
}

export function CountUp({ value, duration = 1800 }: { value: string; duration?: number }) {
  const parts = split(value);
  const ref = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState(value);

  useIsoLayout(() => {
    if (!parts || parts.n === 0) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const fmt = (x: number) => {
      const s = x.toFixed(parts.decimals);
      return parts.pre + (parts.commas ? Number(s).toLocaleString("en-GB", { minimumFractionDigits: parts.decimals }) : s) + parts.post;
    };
    setShown(fmt(0));
    let raf = 0;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        const start = performance.now();
        const step = (t: number) => {
          const p = Math.min(1, (t - start) / duration);
          const eased = 1 - Math.pow(1 - p, 4);
          setShown(p < 1 ? fmt(parts.n * eased) : value);
          if (p < 1) raf = requestAnimationFrame(step);
        };
        raf = requestAnimationFrame(step);
      },
      { threshold: 0.4 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [value, duration]);

  // The hidden copy keeps the box at its final width so nothing jumps while counting.
  return (
    <span ref={ref} className="relative inline-grid tabular-nums">
      <span aria-hidden className="invisible col-start-1 row-start-1">{value}</span>
      <span aria-hidden className="col-start-1 row-start-1">{shown}</span>
      <span className="sr-only">{value}</span>
    </span>
  );
}
