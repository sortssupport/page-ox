import type { Metadata } from "next";
import { AdSlot } from "@/components/ads/AdSlot";
import Link from "next/link";
import { Alert } from "@/components/ui/Alert";
import { PageShell, Prose } from "@/components/layout/PageShell";
import { siteConfig } from "@/lib/site";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: `How ${siteConfig.name} protects your privacy: most PDF tools run in your browser; Word to PDF uses temporary LibreOffice conversion. Files are never permanently stored or shared with advertisers.`,
  alternates: { canonical: "/privacy" },
  openGraph: { title: `Privacy Policy - ${siteConfig.name}`, url: "/privacy", type: "website" },
};

export default function PrivacyPage() {
  return (
    <PageShell
      eyebrow="Legal"
      title="Privacy Policy"
      intro="Last updated: December 8, 2026"
      breadcrumbs={[{ label: "Privacy Policy" }]}
      adPage="privacy"
    >
      <Alert variant="success" title="The short version" className="mb-8">
        Most PDF and image tools run entirely in your browser. Word to PDF uses a temporary server-side LibreOffice
        conversion, then deletes the upload. Files are never permanently stored or shared with advertisers.
      </Alert>

      <Prose>
        <p>
          This policy explains what information {siteConfig.name} (&quot;we&quot;, &quot;us&quot;) handles when you
          use {siteConfig.url.replace(/^https?:\/\//, "")}. We designed the service so that we need as little
          information about you as possible.
        </p>

        <h2>1. Your files</h2>
        <ul>
          <li>
            <strong>Browser-side processing (most tools).</strong> Merging, splitting, compressing, rotating, image
            conversion and similar operations run inside your web browser using your device&apos;s own resources and are
            not uploaded for processing.
          </li>
          <li>
            <strong>Word to PDF exception.</strong> Accurate DOCX layout requires LibreOffice (or Gotenberg). Those
            uploads are sent only to our conversion endpoint, written to a temporary directory, converted, and deleted
            afterward. We do not keep a document archive.
          </li>
          <li>
            <strong>No permanent storage.</strong> Browser tools keep files in memory only while you use them. Server
            conversions use short-lived temp files that are removed when the request finishes. Results are saved only
            when you choose to download them.
          </li>
          <li>
            <strong>Not sent to advertisers.</strong> Your documents, file names and file contents are never provided to
            advertising networks or any other third party.
          </li>
        </ul>

        <h2>2. Information we may collect</h2>
        <p>
          We do not require an account and we do not ask for your name or email to use the tools. Like most websites,
          our hosting provider may keep standard technical logs (such as IP address, browser type, pages requested and
          timestamps) for security, abuse prevention and reliability. These logs do not contain your documents.
        </p>
        <p>
          If you contact us by email, we receive the information you choose to include in your message and use it only to
          reply to you.
        </p>

        <h2>3. Cookies, local storage and advertising</h2>
        <p>
          The site may display advertisements from Google AdSense or similar networks to help cover running costs. Ad
          networks may use cookies or similar technologies to show relevant ads and measure performance, based on your
          browsing activity and not on your documents. Ads are never placed inside the file upload area and have no
          access to files you process.
        </p>
        <p>
          You can manage personalised advertising in your Google account&apos;s ad settings or at{" "}
          <a href="https://www.aboutads.info" rel="noopener noreferrer" target="_blank">
            aboutads.info
          </a>
          , and you can block or delete cookies in your browser settings. Where required by law, we will ask for your
          consent before personalised ads are shown.
        </p>
        <p>
          Some features may use your browser&apos;s local storage for site preferences. This data stays on your device
          and does not include your files.
        </p>

        <AdSlot id="privacy-middle" className="my-10" />

        <h2>4. How we use information</h2>
        <ul>
          <li>To operate, secure and improve the website and its tools</li>
          <li>To respond to messages you send us</li>
          <li>To display advertising that supports the free service</li>
          <li>To comply with legal obligations</li>
        </ul>

        <h2>5. Sharing</h2>
        <p>
          We do not sell your personal information. We share limited technical data only with service providers that help
          us run the site (for example hosting and advertising partners) or when required by law.
        </p>

        <h2>6. Data security</h2>
        <p>
          The site is served over an encrypted HTTPS connection. Files you process with browser-based tools stay on your
          device, so they are never exposed to transfer or storage risks on our side. Word to PDF uploads are sent over
          HTTPS, kept only in a temporary folder while they are converted, and deleted afterward. No online service can guarantee absolute security, so keep
          your browser and device up to date.
        </p>

        <h2>7. Children</h2>
        <p>
          {siteConfig.name} is a general-purpose tool and is not directed at children under 13. We do not knowingly
          collect personal information from children.
        </p>

        <h2>8. Your rights</h2>
        <p>
          Depending on where you live, you may have the right to access, correct or delete personal information we hold
          about you, or to object to certain processing. Because we hold very little personal data, requests are usually
          simple to handle. Contact us to make a request.
        </p>

        <h2>9. External links</h2>
        <p>
          Our pages may link to other websites. We are not responsible for their content or privacy practices, so please
          review their policies.
        </p>

        <h2>10. Changes to this policy</h2>
        <p>
          We may update this policy from time to time. The &quot;last updated&quot; date at the top shows the latest
          revision. Continued use of the site means you accept the updated policy.
        </p>

        <h2>11. Contact</h2>
        <p>
          Questions about privacy? Email{" "}
          <a href={`mailto:${siteConfig.contactEmail}`}>{siteConfig.contactEmail}</a> or visit our{" "}
          <Link href="/contact">contact page</Link>. See also our <Link href="/terms">Terms of Service</Link> and{" "}
          <Link href="/disclaimer">Disclaimer</Link>.
        </p>
      </Prose>
    </PageShell>
  );
}
