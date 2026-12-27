"use client";

import type { DayPart } from "@/lib/app/time";
import { useOnce } from "./once";

/** Beside the greeting: a sun comes up from behind the photo in the day, and a moon in the evening and at night. Once each, then it stays still. */
export function Sky({ part }: { part: DayPart }) {
  const play = useOnce(`sky:${part}`);
  return (
    <svg aria-hidden viewBox="0 0 32 32" width={30} height={30} data-play={play ? "" : undefined} data-part={part} className="cx-sky">
      {part === "evening" || part === "night" ? (
        <>
          <path d="M20.5 5.2a10.4 10.4 0 1 0 7 14.6 8.6 8.6 0 0 1-7-14.6Z" fill="#f3e3a1" stroke="#d9bd5c" strokeWidth="1" />
          <path className="cx-sky-star" d="M26.6 6.4l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z" fill="#f3d25e" />
        </>
      ) : (
        <>
          <g className="cx-sky-rays" stroke="#f6b21b" strokeWidth="2.4" strokeLinecap="round">
            {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => <path key={a} d="M16 4.6V2.4" transform={`rotate(${a} 16 16)`} />)}
          </g>
          <circle cx="16" cy="16" r="7.6" fill="#ffc93c" />
        </>
      )}
    </svg>
  );
}
