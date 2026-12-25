"use client";

import { Children, useEffect, useRef, useState, type ReactNode } from "react";
import { cx } from "../ui";

/** Light on purpose: the next card has to be easy to make out, or nobody knows it is there to swipe to. */
const BLUR = 3;
/**
 * How a card looks when it is `away` card widths from the middle: like a camera pulling focus. The blur follows the
 * finger, strongest at the side, easing off on the way in, and quite clear just before the card settles. The first and last
 * cards rest a little off the middle, so that more of the next one shows, and count as settled there.
 */
const focus = (away: number) => {
  const far = Math.min(1, Math.max(0, (Math.abs(away) - 0.1) / 0.8));
  const soft = far ** 1.25;
  return { filter: soft ? `blur(${(soft * BLUR).toFixed(2)}px)` : "none", opacity: (1 - soft * 0.08).toFixed(3) };
};

/** Big cards you swipe through. Only the middle one is in focus: the ones at the sides peek in a little blurred, lean away and shrink a little. */
export function Carousel({ children, label }: { children: ReactNode; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const cards = Children.toArray(children);
  const [at, setAt] = useState(0);
  useEffect(() => {
    const box = ref.current;
    if (!box) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    const lean = () => {
      frame = 0;
      const mid = box.scrollLeft + box.clientWidth / 2;
      let best = 0;
      let near = Infinity;
      Array.from(box.children).forEach((el, i) => {
        const c = el as HTMLElement;
        const off = (c.offsetLeft + c.offsetWidth / 2 - mid) / c.offsetWidth;
        if (Math.abs(off) < near) {
          near = Math.abs(off);
          best = i;
        }
        const k = Math.max(-1, Math.min(1, off));
        const card = c.firstElementChild as HTMLElement;
        Object.assign(card.style, focus(off));
        if (!still) card.style.transform = `rotate(${k * 3}deg) scale(${1 - Math.abs(k) * 0.045})`;
      });
      setAt(best);
    };
    const on = () => { frame ||= requestAnimationFrame(lean); };
    lean();
    box.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => {
      cancelAnimationFrame(frame);
      box.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
    };
  }, [cards.length]);
  return (
    <section aria-label={label}>
      <div ref={ref} className="no-scrollbar relative -mx-[1.15rem] flex snap-x snap-mandatory gap-3 overflow-x-auto px-[9%] pb-14 pt-2">
        {cards.map((c, i) => (
          <div key={i} className={cx("shrink-0 snap-center", cards.length === 1 ? "w-full" : "w-[88%]")}>
            <div className="will-change-[transform,filter]" style={focus(i)}>{c}</div>
          </div>
        ))}
      </div>
      {cards.length > 1 ? (
        <div aria-hidden className="relative -mt-9 mb-1 flex justify-center gap-1.5">
          {cards.map((_, i) => <span key={i} className={cx("h-2 rounded-full transition-all duration-300", i === at ? "w-6 bg-accent" : "w-2 bg-fg/20 dark:bg-fg/35")} />)}
        </div>
      ) : null}
    </section>
  );
}
