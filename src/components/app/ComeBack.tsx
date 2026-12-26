"use client";

import { useEffect } from "react";
import { clearDraft, readDraft, writeDraft } from "../forms/draft";

const KEY = "app-left";
const HALF_HOUR = 1 / 48; // in days: how long Stripe keeps a payment page open

/** Called just before the app opens a page elsewhere, such as Stripe. */
export function rememberPlace() {
  writeDraft(KEY, "", { place: window.location.pathname + window.location.search }, HALF_HOUR);
}

/**
 * Brings people back to the screen they left when they return from Stripe.
 * An iPhone's back swipe jumps over any screen the app opened by itself (without a tap right before it), so
 * after adding someone and booking, it would skip the booking and land on an older screen.
 * `forget` is for the page after paying: nobody should be taken back from there.
 */
export function ComeBack({ forget }: { forget?: boolean }) {
  useEffect(() => {
    const check = () => {
      const place = readDraft(KEY)?.values.place;
      clearDraft(KEY);
      if (!place || forget) return;
      const here = new URL(window.location.href);
      const left = new URL(place, here);
      if (here.searchParams.has("paid")) return;
      if (here.pathname === left.pathname && here.searchParams.get("unpaid") === left.searchParams.get("unpaid")) return;
      window.location.replace(left);
    };
    check();
    // A page the phone kept in memory comes back without loading again.
    const shown = (e: PageTransitionEvent) => { if (e.persisted) check(); };
    window.addEventListener("pageshow", shown);
    return () => window.removeEventListener("pageshow", shown);
  }, [forget]);
  return null;
}
