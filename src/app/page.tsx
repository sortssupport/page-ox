import { Suspense } from "react";
import type { Metadata } from "next";
import { AdSlot } from "@/components/ads/AdSlot";
import { AllToolsGrid } from "@/components/home/AllToolsGrid";
import { FaqPreview, HOME_FAQS } from "@/components/home/FaqPreview";
import { Hero } from "@/components/home/Hero";
import { PopularTools } from "@/components/home/PopularTools";
import { WhyChoose } from "@/components/home/WhyChoose";
import { HomeJsonLd, JsonLd, faqJsonLd } from "@/components/seo/JsonLd";
import { getSiteConfig } from "@/lib/server/siteConfig";
import { siteConfig } from "@/lib/site";

const description =
  "Free PDF tools online: merge PDF, split PDF, compress PDF, PDF to Word, Word to PDF, PDF to JPG, PDF to PNG and more. Fast, private browser-based tools from Page Xo.";

export async function generateMetadata(): Promise<Metadata> {
  const { seo } = await getSiteConfig();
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

      <Suspense fallback={<Hero />}>
        <ConfiguredHero />
      </Suspense>

      <div className="container-page">
        <AdSlot id="home-hero-below" className="my-8" />
      </div>

      <Suspense fallback={<PopularTools />}>
        <ConfiguredPopularTools />
      </Suspense>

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

async function ConfiguredHero() {
  const { homepage } = await getSiteConfig();
  return <Hero title={homepage.heroTitle || undefined} subtitle={homepage.heroSubtitle || undefined} />;
}

async function ConfiguredPopularTools() {
  const { homepage } = await getSiteConfig();
  if (!homepage.showPopularTools) return null;
  return <PopularTools featuredTools={homepage.featuredTools} ctaLabel={homepage.ctaLabel} />;
}
