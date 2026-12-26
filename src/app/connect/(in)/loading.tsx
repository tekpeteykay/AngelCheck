
"use client";

import { useT } from "@/components/Language";

export default function Loading() {
  const t = useT();
  return (
    <div role="status" aria-label={t("Loading")} className="cx-page cx-page-wide cx-top animate-pulse space-y-4">
      <div className="h-11 w-44 rounded-full bg-card/60" />
      <div className="h-72 rounded-[2rem] bg-card/60" />
      <div className="h-20 rounded-[1.5rem] bg-card/60" />
      <div className="h-20 rounded-[1.5rem] bg-card/60" />
    </div>
  );
}
