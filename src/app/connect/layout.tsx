import type { Metadata, Viewport } from "next";
import "../globals.css";
import "./connect.css";
import { GooFilter } from "@/components/LiquidButton";
import { catchInstall } from "@/components/app/catch-install";
import { Toasts } from "@/components/app/client";
import { StartHelper } from "@/components/app/PushToggle";
import { Splash } from "@/components/app/Splash";
import { EffectsSetup } from "@/components/app/Effects";
import { ThemeSetup } from "@/components/app/Theme";
import { fontClasses } from "@/lib/fonts";
import { AppLanguage } from "@/components/app/Language";
import { getAppLang } from "@/lib/app/auth";
import { isRtl, language } from "@/lib/i18n/config";

// iPhones show a blank white screen while an app opens unless there is a picture of exactly their size.
// These are plain navy (public/connect-app/launch), so the opening screen follows on from them.
const iphones = [[320, 568, 2], [375, 667, 2], [414, 736, 3], [375, 812, 3], [414, 896, 2], [414, 896, 3], [390, 844, 3], [428, 926, 3], [393, 852, 3], [430, 932, 3], [402, 874, 3], [420, 912, 3], [440, 956, 3]];
const startupImage = iphones.map(([w, h, r]) => ({
  url: `/connect-app/launch/${w * r}x${h * r}.png`,
  media: `(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${r}) and (orientation: portrait)`,
}));

// AngelCheck Connect has its own page frame: none of the website's menu, footer or cookie banner.
export const metadata: Metadata = {
  title: { default: "AngelCheck Connect", template: "%s | AngelCheck Connect" },
  description: "Book visits, follow them as they happen and stay in touch.",
  applicationName: "AngelCheck",
  robots: { index: false, follow: false },
  manifest: "/connect/manifest.webmanifest",
  appleWebApp: { capable: true, title: "AngelCheck", statusBarStyle: "default", startupImage },
  icons: { icon: "/connect-app/icon-192.png", apple: "/connect-app/apple-180.png" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  // No themeColor here: Theme.tsx sets it, because it changes with dark mode.
};

export default async function ConnectLayout({ children }: LayoutProps<"/connect">) {
  const lang = await getAppLang();
  return (
    <html lang={language(lang).locale} dir={isRtl(lang) ? "rtl" : "ltr"} data-scroll-behavior="smooth" className={fontClasses} suppressHydrationWarning>
      <body className="cx">
        <ThemeSetup />
        <EffectsSetup />
        <script dangerouslySetInnerHTML={{ __html: catchInstall }} />
        <Splash />
        <GooFilter />
        <div className="cx-mesh" aria-hidden />
        <AppLanguage lang={lang}>
          <Toasts>{children}</Toasts>
          <StartHelper />
        </AppLanguage>
      </body>
    </html>
  );
}
