import type { Metadata, Viewport } from "next";
import { Wix_Madefor_Display, Wix_Madefor_Text } from "next/font/google";
import "./globals.css";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { CookieBanner } from "@/components/CookieBanner";

const display = Wix_Madefor_Display({
  variable: "--font-display-src",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const text = Wix_Madefor_Text({
  variable: "--font-text-src",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000"));

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "AngelCheck UK — Wellbeing Visits, Welfare Checks & Companionship",
    template: "%s | AngelCheck",
  },
  description:
    "Professional wellbeing visits, companionship, welfare checks and family reassurance in the West Midlands. Discover personalised support with AngelCheck.",
  applicationName: "AngelCheck",
  keywords: [
    "welfare checks Birmingham",
    "welfare check service UK",
    "wellbeing visits West Midlands",
    "elderly companionship Birmingham",
    "companionship services Dudley",
    "someone to check on my elderly parents",
    "non-medical support for elderly people",
    "independent living support West Midlands",
    "family reassurance services UK",
    "international student wellbeing support UK",
  ],
  openGraph: {
    type: "website",
    siteName: "AngelCheck",
    locale: "en_GB",
    title: "AngelCheck — You cannot always be there. We can.",
    description:
      "Professional wellbeing visits, companionship, welfare checks and family reassurance in the West Midlands.",
    images: [{ url: "/images/hero-1.jpg", width: 1600, height: 1067, alt: "AngelCheck wellbeing visit" }],
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: "#081540",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: "AngelCheck",
    slogan: "You cannot always be there. We can.",
    description: "Non-medical wellbeing visits, companionship, welfare checks and family reassurance.",
    url: siteUrl,
    email: "hello@angelcheck.co.uk",
    areaServed: ["Dudley", "Stourbridge", "Halesowen", "Birmingham", "Sandwell", "Wolverhampton", "Walsall", "Solihull"],
    address: { "@type": "PostalAddress", addressRegion: "West Midlands", addressCountry: "GB" },
  };
  return (
    <html lang="en-GB" suppressHydrationWarning className={`${display.variable} ${text.variable} antialiased`}>
      <body className="flex min-h-svh flex-col">
        <script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.add('js')" }} />
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <Header />
        <main id="main" className="flex-1">
          {children}
        </main>
        <Footer />
        <CookieBanner />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      </body>
    </html>
  );
}
