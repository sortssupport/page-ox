import type { Metadata } from "next";
import { AdSlot } from "@/components/ads/AdSlot";
import Link from "next/link";
import { Alert } from "@/components/ui/Alert";
import { PageShell, Prose } from "@/components/layout/PageShell";
import { siteConfig } from "@/lib/site";

export const metadata: Metadata = {
  title: "PDF Tool Disclaimer and Conversion Limits",
  description: `Important notes about ${siteConfig.name}: conversion quality limits, file size and device limits, and no warranty for results or third-party advertising.`,
  alternates: { canonical: "/disclaimer" },
  openGraph: { title: `Disclaimer - ${siteConfig.name}`, url: "/disclaimer", type: "website" },
};

export default function DisclaimerPage() {
  return (
    <PageShell
      eyebrow="Legal"
      title="Disclaimer"
      intro="Last updated: December 8, 2026"
      breadcrumbs={[{ label: "Disclaimer" }]}
      adPage="disclaimer"
    >
      <Alert variant="warning" title="Always review your output" className="mb-8">
        Check every converted or edited document before you rely on it, and keep a copy of your original files.
      </Alert>

      <Prose>
        <h2>General information</h2>
        <p>
          {siteConfig.name} provides free PDF tools for general use. We work hard to make them reliable, but we make no
          guarantee that the tools will be error-free, uninterrupted or suitable for any specific purpose.
        </p>

        <h2>Conversion and output quality</h2>
        <ul>
          <li>
            <strong>PDF to Word</strong> extracts text and rebuilds an editable document. Complex layouts, multi-column
            pages, tables, special fonts and scanned (image-only) PDFs may not convert exactly. Scanned files need OCR.
          </li>
          <li>
            <strong>Word to PDF</strong> uses Mammoth and jsPDF in your browser to render DOCX content. Layout, fonts,
            page breaks and embedded objects may differ from Word. Older .doc files should be saved as .docx first.
          </li>
          <li>
            <strong>Compress PDF</strong> reduces size where possible. Some files are already optimised and may not get
            smaller. Higher compression can lower image quality.
          </li>
          <li>
            <strong>PDF to JPG / JPG to PDF</strong> output depends on the quality and size settings you choose.
          </li>
        </ul>

        <h2>File size and device limits</h2>
        <p>
          Files up to 50 MB are supported by default. Because processing runs on your own device, performance and the
          largest file you can handle depend on your browser, available memory and processor. Very large or complex
          files may be slow or may fail.
        </p>

        <h2>No professional advice</h2>
        <p>
          Our tools and blog articles are for general information. They are not legal, financial or other professional
          advice. For documents with legal or official importance, verify the results yourself or consult a qualified
          professional.
        </p>

        <AdSlot id="disclaimer-middle" className="my-10" />

        <h2>Data and backups</h2>
        <p>
          We do not store your files, so we cannot recover them. You are responsible for keeping backups of your
          originals. We are not liable for any loss or damage resulting from the use of the tools.
        </p>

        <h2>Advertising and third-party links</h2>
        <p>
          The site may show advertisements and links to third-party websites. We do not endorse them and are not
          responsible for their content, products or privacy practices.
        </p>

        <h2>Trademarks</h2>
        <p>
          Product names such as PDF, Word and JPG are trademarks of their respective owners. {siteConfig.name} is not
          affiliated with or endorsed by Adobe, Microsoft or any other trademark holder.
        </p>

        <h2>Local processing &amp; user responsibility</h2>
        <p>
          All document conversions, compressions, and edits on {siteConfig.name} are executed locally in your web
          browser. While we test our tools across common PDF specifications and modern browsers, complex or
          non-standard PDFs may render differently after conversion or compression. You are solely responsible for
          reviewing output files and keeping backups of your original documents before applying permanent changes such
          as flattening, redaction, or metadata removal. {siteConfig.name} does not provide legal, financial, or
          compliance advice, and output documents should be verified before official submission or archiving.
        </p>

        <h2>More information</h2>
        <p>
          Read our <Link href="/privacy">Privacy Policy</Link> and <Link href="/terms">Terms of Service</Link>, or{" "}
          <Link href="/contact">contact us</Link> with any questions.
        </p>
      </Prose>
    </PageShell>
  );
}
