"use client";

import { useEffect, useState } from "react";
import { CtaButton } from "./ui";
import { AppIcon } from "./app/AppIcon";
import { useInstall } from "./app/useInstall";

/** Where phones that can't install with one tap go: the app itself, which shows the right steps straight away. */
const APP = "/connect/sign-in?install=1";
// The app is a separate place from the website, so this is a full page load, not a page change within the site.
const leave = (to: "/connect" | typeof APP) => window.location.assign(to);
type Words = { button: string; open: string };

/** One tap on Android and in Chrome or Edge on a computer. On an iPhone it opens the app, which shows how to add it. */
export function AppInstallButton({ words, variant = "lime" }: { words: Words; variant?: "lime" | "white" }) {
  const { ready, done, install } = useInstall();
  const go = () => {
    if (ready) void install();
    else leave(APP);
  };
  return <CtaButton variant={variant} onClick={done ? () => leave("/connect") : go}>{done ? words.open : words.button}</CtaButton>;
}

const LATER = "ac-install-later";
/** Slides up once on phones, on the AngelCheck Connect page only. "Not now" keeps it away for two weeks. */
export function AppInstallPopup({ words }: { words: Words & { title: string; text: string; later: string } }) {
  const { done, isApp, phone } = useInstall();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (isApp || phone === "computer") return;
    let later = 0;
    try { later = Number(localStorage.getItem(LATER)) || 0; } catch {}
    if (Date.now() < later) return;
    // Waits until the cookie question has been answered, so the two never sit on top of each other.
    const t = setInterval(() => {
      if (!localStorage.getItem("ac_cookie_consent_v1")) return;
      clearInterval(t);
      setOpen(true);
    }, 3500);
    return () => clearInterval(t);
  }, [isApp, phone]);
  if (!open || done) return null;
  const close = () => {
    setOpen(false);
    try { localStorage.setItem(LATER, String(Date.now() + 14 * 86400_000)); } catch {}
  };
  return (
    <div role="dialog" aria-label={words.title} className="fixed inset-x-2 bottom-2 z-[60] mx-auto max-w-[460px] animate-[ac-pop_0.7s_cubic-bezier(0.22,1,0.36,1)_both] rounded-[2rem] border border-white/25 bg-navy-900/80 p-5 text-white shadow-[0_30px_80px_-20px_rgba(5,13,43,0.8)] backdrop-blur-2xl">
      <div className="flex items-start gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/connect-app/icon-192.png" alt="" width={60} height={60} className="rounded-[1.05rem]" />
        <div className="min-w-0 flex-1">
          <p className="font-display text-[19px] font-semibold leading-tight">{words.title}</p>
          <p className="mt-1.5 text-[15px] leading-snug text-white/80">{words.text}</p>
        </div>
      </div>
      <div className="mt-5 flex items-center justify-between gap-3">
        <AppInstallButton words={words} />
        <button type="button" onClick={close} className="min-h-11 px-2 text-[15px] font-semibold text-white/80">{words.later}</button>
      </div>
    </div>
  );
}

/** Numbered steps on a glass card. */
export function InstallCard({ title, steps, icons, children }: { title: string; steps: React.ReactNode[]; icons: React.ComponentProps<typeof AppIcon>["name"][]; children?: React.ReactNode }) {
  return (
    <div className="h-full rounded-[1.75rem] border border-white/20 bg-white/10 p-6 backdrop-blur-xl sm:p-8">
      <h3 className="text-[22px] font-medium">{title}</h3>
      <ol className="mt-5 space-y-3">
        {steps.map((s, i) => (
          <li key={i} className="flex items-center gap-4 text-[16px] leading-snug text-white/90">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-lime-500 text-navy-900"><AppIcon name={icons[i] ?? "tick"} size={21} /></span>
            <span>{s}</span>
          </li>
        ))}
      </ol>
      {children}
    </div>
  );
}
