"use client";

import { useSyncExternalStore } from "react";
import { cx } from "../ui";
import { AppIcon } from "./AppIcon";
import { useT } from "../Language";
import { say } from "@/lib/i18n/translate";

type Choice = "auto" | "on" | "off";
const KEY = "ac-effects";
const EVENT = "ac-effects-change";

// Runs before the first paint and puts data-lite on <html> when the app should use its simple effects: solid cards instead
// of glass, no blur, no liquid edges, no moving glass in the menu (the rules are at the end of connect.css).
// By itself it does so for old phones (a browser that no longer updates, very little memory, "save data"), and for any
// phone that scrolls this app slowly three times in a row. That is remembered for two weeks, then tried again.
const start = `(function(){
var d=document.documentElement,late=0;
function get(k){try{return localStorage.getItem(k)}catch(e){return null}}
function weak(){
var n=navigator,touch=matchMedia("(pointer: coarse)").matches;
return late||+get("ac-slow")>Date.now()||touch&&!("canParse" in URL)||n.deviceMemory<=2||!!(n.connection&&n.connection.saveData);
}
function set(){var c=get("${KEY}");d.toggleAttribute("data-lite",c==="on"||c!=="off"&&!!weak())}
set();addEventListener("storage",set);addEventListener("${EVENT}",set);
var gaps=[],was=0,slow=0,on=false,end=0;
function frame(now){
if(was)gaps.push(now-was);
was=now;
if(now<end)return requestAnimationFrame(frame);
on=false;was=0;
if(gaps.length>=20){
gaps.sort(function(a,b){return a-b});
var mid=gaps[gaps.length>>1],most=gaps[Math.floor(gaps.length*0.8)];
// A steady 30 frames a second is a phone saving its battery: simple effects for this visit only.
if(mid>30&&most<mid*1.15)late=1;
else if(mid<=26)slow=0;
else if(++slow===3)try{localStorage.setItem("ac-slow",Date.now()+12096e5)}catch(e){late=1}
if(mid>26)set();
}
gaps=[];
}
// Not in the first seconds: any phone is busy while the app opens.
addEventListener("scroll",function(){
if(performance.now()<5000)return;
end=performance.now()+150;
if(!on&&!d.hasAttribute("data-lite")){on=true;requestAnimationFrame(frame)}
},{passive:true,capture:true});
})()`;

/** Goes at the top of the app's <body>, beside ThemeSetup. */
export function EffectsSetup() {
  return <script dangerouslySetInnerHTML={{ __html: start }} />;
}

/** True while the app uses its simple effects. */
export const simpleEffects = () => document.documentElement.hasAttribute("data-lite");

const read = (): Choice => {
  try {
    const c = localStorage.getItem(KEY);
    return c === "on" || c === "off" ? c : "auto";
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
  window.dispatchEvent(new Event(EVENT));
}

const options: { value: Choice; label: string }[] = [
  { value: "auto", label: say("Automatic") },
  { value: "on", label: say("On") },
  { value: "off", label: say("Off") },
];

/** Simple effects: decided by the phone, or always on or off. Remembered on this phone only. */
export function EffectsRow() {
  const t = useT();
  const now = useSyncExternalStore(listen, read, () => "auto" as Choice);
  return (
    <div className="leaf p-3">
      <div className="flex min-h-11 items-center gap-3.5">
        <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-well text-accent"><AppIcon name="tap" size={21} /></span>
        <span className="min-w-0 flex-1"><span className="block font-display text-[16px] font-semibold text-fg">{t("Simple effects")}</span><span className="block text-[14px] leading-snug text-fg/65">{t("Less blur and movement, smoother on older phones")}</span></span>
      </div>
      <div role="group" aria-label={t("Simple effects")} className="mt-3 grid grid-cols-[1.5fr_1fr_1fr] rounded-full bg-well p-1">
        {options.map((o) => (
          <button key={o.value} type="button" aria-pressed={now === o.value} onClick={() => choose(o.value)} className={cx("min-h-11 rounded-full px-2 text-[14.5px] font-semibold transition-colors", now === o.value ? "bg-pick text-white" : "text-fg/75")}>{t(o.label)}</button>
        ))}
      </div>
    </div>
  );
}
