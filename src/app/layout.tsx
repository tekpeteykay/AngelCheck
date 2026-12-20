import type { Metadata, Viewport } from "next";
import { GooFilter } from "@/components/LiquidButton";
import { DraftBanner } from "@/components/DraftBanner";
import { Wix_Madefor_Display, Wix_Madefor_Text } from "next/font/google";
import "./globals.css";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { CookieBanner } from "@/components/CookieBanner";
import { SiteChrome } from "@/components/SiteChrome";
import { FeedbackLayer } from "@/components/FeedbackLayer";
import { ErrorTextProvider, FormTextProvider } from "@/components/forms/FormText";
import { getContent } from "@/lib/cms";
import { buildSearchIndex } from "@/lib/search-index";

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

export async function generateMetadata(): Promise<Metadata> {
  const { settings } = await getContent();
  const seo = settings.seo;
  return {
    metadataBase: new URL(siteUrl),
    title: { default: seo.siteTitle, template: `%s | ${seo.titleSuffix || settings.brand.name}` },
    description: seo.description,
    applicationName: settings.brand.name,
    keywords: seo.keywords.split(",").map((k) => k.trim()).filter(Boolean),
    openGraph: {
      type: "website",
      siteName: settings.brand.name,
      locale: "en_GB",
      title: `${settings.brand.name} — ${settings.brand.tagline}`,
      description: seo.description,
      images: seo.shareImage ? [{ url: seo.shareImage, alt: settings.brand.name }] : undefined,
    },
    twitter: { card: "summary_large_image" },
    ...(seo.googleVerification?.trim() ? { verification: { google: seo.googleVerification.trim().replace(/^[\s\S]*content="([^"]+)"[\s\S]*$/, "$1") } } : {}),
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: "#081540",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const c = await getContent();
  const s = c.settings;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: s.brand.name,
    slogan: s.brand.tagline,
    description: s.seo.description,
    url: siteUrl,
    email: s.contact.emails[0]?.email,
    areaServed: s.coverage.areas.map((a) => a.name),
    address: { "@type": "PostalAddress", addressRegion: "West Midlands", addressCountry: "GB" },
  };
  return (
    <html lang="en-GB" suppressHydrationWarning className={`${display.variable} ${text.variable} antialiased`}>
      <body className="flex min-h-svh flex-col">
        <GooFilter />
        <DraftBanner />
        <script
          dangerouslySetInnerHTML={{
            // Hide reveal sections until they animate in. If the page's scripts don't start within
            // 3 seconds (slow phone, blocked script), show everything so nothing stays blank.
            __html:
              "var d=document.documentElement;d.classList.add('js');setTimeout(function(){if(!d.hasAttribute('data-reveal-ready'))d.classList.remove('js')},3000)",
          }}
        />
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <SiteChrome>
          <Header header={s.header} searchIndex={buildSearchIndex(c)} areas={s.coverage.areas} logo={s.brand.logo} />
        </SiteChrome>
        <main id="main" className="flex-1">
          <ErrorTextProvider value={c.notFound.error}>
            <FormTextProvider value={c.forms}>{children}</FormTextProvider>
          </ErrorTextProvider>
        </main>
        <SiteChrome>
          <Footer settings={s} />
          <CookieBanner text={s.cookies} />
          <FeedbackLayer />
        </SiteChrome>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      </body>
    </html>
  );
}
