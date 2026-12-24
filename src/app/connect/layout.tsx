import type { Metadata, Viewport } from "next";
import "../globals.css";
import "./connect.css";
import { GooFilter } from "@/components/LiquidButton";
import { catchInstall } from "@/components/app/catch-install";
import { Toasts } from "@/components/app/client";
import { StartHelper } from "@/components/app/PushToggle";
import { fontClasses } from "@/lib/fonts";

// AngelCheck Connect has its own page frame: none of the website's menu, footer or cookie banner.
export const metadata: Metadata = {
  title: { default: "AngelCheck Connect", template: "%s | AngelCheck Connect" },
  description: "Book visits, follow them as they happen and stay in touch.",
  applicationName: "AngelCheck",
  robots: { index: false, follow: false },
  manifest: "/connect/manifest.webmanifest",
  appleWebApp: { capable: true, title: "AngelCheck", statusBarStyle: "default" },
  icons: { icon: "/connect-app/icon-192.png", apple: "/connect-app/apple-180.png" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#e9eee6",
};

export default function ConnectLayout({ children }: LayoutProps<"/connect">) {
  return (
    <html lang="en-GB" data-scroll-behavior="smooth" className={fontClasses} suppressHydrationWarning>
      <body className="cx">
        <script dangerouslySetInnerHTML={{ __html: catchInstall }} />
        <GooFilter />
        <div className="cx-mesh" aria-hidden />
        <Toasts>{children}</Toasts>
        <StartHelper />
      </body>
    </html>
  );
}
