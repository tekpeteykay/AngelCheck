"use client";

import { useEffect, useId } from "react";
import { CHECK_GAP, CHECK_GAP_CLOSE, HALO, HEART } from "../AnimatedLogo";
import { useOnce } from "./once";

/** Tells the bottom menu that a visit was added, so its calendar bounces. */
export const VISIT_ADDED = "ac-visit-added";

/** Something good is done: the logo's tick draws itself and the halo glows once. `id` says what it is for, so it plays once and then stays still. */
export function DoneMark({ id, size = 44, added }: { id: string; size?: number; /** A visit has just been booked. */ added?: boolean }) {
  const play = useOnce(`done:${id}`);
  const uid = useId();
  useEffect(() => {
    if (!added || !play) return;
    // The menu needs a moment to be there after a page has loaded.
    const timer = setTimeout(() => window.dispatchEvent(new Event(VISIT_ADDED)), 900);
    return () => clearTimeout(timer);
  }, [added, play]);
  return (
    <svg aria-hidden viewBox="-20 -24 530 594" width={size} height={size} className="cx-done shrink-0" data-play={play ? "" : undefined}>
      <defs>
        <radialGradient id={`${uid}-light`}>
          <stop offset="0" stopColor="#cdf04f" />
          <stop offset="0.5" stopColor="#b5e618" stopOpacity="0.45" />
          <stop offset="1" stopColor="#b5e618" stopOpacity="0" />
        </radialGradient>
        <mask id={`${uid}-tick`} maskUnits="userSpaceOnUse" x="0" y="0" width="560" height="546">
          <rect width="560" height="546" fill="#fff" />
          <path className="cx-done-tick" d="M60 200L275 470L470 40" pathLength={1} fill="none" stroke="#000" strokeWidth="300" strokeLinejoin="round" />
        </mask>
      </defs>
      <ellipse className="cx-done-light" cx="214" cy="49" rx="330" ry="210" fill={`url(#${uid}-light)`} />
      <g className="cx-done-beat">
        <path d={HALO} fill="currentColor" />
        <path d={HEART} fill="#a5cc1f" />
        <g mask={`url(#${uid}-tick)`} className="cx-done-gap">
          <path d={CHECK_GAP + CHECK_GAP_CLOSE} fill="#a5cc1f" />
          <path d={CHECK_GAP} fill="none" stroke="#a5cc1f" strokeWidth="16" />
        </g>
      </g>
    </svg>
  );
}
