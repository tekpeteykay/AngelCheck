import "server-only";
import { cookies, headers } from "next/headers";
import { cache } from "react";
import type { Role } from "./store";

/** Set by TouchCheck.tsx on phones and tablets whose browser calls itself a computer. */
export const TOUCH_COOKIE = "ac_touch";

/** True on a computer. It goes by the machine, not the size of the window. Anything we don't recognise is let through. */
export const onComputer = cache(async (): Promise<boolean> => {
  if ((await cookies()).get(TOUCH_COOKIE)) return false;
  const ua = (await headers()).get("user-agent") ?? "";
  return /Windows NT|Macintosh|CrOS|X11|Linux/i.test(ua) && !/iPhone|iPad|iPod|Android|Mobile/i.test(ua);
});

/** Families and visitors use the app on a phone or tablet only. The office and organisations can use a computer too. */
export const needsPhone = async (role: Role) => (role === "client" || role === "staff") && (await onComputer());
