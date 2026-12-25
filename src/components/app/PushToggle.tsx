"use client";

import { useEffect, useState } from "react";
import { savePrefs, savePush, signOut } from "@/app/connect/actions";
import { AppIcon } from "./AppIcon";
import { Btn, Sheet, Switch, useToast } from "./client";
import { clearDraft } from "../forms/draft";
import { StepsFor } from "./Install";
import { installed, useOnPhone, whichPhone, type Phone } from "./useInstall";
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

function usePush(publicKey: string) {
  const [state, setState] = useState<State>("loading");
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const t = useT();
  useEffect(() => {
    let live = true;
    (async () => {
      // iPhones only allow pop-ups for apps on the home screen.
      if (!("PushManager" in window) || !("serviceWorker" in navigator)) return whichPhone().startsWith("ios") && !installed() ? "install" : "none";
      if (Notification.permission === "denied") return "blocked";
      const reg = await navigator.serviceWorker.getRegistration("/connect");
      return (await reg?.pushManager.getSubscription()) && Notification.permission === "granted" ? "on" : "off";
    })().then((s) => live && setState(s as State), () => live && setState("none"));
    return () => { live = false; };
  }, []);

  const turnOn = async () => {
    setBusy(true);
    try {
      if ((await Notification.requestPermission()) !== "granted") return setState(Notification.permission === "denied" ? "blocked" : "off");
      const reg = await navigator.serviceWorker.ready;
      const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(publicKey) }));
      const r = await savePush(JSON.parse(JSON.stringify(sub)));
      if (!r.ok) return toast(t(r.error, r.vars), true);
      setState("on");
      toast(t("Notifications are on"));
    } catch (e) {
      console.warn("[connect] push", e);
      toast(t("We couldn’t switch on notifications. Please try again."), true);
    } finally {
      setBusy(false);
    }
  };
  const turnOff = async () => {
    setBusy(true);
    const sub = await (await navigator.serviceWorker.getRegistration("/connect"))?.pushManager.getSubscription();
    await sub?.unsubscribe();
    await savePrefs({ push: false });
    setState("off");
    setBusy(false);
  };
  return { state, busy, turnOn, turnOff };
}

const LATER = "ac-updates-later";
const hidden = () => { try { return !!localStorage.getItem(LATER); } catch { return false; } };

/** A gentle card until notifications are switched on. With `title`, "Not now" puts it away for good; the switch stays under You. */
export function PushCard({ publicKey, text, title }: { publicKey: string; text: string; title?: string }) {
  const t = useT();
  const { state, busy, turnOn } = usePush(publicKey);
  const phone = useOnPhone<Phone>(whichPhone, "android");
  const [steps, setSteps] = useState(false);
  const putAway = useOnPhone(hidden, true);
  const [closed, setClosed] = useState(false);
  if ((state !== "off" && state !== "install") || (title && (putAway || closed))) return null;
  const start = () => (state === "install" ? setSteps(true) : void turnOn());
  const notNow = () => {
    setClosed(true);
    try { localStorage.setItem(LATER, "1"); } catch {}
  };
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
        <div className="mt-4 flex gap-2.5"><Btn sm tone="navy" className="flex-1" busy={busy} onClick={start}>{t("Turn on")}</Btn><Btn sm tone="line" className="flex-1" onClick={notNow}>{t("Not now")}</Btn></div>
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
  const words: Record<State, string> = {
    loading: t("Checking…"),
    on: t("On for this phone"),
    off: t("Off for this phone"),
    blocked: t("Blocked. Allow notifications for AngelCheck in your phone’s settings."),
    install: t("Add the app to your Home Screen first"),
    none: t("This browser can’t show notifications"),
  };
  return (
    <div className="leaf flex min-h-16 items-center gap-3.5 p-3">
      <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-well text-accent"><AppIcon name="bell" size={21} /></span>
      <span className="min-w-0 flex-1">
        <span className="block font-display text-[16px] font-semibold text-fg">{t("Phone notifications")}</span>
        <span className="block text-[14px] leading-snug text-fg/65">{words[state]}</span>
      </span>
      {state === "on" || state === "off" ? <Switch on={state === "on"} label={t("Phone notifications")} onChange={(on) => { if (!busy) void (on ? turnOn() : turnOff()); }} /> : null}
    </div>
  );
}

export function SignOutButton() {
  const t = useT();
  const [busy, setBusy] = useState(false);
  return (
    <Btn
      tone="line"
      className="w-full"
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
