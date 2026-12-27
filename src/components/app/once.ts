"use client";

import { useEffect, useState } from "react";

const seen = new Set<string>();

/** True the first time something is shown since the app was opened, so its little animation plays once and not on every visit to the screen. */
export function useOnce(key: string) {
  const [first] = useState(() => typeof window === "undefined" || !seen.has(key));
  useEffect(() => { seen.add(key); }, [key]);
  return first;
}
