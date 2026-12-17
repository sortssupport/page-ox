import type { Metadata } from "next";
import { AdSlot } from "@/components/ads/AdSlot";
import Link from "next/link";
import { Mail, MessageCircleQuestion } from "lucide-react";
import { ContactForm } from "@/components/contact/ContactForm";
import { PageShell, Prose } from "@/components/layout/PageShell";
import { Card, CardDescription, CardTitle } from "@/components/ui/Card";
import { siteConfig } from "@/lib/site";

export const metadata: Metadata = {
  title: "Contact Us for PDF Tool Help and Feedback",
  description: `Contact the ${siteConfig.name} and SORTS ToolStack support team for technical help, bug reports, feature requests or privacy questions. Email ${siteConfig.contactEmail}.`,
  alternates: { canonical: "/contact" },
  openGraph: { title: `Contact ${siteConfig.name}`, url: "/contact", type: "website" },
};

export default function ContactPage() {
  return (
    <PageShell
      eyebrow="Support"
      title="Contact us"
      intro="We're here to help! Questions, technical issues, suggestions or feedback - write to us any time."
      breadcrumbs={[{ label: "Contact" }]}
      width="wide"
      adPage="contact"
    >
      <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
        <Card padding="lg">
          <h2 className="text-2xl font-extrabold text-navy">Send us a message</h2>
          <p className="mt-2 mb-6 text-sm leading-relaxed text-muted">
            Fill in the form and we will prepare an email to {siteConfig.contactEmail} in your own email app.
          </p>
          <ContactForm />
        </Card>

        <aside className="space-y-4" aria-label="Other ways to get help">
          <Card>
            <span className="flex size-10 items-center justify-center rounded-xl bg-blue-soft text-blue">
              <Mail className="size-5" aria-hidden="true" />
            </span>
            <CardTitle className="mt-3">Email</CardTitle>
            <CardDescription className="mt-1">
              For any assistance, please contact our support team at{" "}
              <a href={`mailto:${siteConfig.contactEmail}`} className="font-semibold text-blue hover:underline">
                {siteConfig.contactEmail}
              </a>
            </CardDescription>
          </Card>
          <Card>
            <span className="flex size-10 items-center justify-center rounded-xl bg-blue-soft text-blue">
              <MessageCircleQuestion className="size-5" aria-hidden="true" />
            </span>
            <CardTitle className="mt-3">Check the FAQ first</CardTitle>
            <CardDescription className="mt-1">
              Many questions about file limits, compression and privacy are answered in our{" "}
              <Link href="/faq" className="font-semibold text-blue hover:underline">
                FAQ
              </Link>
              .
            </CardDescription>
          </Card>
          <AdSlot id="contact-middle" />
        </aside>
      </div>

      <Prose className="mt-12">
        <p>
          At <a href={siteConfig.companyUrl}>SORTS ToolStack</a>, user satisfaction and trust are important to us.
          Whether you have a question, need technical assistance, want to report a problem, have a suggestion, or
          experience an issue while using {siteConfig.name} or any of our platforms, we are here to help.
        </p>
        <p>
          We build and maintain our platforms with a commitment to providing a safe, simple, and reliable user
          experience.
        </p>

        <h2>How can we help you?</h2>
        <p>You can contact us regarding:</p>
        <ul>
          <li>Technical issues or application errors.</li>
          <li>Problems with any of our tools or services.</li>
          <li>Privacy and data protection questions.</li>
          <li>Suggestions for new features and improvements.</li>
          <li>Reporting incorrect results or unexpected behaviour.</li>
          <li>Website accessibility and usability issues.</li>
          <li>Feedback, complaints, or general enquiries.</li>
        </ul>

        <h2>Report an issue</h2>
        <p>If you experience any problem while using our applications, please email us with:</p>
        <ol>
          <li>The name of the platform you are using (for example, {siteConfig.name}) and the tool.</li>
          <li>A brief description of the issue.</li>
          <li>Steps to reproduce the problem, if possible.</li>
          <li>Screenshots or relevant details, if available.</li>
        </ol>
        <p>
          Please do not attach confidential documents. Files you process with {siteConfig.name} stay in your browser,
          so we cannot see them.
        </p>
        <p>
          Our team will review your report, investigate the issue, and work towards resolving it. If an issue affects
          our users, we aim to address it as quickly as possible and provide relevant updates whenever possible.
        </p>

        <h2>Our support commitment</h2>
        <p>
          We value every user and every suggestion. We are continuously working to improve our platforms, resolve
          reported problems, strengthen security, and provide a better experience. Your feedback helps us identify
          problems, improve existing features, and build more useful tools for everyone.
        </p>
        <h2>Response times &amp; privacy</h2>
        <p>
          We aim to respond to all support, privacy, and partnership inquiries within 1–2 business days. Because{" "}
          {siteConfig.name} processes PDFs locally in your browser without uploading files to our servers, we never have
          access to your documents. When reporting a bug, please describe the browser version, operating system, and
          approximate file size or page count rather than attaching sensitive files.
        </p>
        <p>
          You can also follow SORTS ToolStack updates on{" "}
          <a href="https://www.instagram.com/sortstoolstack.in/" target="_blank" rel="noopener noreferrer">
            Instagram
          </a>{" "}
          or explore our full suite of browser-based utilities across the SORTS ToolStack ecosystem, including developer
          utilities, image converters, text analysis tools, and everyday productivity calculators.
        </p>
        <p>
          <strong>We listen. We improve. We build for everyone.</strong>
        </p>
        <p>
          Thank you for choosing SORTS ToolStack.
          <br />
          <strong>SORTS ToolStack Support Team</strong>
          <br />
          Email: <a href={`mailto:${siteConfig.contactEmail}`}>{siteConfig.contactEmail}</a>
        </p>
      </Prose>
    </PageShell>
  );
}
