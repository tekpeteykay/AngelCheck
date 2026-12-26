"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { AppIcon, type AppIconName } from "./AppIcon";
import { MainButton, Sheet } from "./client";
import { isGuiding } from "./popups";
import { PUSH_LATER, useInstall, type Phone } from "./useInstall";
import { LiquidButton } from "../LiquidButton";
import { useT } from "../Language";
import { say } from "@/lib/i18n/translate";

export type InstallText = { iphone: string[]; android: string[]; computer: string };
export const installText: InstallText = {
  iphone: [say("Tap the **Share** button in Safari, at the bottom or top of the screen."), say("Scroll down and tap **Add to Home Screen**."), say("Tap **Add**. AngelCheck is now on your phone.")],
  android: [say("Tap the **three dots** at the top right of Chrome."), say("Tap **Add to Home screen** or **Install app**."), say("Tap **Install**. AngelCheck is now on your phone.")],
  computer: say("Open this page on your phone to install the app there."),
};

const bold = (s: string): ReactNode => s.split("**").map((x, i) => (i % 2 ? <strong key={i}>{x}</strong> : x));

export function InstallSteps({ steps, icons, dark }: { steps: string[]; icons: AppIconName[]; dark?: boolean }) {
  return (
    <ol className="space-y-2.5">
      {steps.map((s, i) => (
        <li key={i} className={`flex items-center gap-3.5 rounded-[1.3rem] p-3 text-[15.5px] leading-snug ${dark ? "bg-white/[0.09] text-white" : "bg-card text-fg"}`}>
          <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-lime-500 text-navy-900">
            <AppIcon name={icons[i] ?? "tick"} size={21} />
          </span>
          <span>{bold(s)}</span>
        </li>
      ))}
    </ol>
  );
}
export const iphoneIcons: AppIconName[] = ["share", "addSquare", "tick"];
export const androidIcons: AppIconName[] = ["dots", "download", "tick"];

/** The right steps for the phone in someone's hand. */
export function StepsFor({ phone }: { phone: Phone }) {
  const t = useT();
  const all = { iphone: installText.iphone.map((s) => t(s)), android: installText.android.map((s) => t(s)) };
  if (phone === "computer") return <p className="rounded-[1.3rem] bg-card p-4 text-[15.5px]">{t(installText.computer)}</p>;
  if (phone === "ios-other") return <InstallSteps steps={[t("Open this page in **Safari** first. Tap the dots and choose **Open in browser**."), ...all.iphone]} icons={["outside", ...iphoneIcons]} />;
  return phone === "ios" ? <InstallSteps steps={all.iphone} icons={iphoneIcons} /> : <InstallSteps steps={all.android} icons={androidIcons} />;
}

const LATER = "ac-install-later";
/** Pops up by itself in the browser to offer the app, after `screens` screens have been opened. "Not now" keeps it away for two weeks. */
export function InstallPopup({ wait = 2500, screens = 1 }: { wait?: number; screens?: number }) {
  const t = useT();
  const path = usePathname();
  const [seen, setSeen] = useState([path]);
  if (seen.at(-1) !== path) setSeen([...seen, path]);
  const looked = seen.length >= screens;
  const { ready, done, isApp, phone, install } = useInstall();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (isApp || phone === "computer") return;
    // Someone who tapped "Install" on the website comes straight here.
    const asked = new URLSearchParams(window.location.search).has("install");
    let later = 0;
    try { if (!asked) later = Number(localStorage.getItem(LATER)) || 0; } catch {}
    if (Date.now() < later || (!asked && !looked)) return;
    let timer: ReturnType<typeof setTimeout>;
    const show = () => {
      // One pop-up at a time: if another is open, wait for it to close.
      if (isGuiding() || document.querySelector("dialog[open]")) return void (timer = setTimeout(show, wait));
      // On iPhones the notifications pop-up has just offered these same steps.
      try { if (!asked && phone !== "android" && sessionStorage.getItem(PUSH_LATER)) return; } catch {}
      setOpen(true);
    };
    timer = setTimeout(show, asked ? 400 : wait);
    return () => clearTimeout(timer);
  }, [isApp, phone, wait, looked]);
  const close = () => {
    setOpen(false);
    try { localStorage.setItem(LATER, String(Date.now() + 14 * 86400_000)); } catch {}
  };
  if (done) return null;
  return (
    <Sheet open={open} close={close} title={t("Keep AngelCheck on your phone")}>
      <div className="mist-navy mb-5 flex items-center gap-4 rounded-[1.7rem] p-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/connect-app/icon-192.png" alt="" width={64} height={64} className="rounded-[1.1rem]" />
        <p className="text-[15.5px] leading-snug">{t("Open it with one tap, and hear straight away when a visit starts and finishes.")}</p>
      </div>
      {ready ? <MainButton onClick={() => void install().then(close)}>{t("Install the app")}</MainButton> : <StepsFor phone={phone} />}
      <button type="button" onClick={close} className="mt-4 min-h-11 w-full text-[15px] font-semibold text-fg/70">{t("Not now")}</button>
    </Sheet>
  );
}

/** Install button for a page: one tap where the browser allows it, otherwise it shows the steps. */
export function InstallButton({ label, openLabel, variant = "lime" }: { label: string; openLabel?: string; variant?: "lime" | "navy" | "white" }) {
  const t = useT();
  const { ready, done, phone, install } = useInstall();
  const [steps, setSteps] = useState(false);
  if (done) return <LiquidButton href="/connect" variant={variant}>{openLabel ?? t("Open the app")}</LiquidButton>;
  return (
    <>
      <LiquidButton variant={variant} onClick={() => void (ready ? install() : Promise.resolve(false)).then((asked) => { if (!asked) setSteps(true); })}>{label}</LiquidButton>
      <Sheet open={steps} close={() => setSteps(false)} title={phone === "computer" ? t("Install on your phone") : t("Three quick steps")}>
        <StepsFor phone={phone} />
      </Sheet>
    </>
  );
}
