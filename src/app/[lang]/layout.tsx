import type { Metadata, Viewport } from "next";
import { GooFilter } from "@/components/LiquidButton";
import { DraftBanner } from "@/components/DraftBanner";
import { notFound } from "next/navigation";
import "../globals.css";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { CookieBanner } from "@/components/CookieBanner";
import { LanguageProvider } from "@/components/Language";
import { FeedbackLayer } from "@/components/FeedbackLayer";
import { ErrorTextProvider, FormTextProvider } from "@/components/forms/FormText";
import { fontClasses } from "@/lib/fonts";
import { isLang, isRtl, language, languages } from "@/lib/i18n/config";
import { clientDictionary, getContent, getLang, getT } from "@/lib/i18n/site";
import { buildSearchIndex } from "@/lib/search-index";

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000"));

export function generateStaticParams() {
  return languages.map((l) => ({ lang: l.code }));
}

export async function generateMetadata(): Promise<Metadata> {
  const [{ settings }, lang] = await Promise.all([getContent(), getLang()]);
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
      locale: language(lang).locale.replace("-", "_"),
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

export default async function RootLayout({ children, params }: LayoutProps<"/[lang]">) {
  if (!isLang((await params).lang)) notFound();
  const [c, lang, t, dictionary] = await Promise.all([getContent(), getLang(), getT(), clientDictionary()]);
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
    <html lang={language(lang).locale} dir={isRtl(lang) ? "rtl" : "ltr"} suppressHydrationWarning className={fontClasses}>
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
          {t("Skip to content")}
        </a>
        <LanguageProvider lang={lang} dictionary={dictionary}>
          <Header header={s.header} searchIndex={buildSearchIndex(c, t)} areas={s.coverage.areas} logo={s.brand.logo} />
          <main id="main" className="flex-1">
            <ErrorTextProvider value={c.notFound.error}>
              <FormTextProvider value={c.forms}>{children}</FormTextProvider>
            </ErrorTextProvider>
          </main>
          <Footer settings={s} />
          <CookieBanner text={s.cookies} />
          <FeedbackLayer />
        </LanguageProvider>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      </body>
    </html>
  );
}
