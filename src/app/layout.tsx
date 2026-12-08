import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Bricolage_Grotesque, Plus_Jakarta_Sans } from "next/font/google";
import { Header } from "@/components/layout/Header";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { AdSenseScript } from "@/components/ads/AdSenseScript";
import { SiteBanners } from "@/components/layout/SiteBanners";
import { SiteConfigProvider } from "@/components/providers/SiteConfigProvider";
import { toPublicSiteConfig } from "@/lib/admin/config";
import { DEFAULT_ADMIN_CONFIG } from "@/lib/admin/defaults";
import { siteConfig } from "@/lib/site";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  display: "swap",
});

const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  display: "swap",
});

/** Site-wide metadata is resolved at build time for the static export. */
export function generateMetadata(): Metadata {
  const { seo } = DEFAULT_ADMIN_CONFIG;
  const defaultTitle = seo.defaultTitle || `${siteConfig.name} - Free Online PDF Tools`;
  const titleTemplate = seo.titleTemplate.includes("%s") ? seo.titleTemplate : `%s | ${siteConfig.name}`;
  const description = seo.defaultDescription || siteConfig.description;
  const ogImage = seo.ogImage || siteConfig.logo.markDark;
  const twitterHandle = seo.twitterHandle || siteConfig.twitterHandle;
  const googleVerification = seo.googleVerification || process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION;

  return {
    metadataBase: new URL(siteConfig.url),
    title: { default: defaultTitle, template: titleTemplate },
    description,
    applicationName: siteConfig.name,
    keywords: seo.defaultKeywords.length > 0 ? seo.defaultKeywords : [...siteConfig.keywords],
    authors: [{ name: siteConfig.name, url: siteConfig.url }],
    creator: siteConfig.name,
    publisher: siteConfig.name,
    alternates: { canonical: "/" },
    formatDetection: { email: false, address: false, telephone: false },
    icons: {
      icon: [
        { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
        { url: siteConfig.logo.icon192, sizes: "192x192", type: "image/png" },
      ],
      apple: [{ url: siteConfig.logo.appleTouch, sizes: "180x180", type: "image/png" }],
    },
    openGraph: {
      type: "website",
      siteName: siteConfig.name,
      locale: siteConfig.locale,
      url: "/",
      title: defaultTitle,
      description,
      images: [{ url: ogImage, alt: siteConfig.name }],
    },
    twitter: {
      card: "summary_large_image",
      site: twitterHandle,
      creator: twitterHandle,
      title: defaultTitle,
      description,
      images: [ogImage],
    },
    robots: seo.robotsIndex ? { index: true, follow: true } : { index: false, follow: false },
    verification: googleVerification ? { google: googleVerification } : undefined,
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#ffffff",
  colorScheme: "light",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  const config = DEFAULT_ADMIN_CONFIG;
  return (
    <html lang="en" className={`${jakarta.variable} ${bricolage.variable} h-full`}>
      <body className="flex min-h-full flex-col bg-white text-navy antialiased">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-blue focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
        >
          Skip to main content
        </a>
        <SiteConfigProvider value={toPublicSiteConfig(config)}>
          <SiteBanners maintenance={config.maintenance} announcement={config.homepage.announcement} />
          <Header />
          <main id="main-content" className="flex-1">
            {children}
          </main>
          <SiteFooter />
        </SiteConfigProvider>
        <AdSenseScript />
      </body>
    </html>
  );
}
