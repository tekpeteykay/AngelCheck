"use client";

import { useT } from "@/components/Language";

/** The shapes of a screen while it loads: a photo and a greeting, a big card, and a few rows. A gentle shine passes over them all. */
export default function Loading() {
  const t = useT();
  return (
    <div role="status" aria-label={t("Loading")} className="cx-page cx-page-wide space-y-5">
      <div className="cx-top flex items-center gap-3">
        <div className="cx-soft h-[50px] w-[50px] shrink-0 rounded-full" />
        <div className="flex-1 space-y-2">
          <div className="cx-soft h-5 w-44 rounded-full" />
          <div className="cx-soft h-3.5 w-28 rounded-full" />
        </div>
      </div>
      <div className="cx-soft h-72 rounded-[2rem]" />
      {[0, 1].map((n) => (
        <div key={n} className="flex h-20 items-center gap-3.5 rounded-[1.5rem] bg-card/45 px-4">
          <div className="cx-soft h-12 w-12 shrink-0 rounded-full" />
          <div className="flex-1 space-y-2">
            <div className="cx-soft h-4 w-2/3 rounded-full" />
            <div className="cx-soft h-3 w-2/5 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}
