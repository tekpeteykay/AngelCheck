"use client";

import { useEffect } from "react";
import { readNotices } from "@/app/connect/actions";

/** Leaves the new ones highlighted for a moment, so you can see what's new. */
export function MarkNoticesRead() {
  useEffect(() => {
    const t = setTimeout(() => void readNotices().catch(() => {}), 2500);
    return () => clearTimeout(t);
  }, []);
  return null;
}
