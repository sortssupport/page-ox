import type { Metadata } from "next";
import { AdSlot } from "@/components/ads/AdSlot";
import Link from "next/link";
import { PageShell, Prose } from "@/components/layout/PageShell";
import { siteConfig } from "@/lib/site";
import { DEFAULT_MAX_FILE_SIZE_MB } from "@/lib/tools";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: `The terms that apply when you use ${siteConfig.name}'s free online PDF tools, including acceptable use, file limits and liability.`,
  alternates: { canonical: "/terms" },
  openGraph: { title: `Terms of Service - ${siteConfig.name}`, url: "/terms", type: "website" },
};

export default function TermsPage() {
  return (
    <PageShell
      eyebrow="Legal"
      title="Terms of Service"
      intro="Last updated: December 8, 2026"
      breadcrumbs={[{ label: "Terms of Service" }]}
      adPage="terms"
    >
      <Prose>
        <p>
          Welcome to {siteConfig.name}. By accessing or using this website and its tools (the &quot;Service&quot;), you
          agree to these Terms. If you do not agree, please do not use the Service.
        </p>

        <h2>1. The Service</h2>
        <p>
          {siteConfig.name} provides free online tools for working with PDF files, such as merging, splitting,
          compressing, rotating, converting and watermarking. Tools run in your web browser on your own device. We may
          add, change or remove tools and features at any time.
        </p>

        <h2>2. Your files and content</h2>
        <ul>
          <li>You keep full ownership of any files you process. We claim no rights over them.</li>
          <li>
            Files are processed locally in your browser and are not uploaded to our servers, except for Word to PDF,
            which converts your .docx on our server and deletes it afterward. See our{" "}
            <Link href="/privacy">Privacy Policy</Link>.
          </li>
          <li>
            You are responsible for having the right to use, modify and convert the files you process, and for keeping
            your own backups.
          </li>
        </ul>

        <h2>3. Acceptable use</h2>
        <p>You agree not to:</p>
        <ul>
          <li>Use the Service for anything unlawful, or to process content you have no right to use</li>
          <li>Attempt to disrupt, overload, probe or gain unauthorised access to the Service or its infrastructure</li>
          <li>Use automated means to scrape or abuse the website in a way that harms other users</li>
          <li>Copy or resell the Service as your own product without our written permission</li>
        </ul>

        <h2>4. Usage limits</h2>
        <p>
          Tools support files up to {DEFAULT_MAX_FILE_SIZE_MB} MB by default. Because processing happens on your device,
          results also depend on your browser, device memory and the structure of each file. Some files, particularly
          password-protected, corrupted or unusual PDFs, may not be processable.
        </p>

        <h2>5. Advertising</h2>
        <p>
          The Service is free and may display advertisements to cover costs. Ads are provided by third parties and are
          subject to their own terms and privacy practices. We are not responsible for the content of third-party ads or
          the websites they lead to.
        </p>

        <AdSlot id="terms-middle" className="my-10" />

        <h2>6. Intellectual property</h2>
        <p>
          The website design, text, logos and software that make up the Service are owned by {siteConfig.name} or its
          licensors and are protected by applicable laws. Open source components are used under their respective
          licences.
        </p>

        <h2>7. No warranty</h2>
        <p>
          The Service is provided &quot;as is&quot; and &quot;as available&quot; without warranties of any kind,
          express or implied, including fitness for a particular purpose, accuracy or uninterrupted availability. See
          our <Link href="/disclaimer">Disclaimer</Link> for details about conversion quality and results.
        </p>

        <h2>8. Limitation of liability</h2>
        <p>
          To the fullest extent permitted by law, {siteConfig.name} and its operators will not be liable for any
          indirect, incidental, special or consequential damages, or for any loss of data, profit or business, arising
          from your use of or inability to use the Service. Always check the output before relying on it and keep a copy
          of your original files.
        </p>

        <h2>9. Third-party links</h2>
        <p>
          The Service may link to external websites. We do not control and are not responsible for their content or
          practices.
        </p>

        <h2>10. Changes to the Service and terms</h2>
        <p>
          We may update these Terms from time to time. The date above shows the latest revision. By continuing to use
          the Service after changes are posted, you accept the updated Terms.
        </p>

        <h2>11. Termination</h2>
        <p>
          We may suspend or restrict access to the Service for anyone who violates these Terms or misuses the website.
        </p>

        <h2>12. Contact</h2>
        <p>
          Questions about these Terms? Email <a href={`mailto:${siteConfig.contactEmail}`}>{siteConfig.contactEmail}</a>{" "}
          or use our <Link href="/contact">contact page</Link>.
        </p>
      </Prose>
    </PageShell>
  );
}
