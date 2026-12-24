"use client";

import { useEffect, useRef } from "react";
import { useLang } from "../Language";

// Cloudflare Turnstile: an invisible "are you human" check. Only shows a box when Cloudflare
// is unsure. Switched on by NEXT_PUBLIC_TURNSTILE_SITE_KEY (and TURNSTILE_SECRET_KEY on the server).

type TS = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  reset: (id?: string) => void;
  remove: (id: string) => void;
};
declare global {
  interface Window {
    turnstile?: TS;
  }
}

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
let loading: Promise<void> | null = null;

function load() {
  if (window.turnstile) return Promise.resolve();
  loading ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Turnstile failed to load"));
    document.head.appendChild(s);
  });
  return loading;
}

/** Ask every check on the page for a fresh token (tokens work once). */
export function resetHumanChecks() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event("ac:human-reset"));
}

export function HumanCheck({ dark = false }: { dark?: boolean }) {
  const lang = useLang();
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!SITE_KEY || !box.current) return;
    let id: string | undefined;
    let cancelled = false;
    load()
      .then(() => {
        if (cancelled || !box.current || !window.turnstile) return;
        id = window.turnstile.render(box.current, { sitekey: SITE_KEY, appearance: "interaction-only", theme: dark ? "dark" : "light", language: lang });
      })
      .catch(() => {});
    const reset = () => id && window.turnstile?.reset(id);
    window.addEventListener("ac:human-reset", reset);
    return () => {
      cancelled = true;
      window.removeEventListener("ac:human-reset", reset);
      if (id) window.turnstile?.remove(id);
    };
  }, [dark, lang]);
  if (!SITE_KEY) return null;
  return <div ref={box} className="min-h-0 empty:hidden" />;
}
