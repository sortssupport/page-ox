import type { Metadata } from "next";
import { AdSlot } from "@/components/ads/AdSlot";
import { AllToolsGrid } from "@/components/home/AllToolsGrid";
import { FaqPreview, HOME_FAQS } from "@/components/home/FaqPreview";
import { Hero } from "@/components/home/Hero";
import { PopularTools } from "@/components/home/PopularTools";
import { WhyChoose } from "@/components/home/WhyChoose";
import { HomeJsonLd, JsonLd, faqJsonLd } from "@/components/seo/JsonLd";
import { siteConfig } from "@/lib/site";

export const metadata: Metadata = {
  title: { absolute: `${siteConfig.name} - Free Online PDF Tools` },
  description:
    "Free PDF tools online: merge PDF, split PDF, compress PDF, PDF to Word, Word to PDF, PDF to JPG, PDF to PNG and more. Fast, private browser-based tools from Page Xo.",
  keywords: [...siteConfig.keywords],
  alternates: { canonical: "/" },
  openGraph: {
    title: `${siteConfig.name} - Free Online PDF Tools`,
    description:
      "Merge, split, compress, convert and edit PDFs online. Free PDF tools that run in your browser.",
    url: "/",
    type: "website",
    siteName: siteConfig.name,
  },
};

export default function HomePage() {
  return (
    <>
      <HomeJsonLd />
      <JsonLd data={faqJsonLd(HOME_FAQS)} />

      <Hero />

      <div className="container-page">
        <AdSlot id="home-hero-below" className="my-8" />
      </div>

      <PopularTools />
      <AllToolsGrid />
      <WhyChoose />

      <div className="container-page">
        <AdSlot id="home-footer-above" className="mb-10" />
      </div>

      <FaqPreview />
    </>
  );
}
