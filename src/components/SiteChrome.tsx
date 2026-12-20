"use client";

import { usePathname } from "next/navigation";

/** Hides the public header, footer and cookie banner inside the admin area. */
export function SiteChrome({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  if (path?.startsWith("/admin")) return null;
  return <>{children}</>;
}
