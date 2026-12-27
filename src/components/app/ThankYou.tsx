"use client";

import { useState } from "react";
import { sayThanks } from "@/app/connect/actions";
import { useT } from "../Language";
import { cx } from "../ui";
import { AppIcon } from "./AppIcon";
import { buzz } from "./buzz";
import { useAct } from "./client";

/** One tap on the heart thanks the visitor. It fills straight away, and empties again if it didn't reach us. */
export function ThankYou({ id, staff, said, className }: { id: string; staff: string; said: boolean; className?: string }) {
  const t = useT();
  const { act } = useAct();
  const [tapped, setTapped] = useState(false);
  const on = said || tapped;
  const tap = () => {
    if (on) return;
    setTapped(true);
    buzz(10);
    act(async () => {
      try {
        const r = await sayThanks(id);
        if (!r.ok) setTapped(false);
        return r;
      } catch (e) {
        setTapped(false);
        throw e;
      }
    });
  };
  return (
    <button type="button" data-guide="thanks" aria-pressed={on} onClick={tap} className={cx("cx-thanks tap flex min-h-14 w-full items-center justify-center gap-3 rounded-full bg-card px-5 py-2 text-[16px] font-semibold leading-tight text-fg", on && "cursor-default", className)} data-tapped={tapped || undefined}>
      <span aria-hidden className={cx("cx-heart relative inline-flex", on ? "text-[#e0355a] dark:text-[#ff7d98]" : "text-fg/60")}>
        <AppIcon name="heart" size={27} fill={on} />
        {tapped ? [0, 1, 2, 3, 4].map((i) => <span key={i} className="cx-heart-bit" style={{ "--i": i } as React.CSSProperties}><AppIcon name="heart" size={12} fill /></span>) : null}
      </span>
      <span aria-live="polite">{on ? t("{name} knows you’re grateful", { name: staff }) : t("Say thank you to {name}", { name: staff })}</span>
    </button>
  );
}
