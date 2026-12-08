import type { Metadata } from "next";
import { Fragment } from "react";
import { AdSlot } from "@/components/ads/AdSlot";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { JsonLd, faqJsonLd } from "@/components/seo/JsonLd";
import { ToolCard } from "@/components/tools/ToolCard";
import { ToolSearch } from "@/components/tools/ToolSearch";
import { Card } from "@/components/ui/Card";
import { absoluteUrl, siteConfig } from "@/lib/site";
import { getConfiguredTools } from "@/lib/admin/config";
import { getSiteConfig } from "@/lib/server/siteConfig";
import { ALL_TOOLS, TOOL_CATEGORIES } from "@/lib/tools";

const title = "All PDF Tools - Free Online PDF Tools";
const description = `Browse all ${ALL_TOOLS.length} free PDF tools from ${siteConfig.name}: merge, split, compress, rotate, convert and edit PDF files, almost all of them right in your browser.`;

export const metadata: Metadata = {
  title,
  description,
  keywords: ["pdf tools", "online pdf tools", "free pdf tools", "merge pdf", "split pdf", "compress pdf", "convert pdf"],
  alternates: { canonical: "/tools" },
  openGraph: {
    title: `${title} | ${siteConfig.name}`,
    description,
    url: absoluteUrl("/tools"),
    type: "website",
    siteName: siteConfig.name,
  },
  twitter: { card: "summary_large_image", title: `${title} | ${siteConfig.name}`, description },
};

const FAQS = [
  {
    question: "Are these PDF tools really free?",
    answer: `Yes. Every tool on ${siteConfig.name} is free to use, with no sign-up, no watermarks added to your files and no daily task limit.`,
  },
  {
    question: "Are my files uploaded to a server?",
    answer:
      "Only for Word to PDF. Every other tool runs inside your browser, so your PDFs, images and documents stay on your device. Word to PDF sends the .docx to our conversion server, which deletes it right after converting.",
  },
  {
    question: "Which tool should I use to make a PDF smaller?",
    answer:
      "Use Compress PDF. If you only need part of a document, Extract PDF Pages or Delete PDF Pages can also reduce the size by removing pages you do not need.",
  },
  {
    question: "Can I use these tools on my phone?",
    answer:
      "Yes. The tools work in modern mobile browsers. Very large files may be slow on older phones because the processing happens on the device.",
  },
];

export default async function ToolsPage() {
  const config = await getSiteConfig();
  const enabledTools = getConfiguredTools(config);
  const ordered = ALL_TOOLS.filter((tool) => enabledTools.some((t) => t.id === tool.id));
  const itemList = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Page Xo tools",
    itemListElement: ordered.map((tool, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: tool.name,
      url: absoluteUrl(tool.href),
    })),
  };

  return (
    <div className="container-page py-8 sm:py-12">
      <JsonLd data={itemList} />
      <JsonLd data={faqJsonLd(FAQS)} />

      <header className="mx-auto max-w-3xl text-center">
        <Breadcrumbs className="mb-6 flex justify-center" items={[{ label: "All Tools" }]} />
        <h1 className="text-3xl font-extrabold text-navy sm:text-4xl">All PDF tools</h1>
        <p className="mt-3 text-base leading-relaxed text-muted sm:text-lg">
          {ordered.length} free tools to organize, convert and edit PDF files. Almost everything runs in your browser, so
          your documents stay private.
        </p>
        <div className="mx-auto mt-6 max-w-xl">
          <ToolSearch placeholder="Search tools, e.g. merge or compress" />
        </div>
      </header>

      <AdSlot id="tools-top" className="mt-10" />

      <div className="mt-12 space-y-12">
        {TOOL_CATEGORIES.filter((c) => ordered.some((tool) => tool.category === c.id)).map((category, index) => {
          const tools = ordered.filter((tool) => tool.category === category.id);
          return (
            <Fragment key={category.id}>
              {index === 2 && <AdSlot id="tools-middle" />}
              <section aria-labelledby={`cat-${category.id}`}>
                <div className="mb-5">
                  <h2 id={`cat-${category.id}`} className="text-2xl font-bold text-navy">
                    {category.name}
                  </h2>
                  <p className="mt-1 text-sm text-muted">{category.description}</p>
                </div>
                <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {tools.map((tool) => (
                    <li key={tool.id}>
                      <ToolCard tool={tool} />
                    </li>
                  ))}
                </ul>
              </section>
            </Fragment>
          );
        })}
      </div>

      <AdSlot id="tools-bottom" className="mt-12" />

      <section aria-labelledby="about-tools" className="mx-auto mt-16 max-w-3xl">
        <h2 id="about-tools" className="text-2xl font-bold text-navy">
          Online PDF tools that respect your privacy
        </h2>
        <div className="mt-4 space-y-4 leading-relaxed text-navy-soft">
          <p>
            {siteConfig.name} brings the everyday PDF jobs into one place: joining reports, cutting a long file into
            chapters, shrinking an attachment so it fits in an email, fixing sideways scans and stamping a watermark on a
            draft. There is nothing to install and no account to create.
          </p>
          <p>
            Because the work happens in your browser tab, a document never travels to a server (Word to PDF, which needs a
            full layout engine, is the one clearly marked exception). That makes the tools a
            good fit for contracts, invoices, ID scans and anything else you would rather keep to yourself. When you
            close the tab, everything is gone.
          </p>
          <p>
            Converting between formats is just as simple: turn pages into JPG images, build a PDF from photos, create a
            PDF from a Word document or pull the text of a PDF into an editable Word file. Each tool explains what it
            can and cannot preserve, so you know what to expect before you download.
          </p>
        </div>

        <h2 className="mt-10 text-2xl font-bold text-navy">Frequently asked questions</h2>
        <Card padding="none" className="mt-4 divide-y divide-border">
          {FAQS.map((faq) => (
            <details key={faq.question} className="group p-5">
              <summary className="cursor-pointer list-none font-semibold text-navy marker:content-none">
                <span className="flex items-start justify-between gap-4">
                  {faq.question}
                  <span aria-hidden="true" className="text-blue transition-transform group-open:rotate-45">
                    +
                  </span>
                </span>
              </summary>
              <p className="mt-3 leading-relaxed text-navy-soft">{faq.answer}</p>
            </details>
          ))}
        </Card>
      </section>
    </div>
  );
}
