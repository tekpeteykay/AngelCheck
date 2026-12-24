import type { Metadata, Viewport } from "next";
import { fontClasses } from "@/lib/fonts";
import "../globals.css";

export const metadata: Metadata = {
  title: { default: "Admin | AngelCheck", template: "%s | AngelCheck" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: "#081540",
};

/** The admin area is always in English and has none of the public site's menu or footer. */
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <html lang="en-GB" className={fontClasses}>
      <body className="flex min-h-svh flex-col">
        <main className="flex-1">{children}</main>
      </body>
    </html>
  );
}
