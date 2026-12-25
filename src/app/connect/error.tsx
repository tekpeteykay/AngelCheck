"use client";

import { Btn } from "@/components/app/client";
import { AppIcon } from "@/components/app/AppIcon";
import { useT } from "@/components/Language";

export default function AppError({ reset }: { error: Error; reset: () => void }) {
  const t = useT();
  return (
    <main className="cx-col flex min-h-svh flex-col items-center justify-center px-8 text-center">
      <span className="mist-lime inline-flex h-16 w-16 items-center justify-center rounded-full text-fg"><AppIcon name="heartCheck" size={28} /></span>
      <h1 className="mt-5 text-[24px] font-semibold text-fg">{t("Sorry, that didn’t load")}</h1>
      <p className="mt-2 text-[15.5px] leading-relaxed text-fg/70">{t("Please check your signal and try again. Your visits are safe.")}</p>
      <Btn className="mt-6" onClick={() => reset()}>{t("Try again")}</Btn>
    </main>
  );
}
