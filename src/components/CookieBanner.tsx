"use client";

import Link from "next/link";
import Script from "next/script";
import { useEffect, useState } from "react";

const KEY = "ac_cookie_consent_v1";
type Consent = { analytics: boolean; decided: boolean };

function read(): Consent | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Consent) : null;
  } catch {
    return null;
  }
}

export function CookieBanner() {
  const [consent, setConsent] = useState<Consent | null>(null);
  const [show, setShow] = useState(false);
  const [custom, setCustom] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const gaId = process.env.NEXT_PUBLIC_GA_ID;

  useEffect(() => {
    const c = read();
    // Reading localStorage must happen after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setConsent(c);
    setShow(!c);
    const open = () => {
      setCustom(true);
      setAnalytics(read()?.analytics ?? false);
      setShow(true);
    };
    window.addEventListener("ac:cookie-settings", open);
    return () => window.removeEventListener("ac:cookie-settings", open);
  }, []);

  const save = (a: boolean) => {
    const c = { analytics: a, decided: true };
    localStorage.setItem(KEY, JSON.stringify(c));
    setConsent(c);
    setShow(false);
    setCustom(false);
  };

  return (
    <>
      {gaId && consent?.analytics ? (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`} strategy="afterInteractive" />
          <Script id="ga" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${gaId}',{anonymize_ip:true});`}
          </Script>
        </>
      ) : null}
      {show ? (
        <div role="dialog" aria-label="Cookie preferences" className="fixed inset-x-3 bottom-3 z-[80] mx-auto max-w-md rounded-[1.5rem] bg-white p-5 sm:left-5 sm:right-auto sm:mx-0 text-navy-900 shadow-[0_20px_60px_-15px_rgba(5,13,43,0.45)] sm:bottom-5 sm:p-6">
          <p className="font-display text-[18px] font-medium">Your cookie choices</p>
          <p className="mt-2 text-[14px] leading-relaxed text-navy-900/70">
            We use essential cookies to make this site work. With your permission we’d also like to use analytics cookies to understand how the site is used. See our{" "}
            <Link href="/legal/cookie-policy" className="font-semibold underline underline-offset-2">cookie policy</Link>.
          </p>
          {custom ? (
            <div className="mt-4 space-y-3 rounded-2xl bg-mist p-4 text-[14px]">
              <label className="flex items-center justify-between gap-4">
                <span><strong>Essential</strong> · always on</span>
                <input type="checkbox" checked disabled className="h-5 w-5 accent-[#0c1f5b]" />
              </label>
              <label className="flex items-center justify-between gap-4">
                <span><strong>Analytics</strong> · Google Analytics 4</span>
                <input type="checkbox" checked={analytics} onChange={(e) => setAnalytics(e.target.checked)} className="h-5 w-5 accent-[#0c1f5b]" />
              </label>
            </div>
          ) : null}
          <div className="mt-5 flex flex-wrap gap-2">
            {custom ? (
              <button onClick={() => save(analytics)} className="rounded-full bg-navy-800 px-5 py-2.5 text-[14px] font-semibold text-white">Save choices</button>
            ) : (
              <>
                <button onClick={() => save(true)} className="rounded-full bg-navy-800 px-5 py-2.5 text-[14px] font-semibold text-white">Accept all</button>
                <button onClick={() => save(false)} className="rounded-full bg-lime-500 px-5 py-2.5 text-[14px] font-semibold text-navy-900">Essential only</button>
                <button onClick={() => { setCustom(true); setAnalytics(false); }} className="rounded-full px-4 py-2.5 text-[14px] font-semibold text-navy-800 underline underline-offset-4">Manage</button>
              </>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}

export function CookieSettingsButton() {
  return (
    <button type="button" onClick={() => window.dispatchEvent(new Event("ac:cookie-settings"))} className="rounded-full border border-white/15 px-4 py-2 text-white/75 hover:border-lime-400 hover:text-white">
      Cookie settings
    </button>
  );
}
