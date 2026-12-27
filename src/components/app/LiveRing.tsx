"use client";

import { useEffect, useState } from "react";
import { useT } from "../Language";
import type { Mini } from "@/lib/app/visits";
import { DoneMark } from "./DoneMark";
import { Avatar } from "./kit";
import { Roll } from "./Roll";

/** The time now, once the page has loaded, and again every so often. Null at first, because the server's clock isn't the phone's. */
function useNow(every: number) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const timer = setInterval(tick, every);
    return () => clearInterval(timer);
  }, [every]);
  return now;
}

/** "24 of 60 min". `quiet` hides it once the time is up, so a family never reads a visit running over as a problem. */
export function Since({ at, of, quiet }: { at: string; of: number; quiet?: boolean }) {
  const t = useT();
  const now = useNow(20000);
  if (now === null) return null;
  const m = Math.max(0, Math.floor((now - Date.parse(at)) / 60000));
  return quiet && m > of ? null : <span className="glass-chip rounded-full px-3.5 py-1.5 text-[14.5px] font-semibold tabular-nums"><Roll text={t("{n} of {total} min", { n: m, total: of })} /></span>;
}

/** The visitor's face in a ring that fills as time passes: first the way there, then the visit. Whole, with a tick, at the end. */
export function LiveRing({ who, from, to, done, mark, size = 76 }: { who: Mini; from: string; to: string; done?: boolean; /** Which visit has finished, for its tick. */ mark?: string; size?: number }) {
  const now = useNow(10000);
  const [a, b] = [Date.parse(from), Date.parse(to)];
  // Never quite full until it really is: nobody has arrived or finished just because the time is up.
  const part = done ? 1 : now === null || !(b > a) ? 0 : Math.max(0.03, Math.min(0.96, (now - a) / (b - a)));
  return (
    <span aria-hidden className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg viewBox="0 0 76 76" className="absolute inset-0 -rotate-90">
        <circle cx="38" cy="38" r="35" fill="none" stroke="rgba(255,255,255,.28)" strokeWidth="5" />
        <circle cx="38" cy="38" r="35" fill="none" stroke="var(--color-lime-500)" strokeWidth="5" strokeLinecap="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - part} opacity={part ? 1 : 0} className="cx-ring-fill" />
      </svg>
      <Avatar who={who} size={Math.round(size * 0.79)} />
      {done ? <span className="absolute -bottom-1.5 -end-1.5 inline-flex h-9 w-9 items-center justify-center rounded-full bg-white text-navy-900 shadow-md"><DoneMark id={mark ?? who.id} size={28} /></span> : null}
    </span>
  );
}
