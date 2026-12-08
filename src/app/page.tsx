import type { Metadata } from "next";
import { AdSlot } from "@/components/ads/AdSlot";
import { AllToolsGrid } from "@/components/home/AllToolsGrid";
import { FaqPreview, HOME_FAQS } from "@/components/home/FaqPreview";
import { Hero } from "@/components/home/Hero";
import { PopularTools } from "@/components/home/PopularTools";
import { WhyChoose } from "@/components/home/WhyChoose";
import { HomeJsonLd, JsonLd, faqJsonLd } from "@/components/seo/JsonLd";
import { DEFAULT_ADMIN_CONFIG } from "@/lib/admin/defaults";
import { siteConfig } from "@/lib/site";

const description =
  "Free browser-based PDF tools to merge, split, compress, convert Word and images, and edit documents. Process files locally without uploads or an account.";

export function generateMetadata(): Metadata {
  const { seo } = DEFAULT_ADMIN_CONFIG;
  const title = seo.defaultTitle || `${siteConfig.name} - Free Online PDF Tools`;
  return {
    title: { absolute: title },
    description,
    keywords: seo.defaultKeywords.length > 0 ? seo.defaultKeywords : [...siteConfig.keywords],
    alternates: { canonical: "/" },
    openGraph: {
      title,
      description:
        "Merge, split, compress, convert and edit PDFs online. Free PDF tools that run in your browser.",
      url: "/",
      type: "website",
      siteName: siteConfig.name,
    },
  };
}

export default function HomePage() {
  return (
    <>
      <HomeJsonLd />
      <JsonLd data={faqJsonLd(HOME_FAQS)} />

      <Hero
        title={DEFAULT_ADMIN_CONFIG.homepage.heroTitle}
        subtitle={DEFAULT_ADMIN_CONFIG.homepage.heroSubtitle}
      />

      <div className="container-page">
        <AdSlot id="home-hero-below" className="my-8" />
      </div>

      {DEFAULT_ADMIN_CONFIG.homepage.showPopularTools && (
        <PopularTools
          featuredTools={DEFAULT_ADMIN_CONFIG.homepage.featuredTools}
          ctaLabel={DEFAULT_ADMIN_CONFIG.homepage.ctaLabel}
        />
      )}

      {/* Outside the Suspense boundary so the fallback does not ship a second copy of the unit. */}
      <div className="container-page">
        <AdSlot id="home-popular-tools" className="-mt-6 mb-10" />
      </div>

      <AllToolsGrid />
      <WhyChoose />

      <div className="container-page">
        <AdSlot id="home-footer-above" className="mb-10" />
      </div>

      <FaqPreview />
    </>
  );
}
