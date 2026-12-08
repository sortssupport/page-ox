import type { Metadata } from "next";
import { AdSlot } from "@/components/ads/AdSlot";
import Link from "next/link";
import { Clock, Mail, MessageCircleQuestion } from "lucide-react";
import { ContactForm } from "@/components/contact/ContactForm";
import { PageShell } from "@/components/layout/PageShell";
import { Card, CardDescription, CardTitle } from "@/components/ui/Card";
import { siteConfig } from "@/lib/site";

export const metadata: Metadata = {
  title: "Contact Page Xo for PDF Tool Help and Feedback",
  description: `Contact the ${siteConfig.name} team for PDF tool support, bug reports, feature requests or privacy questions. Send us a message or email ${siteConfig.contactEmail}.`,
  alternates: { canonical: "/contact" },
  openGraph: { title: `Contact ${siteConfig.name}`, url: "/contact", type: "website" },
};

export default function ContactPage() {
  return (
    <PageShell
      eyebrow="Support"
      title="Contact us"
      intro="Questions, bug reports or ideas for a new tool? Write to us and we will do our best to help."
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
          <Card>
            <span className="flex size-10 items-center justify-center rounded-xl bg-blue-soft text-blue">
              <Clock className="size-5" aria-hidden="true" />
            </span>
            <CardTitle className="mt-3">Reporting a problem?</CardTitle>
            <CardDescription className="mt-1">
              Tell us which tool you used, your browser and what went wrong. Please do not attach confidential
              documents - files you process in the browser stay on your device and we cannot see them.
            </CardDescription>
          </Card>
          <AdSlot id="contact-middle" />
        </aside>
      </div>
    </PageShell>
  );
}
