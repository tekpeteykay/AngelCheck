"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * iPads, and phones asked for the "desktop site", tell the server they are computers. Only the browser can see the
 * touch screen, so this remembers it in a cookie (lib/app/device.ts) and loads the screen again.
 */
export function TouchCheck() {
  const router = useRouter();
  useEffect(() => {
    const ua = navigator.userAgent;
    // No Mac has a touch screen. Laptops with one have a mouse or touchpad as their main pointer.
    const touch = navigator.maxTouchPoints > 1 && (/Macintosh/.test(ua) || (!/Windows|CrOS/.test(ua) && window.matchMedia("(pointer: coarse)").matches));
    if (!touch) return;
    document.cookie = `ac_touch=1; path=/connect; max-age=${400 * 86400}; samesite=lax`;
    router.refresh();
  }, [router]);
  return null;
}
