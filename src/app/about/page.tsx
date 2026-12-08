import type { Metadata } from "next";
import { AdSlot } from "@/components/ads/AdSlot";
import Link from "next/link";
import { Gauge, Lock, ShieldCheck, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardDescription, CardTitle } from "@/components/ui/Card";
import { PageShell, Prose } from "@/components/layout/PageShell";
import { JsonLd } from "@/components/seo/JsonLd";
import { absoluteUrl, siteConfig } from "@/lib/site";
import { ALL_TOOLS } from "@/lib/tools";

export const metadata: Metadata = {
  title: "About Our Free Browser PDF Tools and Mission",
  description: `Meet ${siteConfig.name}: free PDF tools that work in your browser. We build simple document tools that keep files on your device, with no uploads or account required.`,
  alternates: { canonical: "/about" },
  openGraph: { title: `About ${siteConfig.name}'s PDF Tools`, url: "/about", type: "website" },
};

const VALUES = [
  {
    icon: Lock,
    title: "Private by design",
    text: "Files are processed inside your browser. We never receive, read or store your documents.",
  },
  {
    icon: Gauge,
    title: "Fast and simple",
    text: "No installs, no sign-up and no waiting for uploads. Drop a file, choose an option, download the result.",
  },
  {
    icon: ShieldCheck,
    title: "Honest results",
    text: "If a conversion has limits or a file cannot be made smaller, we say so instead of pretending.",
  },
  {
    icon: Sparkles,
    title: "Free to use",
    text: "Every tool is free. The site may show ads to cover costs, but ads never see your documents.",
  },
] as const;

export default function AboutPage() {
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "AboutPage",
          name: `About ${siteConfig.name}`,
          url: absoluteUrl("/about"),
        }}
      />
      <PageShell
        eyebrow="About us"
        title={`About ${siteConfig.name}`}
        intro="We build free, privacy-first PDF tools that work right in your browser."
        breadcrumbs={[{ label: "About" }]}
        adPage="about"
      >
        <Prose>
          <p>
            {siteConfig.name} started with a simple frustration: handling a PDF should not mean uploading private
            documents to a stranger&apos;s server or installing heavy software. Contracts, invoices, ID scans and school
            work deserve better.
          </p>
          <p>
            So we built a set of {ALL_TOOLS.length} PDF tools that run on your own device. When you merge, split,
            compress, rotate or convert a file here, the work is done by your browser. Your document is read from your
            disk and the result is created in your browser&apos;s memory, so nothing needs to travel across the internet.
          </p>

          <h2>What you can do</h2>
          <p>
            Organize pages, combine and split documents, reduce file size, convert between PDF, images and Word, rotate
            pages and add watermarks. Each tool has a short explanation, clear limits and plain-language results.
          </p>

          <h2>How it works</h2>
          <p>
            Modern browsers are powerful enough to process documents locally. We use open web technologies to read and
            write PDF files in your browser tab. Because your own device does the work, the speed depends on your
            hardware, and very large files depend on available memory. We support files up to 50 MB by default and show
            a clear message when a file is too large.
          </p>
        </Prose>

        <AdSlot id="about-middle" className="mt-10" />

        <div className="mt-10 grid gap-4 sm:grid-cols-2">
          {VALUES.map(({ icon: Icon, title, text }) => (
            <Card key={title}>
              <span className="flex size-11 items-center justify-center rounded-xl bg-blue-soft text-blue">
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <CardTitle className="mt-4 text-lg">{title}</CardTitle>
              <CardDescription className="mt-1.5">{text}</CardDescription>
            </Card>
          ))}
        </div>

        <Prose className="mt-10">
          <h2>Our promise</h2>
          <ul>
            <li>We do not upload your files for processing.</li>
            <li>We do not sell your documents or send them to advertisers.</li>
            <li>We explain limitations honestly, including conversion quality and file size limits.</li>
            <li>We keep the tools free and easy to use.</li>
          </ul>
          <p>
            Have feedback, found a bug, or want a tool added? We would love to hear from you through the{" "}
            <Link href="/contact">contact page</Link>.
          </p>
        </Prose>

        <div className="mt-10 flex flex-wrap gap-3">
          <Button href="/tools">Explore all tools</Button>
          <Button href="/contact" variant="outline">
            Contact us
          </Button>
        </div>
      </PageShell>
    </>
  );
}
