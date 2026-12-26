"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

const noChange = () => () => {};
/** A value only the phone knows (its clock, its type). Empty on the server. */
export const useOnPhone = <T,>(read: () => T, server: T) => useSyncExternalStore(noChange, read, () => server);

/** True when the app was opened from its icon rather than in a browser tab. */
export const installed = () => window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;

/** Set while the app stays open once someone says "Not now" to the notifications pop-up (PushToggle.tsx). */
export const PUSH_LATER = "ac-push-later";

type Prompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };
declare global {
  interface Window {
    /** Caught by a small script in the page head, because Chrome can offer it before React has started. */
    acInstall?: Prompt;
  }
}

export type Phone = "ios" | "ios-other" | "android" | "computer";
export function whichPhone(): Phone {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return /FBAN|FBAV|Instagram|Line\/|TikTok/i.test(ua) ? "ios-other" : "ios";
  return /android/i.test(ua) ? "android" : "computer";
}

/** Can we install with one tap here? And if so, do it. */
export function useInstall() {
  const [ready, setReady] = useState(false);
  const [done, setDone] = useState(false);
  const isApp = useOnPhone(installed, true);
  const phone = useOnPhone<Phone>(whichPhone, "android");
  useEffect(() => {
    const on = () => setReady(!!window.acInstall);
    const got = () => { setDone(true); setReady(false); };
    on();
    window.addEventListener("ac-install", on);
    window.addEventListener("appinstalled", got);
    return () => {
      window.removeEventListener("ac-install", on);
      window.removeEventListener("appinstalled", got);
    };
  }, []);
  const install = useCallback(async () => {
    const p = window.acInstall;
    if (!p) return false;
    await p.prompt();
    const { outcome } = await p.userChoice;
    window.acInstall = undefined; // each offer works once
    setReady(false);
    if (outcome === "accepted") setDone(true);
    return true;
  }, []);
  return { ready, done, isApp, phone, install };
}
