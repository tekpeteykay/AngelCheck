"use client";

import { useEffect, useState } from "react";
import { AppIcon } from "./AppIcon";

let heard: string | undefined;

/** The bell at the top of the home screen. It swings once when something newer than last time has arrived. */
export function Bell({ newest }: { /** The newest unread notification, if there is one. */ newest?: string }) {
  // A new key plays the swing again.
  return <Swing key={newest ?? "none"} newest={newest} />;
}

function Swing({ newest }: { newest?: string }) {
  const [swing] = useState(() => !!newest && (typeof window === "undefined" || heard !== newest));
  useEffect(() => { if (newest) heard = newest; }, [newest]);
  return <span className={swing ? "cx-swing inline-flex" : "inline-flex"}><AppIcon name="bell" size={23} /></span>;
}
