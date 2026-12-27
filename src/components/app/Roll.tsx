"use client";

import { useEffect, useState } from "react";

const last = new Map<string, string>();

/**
 * Words with a number in them, such as "£35" or "3 of 5 things done", whose digits roll when the number changes.
 * `id` remembers the number between screens, so coming back rolls on from what was last shown. The first time, it rolls up from nothing.
 */
export function Roll({ text, id }: { text: string; id?: string }) {
  const [before] = useState(() => (id && typeof window !== "undefined" ? last.get(id) : undefined));
  const [shown, setShown] = useState(before ?? text);
  useEffect(() => {
    if (id) last.set(id, text);
    const frame = requestAnimationFrame(() => setShown(text));
    return () => cancelAnimationFrame(frame);
  }, [id, text]);
  // Prices keep their pound sign and point together with the digits, in Arabic too.
  const parts = shown.split(/([\u2066£]*\d[\d.,:]*\d\u2069?|[\u2066£]*\d\u2069?)/);
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden data-first={id && before === undefined ? "" : undefined} className="cx-roll">
        {parts.map((part, i) =>
          i % 2 ? (
            <span key={i} dir="ltr" className="cx-roll-number">
              {[...part].map((c, at) =>
                // Counted from the end, so 9 turning into 10 rolls the last digit and adds one in front.
                /\d/.test(c) ? (
                  <span key={part.length - at} className="cx-roll-digit">
                    <span className="invisible">{c}</span>
                    <span className="cx-roll-strip" style={{ "--digit": c } as React.CSSProperties}>{[..."0123456789"].map((n) => <span key={n}>{n}</span>)}</span>
                  </span>
                ) : <span key={part.length - at}>{c}</span>,
              )}
            </span>
          ) : part,
        )}
      </span>
    </>
  );
}
