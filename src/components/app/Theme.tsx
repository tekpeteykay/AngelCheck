"use client";

import { useEffect, useSyncExternalStore } from "react";
import { cx } from "../ui";
import { AppIcon } from "./AppIcon";
import { useOnPhone, whichPhone, type Phone } from "./useInstall";
import { useT } from "../Language";
import { say } from "@/lib/i18n/translate";

type Choice = "auto" | "light" | "dark";
const KEY = "ac-theme";
const EVENT = "ac-theme-change";

// Runs before the first paint, so a dark screen never flashes white. With nothing chosen it follows the phone,
// and changes when the phone does. The colour round the clock and battery (theme-color) changes with it.
// The opening screen (Splash.tsx) puts its own tag in front of this one while it shows.
const start = `(function(){
var d=document.documentElement,q=matchMedia("(prefers-color-scheme: dark)"),bar=document.createElement("meta");
bar.name="theme-color";document.head.prepend(bar);
function set(){
var t=null;try{t=localStorage.getItem("${KEY}")}catch(e){}
var dark=t==="dark"||t!=="light"&&q.matches;
d.dataset.theme=dark?"dark":"light";bar.content=dark?"#0b1848":"#e9eee6";
}
set();
if(q.addEventListener)q.addEventListener("change",set);
addEventListener("storage",set);addEventListener("${EVENT}",set);
})()`;

/** Goes first in the app's <body>. */
export function ThemeSetup() {
  return <script dangerouslySetInnerHTML={{ __html: start }} />;
}

/** On the opening screen the strip round the clock is navy in light mode too, so the photo runs on from it. */
export function WelcomeBar() {
  useEffect(() => {
    const bar = document.createElement("meta");
    bar.name = "theme-color";
    bar.content = "#081540";
    document.head.prepend(bar);
    return () => bar.remove();
  }, []);
  return null;
}

const read = (): Choice => {
  try {
    const t = localStorage.getItem(KEY);
    return t === "dark" || t === "light" ? t : "auto";
  } catch {
    return "auto";
  }
};
const listen = (f: () => void) => {
  window.addEventListener(EVENT, f);
  window.addEventListener("storage", f);
  return () => {
    window.removeEventListener(EVENT, f);
    window.removeEventListener("storage", f);
  };
};
function choose(c: Choice) {
  try {
    if (c === "auto") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, c);
  } catch {
    return;
  }
  const go = () => void window.dispatchEvent(new Event(EVENT));
  if (document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches) document.startViewTransition(go);
  else go();
}

const options: { value: Choice; label: string }[] = [
  { value: "auto", label: say("Like my phone") },
  { value: "light", label: say("Light") },
  { value: "dark", label: say("Dark") },
];

/** Light, dark, or whatever the phone is set to. Remembered on this phone only. */
export function ThemeRow() {
  const t = useT();
  const now = useSyncExternalStore(listen, read, () => "auto" as Choice);
  // Only the office and organisations can be on a computer, and their screens are in English.
  const computer = useOnPhone<Phone>(whichPhone, "android") === "computer";
  return (
    <div data-guide="theme" className="leaf p-3">
      <div className="flex min-h-11 items-center gap-3.5">
        <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-well text-accent"><AppIcon name="moon" size={21} /></span>
        <span className="min-w-0 flex-1"><span className="block font-display text-[16px] font-semibold text-fg">{t("Dark mode")}</span><span className="block text-[14px] leading-snug text-fg/65">{t("Easier on the eyes at night")}</span></span>
      </div>
      <div role="group" aria-label={t("Dark mode")} className="mt-3 grid grid-cols-[1.5fr_1fr_1fr] rounded-full bg-well p-1">
        {options.map((o) => (
          <button key={o.value} type="button" aria-pressed={now === o.value} onClick={() => choose(o.value)} className={cx("min-h-11 rounded-full px-2 text-[14.5px] font-semibold transition-colors", now === o.value ? "bg-pick text-white" : "text-fg/75")}>{o.value === "auto" && computer ? "Like my computer" : t(o.label)}</button>
        ))}
      </div>
    </div>
  );
}
