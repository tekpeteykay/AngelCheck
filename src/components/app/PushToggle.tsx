"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { savePrefs, savePush, signOut } from "@/app/connect/actions";
import { AppIcon } from "./AppIcon";
import { Btn, MainButton, Sheet, Switch, useToast } from "./client";
import { clearDraft } from "../forms/draft";
import { isGuiding, setAsking } from "./popups";
import { StepsFor } from "./Install";
import { installed, PUSH_LATER, useOnPhone, whichPhone, type Phone } from "./useInstall";
import { useT } from "../Language";

const bytes = (b64: string) => Uint8Array.from(atob((b64 + "=".repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

/** Starts the app's background helper, which shows pop-ups and the "no signal" page. */
export function StartHelper() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/connect/sw.js", { scope: "/connect", updateViaCache: "none" }).catch((e) => console.warn("[connect] helper", e));
    // Clears the number on the app's icon once it is open.
    void (navigator as { clearAppBadge?: () => Promise<void> }).clearAppBadge?.().catch(() => {});
  }, []);
  return null;
}

type State = "loading" | "on" | "off" | "blocked" | "install" | "none";

async function readState(): Promise<State> {
  // iPhones only allow pop-ups for apps on the home screen.
  if (!("PushManager" in window) || !("serviceWorker" in navigator)) return whichPhone().startsWith("ios") && !installed() ? "install" : "none";
  if (Notification.permission === "denied") return "blocked";
  const reg = await navigator.serviceWorker.getRegistration("/connect");
  return (await reg?.pushManager.getSubscription()) && Notification.permission === "granted" ? "on" : "off";
}

/** Tells every notification button on the screen that the answer has changed. */
const CHANGED = "ac-push";
const changed = () => window.dispatchEvent(new Event(CHANGED));

const later = () => { try { sessionStorage.setItem(PUSH_LATER, "1"); } catch {} };
const putOff = () => { try { return !!sessionStorage.getItem(PUSH_LATER); } catch { return false; } };

function usePush(publicKey: string) {
  const [state, setState] = useState<State>("loading");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const toast = useToast();
  const t = useT();
  useEffect(() => {
    let live = true;
    const read = () => void readState().then((s) => live && setState(s), () => live && setState("none"));
    // Someone may come back from their phone's settings, where they allowed or blocked notifications.
    const back = () => { if (document.visibilityState === "visible") read(); };
    read();
    window.addEventListener(CHANGED, read);
    document.addEventListener("visibilitychange", back);
    return () => {
      live = false;
      window.removeEventListener(CHANGED, read);
      document.removeEventListener("visibilitychange", back);
    };
  }, []);

  const failed = (text: string) => {
    setError(text);
    toast(text, true);
  };
  const turnOn = async () => {
    setBusy(true);
    setError("");
    try {
      if ((await Notification.requestPermission()) !== "granted") return setState(Notification.permission === "denied" ? "blocked" : "off");
      const reg = await navigator.serviceWorker.ready;
      const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(publicKey) }));
      const r = await savePush(JSON.parse(JSON.stringify(sub)));
      if (!r.ok) return failed(t(r.error, r.vars));
      setState("on");
      changed();
      toast(t("Notifications are on"));
    } catch (e) {
      console.warn("[connect] push", e);
      failed(t("We couldn’t switch on notifications. Please try again."));
    } finally {
      setBusy(false);
    }
  };
  const turnOff = async () => {
    setBusy(true);
    const sub = await (await navigator.serviceWorker.getRegistration("/connect"))?.pushManager.getSubscription();
    await sub?.unsubscribe();
    await savePrefs({ push: false });
    later(); // they have just chosen this, so the pop-up waits for the next opening
    setState("off");
    changed();
    setBusy(false);
  };
  return { state, busy, error, turnOn, turnOff };
}

/** Nobody is signed in on this phone, so its notifications stop and the next person is asked afresh. */
export async function forgetPush() {
  try {
    sessionStorage.removeItem(PUSH_LATER);
    await (await (await navigator.serviceWorker?.getRegistration("/connect"))?.pushManager?.getSubscription())?.unsubscribe();
  } catch {}
}

const AWAY = 30 * 60_000;

/**
 * Asks for notifications in the middle of the screen, with the app blurred behind. It comes back at every sign-in and
 * every time the app is opened (or picked up again after half an hour) until they are on. Only "Not now" closes it, and
 * then the card on the home screen and the switch under You are still there.
 * `mayInstall` is false for people who shouldn't be asked to put the app on their iPhone yet.
 */
export function PushPopup({ publicKey, text, mayInstall = true }: { publicKey: string; text: string; mayInstall?: boolean }) {
  const t = useT();
  const { state, busy, error, turnOn } = usePush(publicKey);
  const phone = useOnPhone<Phone>(whichPhone, "android");
  const [open, setOpen] = useState(false);
  const [steps, setSteps] = useState(false);
  const [opening, setOpening] = useState(0); // goes up each time the app is picked up again
  const ref = useRef<HTMLDialogElement>(null);
  const wanted = state === "off" || state === "blocked" || (state === "install" && mayInstall);
  const show = open && wanted;
  if (open && state === "on") setOpen(false);

  // The guide (Guide.tsx) waits until it is clear that this isn't coming up, or it has been closed.
  useEffect(() => {
    setAsking(state === "loading" || wanted);
    return () => setAsking(false);
  }, [state, wanted]);

  useEffect(() => {
    if (!wanted) return;
    // Someone who came to install the app is already being shown how.
    if (state === "install" && new URLSearchParams(window.location.search).has("install")) return setAsking(false);
    setAsking(true);
    // Waits for the opening logo, and for any other panel to close.
    const timer = setInterval(() => {
      if (document.documentElement.dataset.splash || isGuiding() || document.querySelector("dialog[open]")) return;
      clearInterval(timer);
      if (putOff()) setAsking(false);
      else setOpen(true);
    }, 700);
    return () => clearInterval(timer);
  }, [wanted, state, opening]);

  useEffect(() => {
    let left = 0;
    const look = () => {
      if (document.visibilityState === "hidden") {
        left = Date.now();
        return;
      }
      // Not over the top of a half-typed message.
      if (!left || Date.now() - left < AWAY || document.activeElement?.matches("input, textarea")) return;
      try { sessionStorage.removeItem(PUSH_LATER); } catch {}
      setOpening((n) => n + 1);
    };
    document.addEventListener("visibilitychange", look);
    return () => document.removeEventListener("visibilitychange", look);
  }, []);

  useEffect(() => {
    if (show && ref.current && !ref.current.open) ref.current.showModal();
  }, [show]);

  const notNow = useCallback(() => {
    later();
    setAsking(false);
    setOpen(false);
    setSteps(false);
  }, []);

  if (!show) return null;
  const title = steps ? t("First, add the app to your phone") : phone === "computer" ? "Get updates on this computer" : t("Get updates on your phone");
  return (
    <dialog ref={ref} aria-label={title} onCancel={(e) => { e.preventDefault(); notNow(); }} onClose={notNow} className="cx-focus cx-shade fixed inset-0 z-[70] m-0 h-full max-h-none w-full max-w-none text-fg backdrop:bg-transparent">
      <div className="flex min-h-full items-center justify-center px-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] pt-[calc(env(safe-area-inset-top)+1.25rem)]">
        <div className="cx-pop w-full max-w-[400px] rounded-[2.4rem] bg-sheet p-3 text-center shadow-2xl">
          {steps ? null : (
            <div className="mist-navy flex h-44 items-center justify-center rounded-[1.9rem]" aria-hidden>
              <span className="cx-ring inline-flex h-[5.5rem] w-[5.5rem] items-center justify-center rounded-full bg-lime-500 text-navy-900"><AppIcon name="bell" size={44} /></span>
            </div>
          )}
          <div className="px-3 pb-2 pt-6">
            <h2 className="text-balance text-[26px] font-semibold leading-tight text-fg">{title}</h2>
            <p className="mt-2.5 text-balance text-[16px] leading-relaxed text-fg/75">
              {steps ? t("iPhones only allow notifications from apps on the Home Screen. Open AngelCheck from its new icon, then tap Turn on again.") : state === "blocked" ? phone === "computer" ? "Blocked. Allow notifications for AngelCheck in your browser’s settings." : t("Blocked. Allow notifications for AngelCheck in your phone’s settings.") : text}
            </p>
            {steps ? <div className="mt-5 text-start"><StepsFor phone={phone} /></div> : null}
            {error && !steps ? <p role="alert" className="mt-4 rounded-2xl bg-bad-soft px-4 py-2.5 text-[14.5px] font-medium text-bad">{error}</p> : null}
            {steps || state === "blocked" ? null : <div className="mt-6"><MainButton icon="tick" busy={busy} onClick={() => (state === "install" ? setSteps(true) : void turnOn())}>{t("Turn on")}</MainButton></div>}
            <button type="button" onClick={notNow} className="mt-2.5 min-h-12 w-full text-[15.5px] font-semibold text-fg/70">{t("Not now")}</button>
          </div>
        </div>
      </div>
    </dialog>
  );
}

/** A gentle card that stays on the screen until notifications are switched on. */
export function PushCard({ publicKey, text, title }: { publicKey: string; text: string; title?: string }) {
  const t = useT();
  const { state, busy, turnOn } = usePush(publicKey);
  const phone = useOnPhone<Phone>(whichPhone, "android");
  const [steps, setSteps] = useState(false);
  if (state !== "off" && state !== "install") return null;
  const start = () => (state === "install" ? setSteps(true) : void turnOn());
  const how = (
    <Sheet open={steps} close={() => setSteps(false)} title={t("First, add the app to your phone")}>
      <p className="mb-4 text-[15.5px] leading-relaxed text-fg/75">{t("iPhones only allow notifications from apps on the Home Screen. Open AngelCheck from its new icon, then tap Turn on again.")}</p>
      <StepsFor phone={phone} />
    </Sheet>
  );
  if (title)
    return (
      <section className="glass rounded-[1.9rem] p-5">
        <div className="flex items-center gap-3.5">
          <span className="mist-lime inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-fg"><AppIcon name="bell" size={22} /></span>
          <div className="min-w-0 flex-1"><h2 className="text-[18px] font-semibold leading-tight text-fg">{title}</h2><p className="mt-1 text-[14.5px] leading-snug text-fg/70">{text}</p></div>
        </div>
        <Btn sm tone="navy" className="mt-4 w-full" busy={busy} onClick={start}>{t("Turn on")}</Btn>
        {how}
      </section>
    );
  return (
    <div className="glass flex items-center gap-3.5 rounded-[1.8rem] p-3.5">
      <span className="mist-lime inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-fg"><AppIcon name="bell" size={22} /></span>
      <p className="min-w-0 flex-1 text-[14.5px] leading-snug text-fg">{text}</p>
      <Btn sm tone="navy" busy={busy} onClick={start}>{t("Turn on")}</Btn>
      {how}
    </div>
  );
}

export function PushSwitch({ publicKey }: { publicKey: string }) {
  const t = useT();
  const { state, busy, turnOn, turnOff } = usePush(publicKey);
  // Only the office and organisations can sign in on a computer, and their screens are in English.
  const computer = useOnPhone<Phone>(whichPhone, "android") === "computer";
  const title = computer ? "Notifications" : t("Phone notifications");
  const words: Record<State, string> = {
    loading: t("Checking…"),
    on: computer ? "On for this computer" : t("On for this phone"),
    off: computer ? "Off for this computer" : t("Off for this phone"),
    blocked: computer ? "Blocked. Allow notifications for AngelCheck in your browser’s settings." : t("Blocked. Allow notifications for AngelCheck in your phone’s settings."),
    install: t("Add the app to your Home Screen first"),
    none: t("This browser can’t show notifications"),
  };
  return (
    <div data-guide="push" className="leaf flex min-h-16 items-center gap-3.5 p-3">
      <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-well text-accent"><AppIcon name="bell" size={21} /></span>
      <span className="min-w-0 flex-1">
        <span className="block font-display text-[16px] font-semibold text-fg">{title}</span>
        <span className="block text-[14px] leading-snug text-fg/65">{words[state]}</span>
      </span>
      {state === "on" || state === "off" ? <Switch on={state === "on"} label={title} onChange={(on) => { if (!busy) void (on ? turnOn() : turnOff()); }} /> : null}
    </div>
  );
}

export function SignOutButton({ light }: { light?: boolean }) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  return (
    <Btn
      tone={light ? "light" : "line"}
      sm={light}
      className={light ? undefined : "w-full"}
      busy={busy}
      onClick={async () => {
        setBusy(true);
        const sub = "serviceWorker" in navigator ? await (await navigator.serviceWorker.getRegistration("/connect"))?.pushManager?.getSubscription().catch(() => null) : null;
        await sub?.unsubscribe().catch(() => {});
        clearDraft("app-*"); // half-filled forms belong to the person signing out
        await signOut(sub?.endpoint);
      }}
    >
      {t("Sign out")}
    </Btn>
  );
}
