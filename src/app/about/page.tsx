import type { Metadata } from "next";
import { AdSlot } from "@/components/ads/AdSlot";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { PageShell, Prose } from "@/components/layout/PageShell";
import { JsonLd } from "@/components/seo/JsonLd";
import { absoluteUrl, siteConfig } from "@/lib/site";

export const metadata: Metadata = {
  title: "About Us - Free Online PDF Tools by SORTS ToolStack",
  description: `Learn about ${siteConfig.name}, the free online PDF platform from SORTS ToolStack. Merge, split, compress, convert and edit PDFs in your browser, without installing software.`,
  alternates: { canonical: "/about" },
  openGraph: { title: `About ${siteConfig.name}`, url: "/about", type: "website" },
};

const SORTS_PLATFORMS = [
  {
    name: "DevTools",
    url: "https://devtools.sortstoolstack.in/",
    text: "Developer-focused tools that simplify coding, development, and technical tasks.",
  },
  {
    name: "IMVORA",
    url: "https://imvora.sortstoolstack.in/",
    text: "Simple and accessible image editing, conversion, and image-processing tools.",
  },
  {
    name: "NUMIX",
    url: "https://numix.sortstoolstack.in/",
    text: "Everyday calculators and converters designed to make calculations quick and easy.",
  },
  {
    name: "PAGEOX",
    url: "https://pageox.sortstoolstack.in/",
    text: "Digital document and PDF tools to simplify everyday document-related tasks.",
  },
  {
    name: "PLAGIX",
    url: "https://plagix.sortstoolstack.in/",
    text: "Tools designed to support plagiarism checking and originality-related workflows.",
  },
  {
    name: "PULSEGRID",
    url: "https://pulsegrid.sortstoolstack.in/",
    text: "A dedicated platform for useful digital tools and productivity solutions.",
  },
  {
    name: "SORTS ToolStack",
    url: "https://sortstoolstack.in/",
    text: "Our main platform that brings our digital tools and services together.",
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
          publisher: {
            "@type": "Organization",
            name: "SORTS ToolStack",
            url: siteConfig.companyUrl,
            email: siteConfig.contactEmail,
          },
        }}
      />
      <PageShell
        eyebrow="About us"
        title={`About ${siteConfig.name}`}
        intro="Making PDF management simple for everyone."
        breadcrumbs={[{ label: "About" }]}
        adPage="about"
      >
        <Prose>
          <p>
            Welcome to <strong>{siteConfig.name}</strong>, your all-in-one online platform for managing PDF documents.
            Our mission is to make everyday PDF tasks simple, fast, accessible and convenient for everyone.
          </p>
          <p>
            Whether you are a student, professional, business owner, educator or everyday internet user,{" "}
            {siteConfig.name} provides easy-to-use PDF tools to help you manage your documents without complicated
            software installations.
          </p>

          <h2>What we offer</h2>
          <p>{siteConfig.name} provides a growing collection of free online PDF tools, including:</p>
          <ul>
            <li>
              <strong>
                <Link href="/merge-pdf">Merge PDF</Link>:
              </strong>{" "}
              Combine multiple PDF files into one document.
            </li>
            <li>
              <strong>
                <Link href="/split-pdf">Split PDF</Link>:
              </strong>{" "}
              Separate PDF documents into individual files.
            </li>
            <li>
              <strong>
                <Link href="/compress-pdf">Compress PDF</Link>:
              </strong>{" "}
              Reduce PDF file sizes for easier sharing and storage.
            </li>
            <li>
              <strong>
                <Link href="/organize-pdf">Organize PDF</Link>:
              </strong>{" "}
              Reorder, rotate, extract and delete PDF pages.
            </li>
            <li>
              <strong>PDF conversion:</strong> Convert PDF files to <Link href="/pdf-to-jpg">JPG</Link>,{" "}
              <Link href="/pdf-to-png">PNG</Link>, <Link href="/pdf-to-word">Word</Link> and other supported formats.
            </li>
            <li>
              <strong>Document editing:</strong> Add <Link href="/add-watermark-to-pdf">watermarks</Link>, manage{" "}
              <Link href="/edit-pdf-metadata">metadata</Link>, <Link href="/add-pdf-bookmarks">bookmarks</Link> and
              more.
            </li>
          </ul>
          <p>
            We continuously work to improve our tools and expand our collection to meet everyday document management
            needs. See the full list on the <Link href="/tools">all tools</Link> page.
          </p>

          <h2>Our commitment to privacy</h2>
          <p>Your document privacy matters to us.</p>
          <p>
            {siteConfig.name} is designed with browser-based document processing for supported tools. Your documents
            are processed directly in your browser rather than being uploaded to a conversion server.
          </p>
          <p>
            We aim to provide a convenient document management experience while keeping user privacy at the center of
            our platform. Read our <Link href="/privacy">privacy policy</Link> for details.
          </p>

          <h2>Our mission</h2>
          <p>
            Our mission is to make PDF tools accessible to everyone, regardless of technical knowledge or experience.
          </p>
          <p>
            We believe that managing documents should be simple, straightforward and available whenever you need it.
          </p>

          <h2>Why choose {siteConfig.name}?</h2>
          <ul>
            <li>Free online PDF tools with zero hidden paywalls or watermarks.</li>
            <li>Simple and user-friendly interface designed for fast everyday workflows.</li>
            <li>No complicated software installation for browser-based tools.</li>
            <li>Client-side document processing that keeps your files on your own device.</li>
            <li>Tools accessible across supported desktop and mobile browsers.</li>
            <li>Continuously improving features and functionality backed by SORTS ToolStack.</li>
          </ul>

          <h2>How our client-side PDF engine works</h2>
          <p>
            Every tool on {siteConfig.name} runs directly inside your browser using modern WebAssembly and JavaScript
            document libraries. When you merge, split, compress, rotate, or convert a PDF, the bytes are read from your
            local memory, processed on your CPU, and saved back to your device without ever touching a remote upload
            server. This architecture protects confidential contracts, invoices, academic papers, and personal records.
          </p>

          <h2>Our vision</h2>
          <p>
            We aim to build a reliable online destination for document management by providing useful tools, improving
            user experience and making everyday digital tasks easier.
          </p>
          <p>
            <strong>{siteConfig.name} – Every PDF Tool You Need, Right in Your Browser.</strong>
          </p>
          <p>Thank you for choosing {siteConfig.name}.</p>
        </Prose>

        <AdSlot id="about-middle" className="mt-10" />

        <Prose className="mt-10">
          <h2>About SORTS ToolStack</h2>
          <p>
            <strong>
              <a href={siteConfig.companyUrl}>SORTS ToolStack</a> – Making Technology, Knowledge, and Digital Tools Easy
              for Everyone.
            </strong>
          </p>
          <p>
            {siteConfig.name} is part of SORTS ToolStack, a growing digital platform dedicated to making everyday
            technology easier, more accessible, and more useful for everyone.
          </p>
          <p>
            Our primary focus is on students, teachers, educators, developers, and everyday users. We aim to provide
            simple, reliable, and user-friendly digital tools that help people learn new skills, improve productivity,
            solve everyday problems, and explore new possibilities.
          </p>
          <p>
            We believe that technology should be easy to access and simple to use, without unnecessary complexity or
            barriers.
          </p>

          <h3>Our platforms</h3>
          <p>SORTS ToolStack brings together seven dedicated platforms, each designed to serve different digital needs.</p>
          <ol>
            {SORTS_PLATFORMS.map((platform) => (
              <li key={platform.name}>
                <strong>
                  <a href={platform.url}>{platform.name}</a>
                </strong>{" "}
                – {platform.text}
              </li>
            ))}
          </ol>

          <h3>Our mission</h3>
          <p>
            Our mission is to make useful digital technology accessible to everyone, especially students and teachers.
            We aim to:
          </p>
          <ul>
            <li>Make learning and knowledge easier to access.</li>
            <li>Help students and teachers with practical digital tools.</li>
            <li>Simplify everyday tasks through technology.</li>
            <li>Create user-friendly applications that anyone can understand.</li>
            <li>Encourage digital learning, creativity, and productivity.</li>
            <li>Continuously improve our platforms based on user feedback.</li>
          </ul>

          <h3>Our commitment to users</h3>
          <p>
            <strong>Free and accessible tools.</strong> We aim to make our tools available without charging users for
            basic access. We want everyone to benefit from useful technology without unnecessary financial barriers.
          </p>
          <p>
            <strong>Privacy and data protection.</strong> We respect your privacy. We aim to minimize data collection and
            protect user information. Where tools support browser-based processing, files are processed locally without
            requiring uploads to our servers. Please refer to our <Link href="/privacy">Privacy Policy</Link> for
            individual tool details.
          </p>
          <p>
            <strong>User-friendly experience.</strong> Our platforms are designed with simplicity in mind. We focus on
            clean interfaces, easy navigation, and straightforward functionality.
          </p>
          <p>
            <strong>Continuous improvement.</strong> We regularly work to improve our applications, fix technical issues,
            introduce useful features, and make the overall experience better.
          </p>

          <h3>Our vision</h3>
          <p>
            We envision a future where students, teachers, developers, and everyday users can access useful digital
            tools in one convenient ecosystem. SORTS ToolStack is built with a simple belief:
          </p>
          <p>
            <strong>
              Technology should make life easier, knowledge should be accessible, and useful tools should be available
              to everyone.
            </strong>
          </p>
          <p>Thank you for being part of SORTS ToolStack.</p>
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
