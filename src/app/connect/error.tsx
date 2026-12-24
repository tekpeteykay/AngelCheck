"use client";

import { Btn } from "@/components/app/client";
import { AppIcon } from "@/components/app/AppIcon";

export default function AppError({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="cx-col flex min-h-svh flex-col items-center justify-center px-8 text-center">
      <span className="mist-lime inline-flex h-16 w-16 items-center justify-center rounded-full text-navy-900"><AppIcon name="heartCheck" size={28} /></span>
      <h1 className="mt-5 text-[24px] font-semibold text-navy-900">Sorry, that didn’t load</h1>
      <p className="mt-2 text-[15.5px] leading-relaxed text-navy-900/70">Please check your signal and try again. Your visits are safe.</p>
      <Btn className="mt-6" onClick={() => reset()}>Try again</Btn>
    </main>
  );
}
