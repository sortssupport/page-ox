import type { Metadata } from "next";
import { AdSlot } from "@/components/ads/AdSlot";
import { Fragment } from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { PageShell } from "@/components/layout/PageShell";
import { JsonLd, faqJsonLd } from "@/components/seo/JsonLd";
import { Button } from "@/components/ui/Button";
import { siteConfig } from "@/lib/site";
import { DEFAULT_MAX_FILE_SIZE_MB } from "@/lib/tools";

export const metadata: Metadata = {
  title: "PDF Tools FAQ: Processing, Conversions and Privacy",
  description: `Answers about ${siteConfig.name}: how browser-based PDF processing works, compression results, Word and image conversions, security and the ${DEFAULT_MAX_FILE_SIZE_MB} MB file limit.`,
  alternates: { canonical: "/faq" },
  openGraph: { title: `FAQ - ${siteConfig.name}`, url: "/faq", type: "website" },
};

interface FaqGroup {
  id: string;
  title: string;
  items: { question: string; answer: string }[];
}

const FAQ_GROUPS: FaqGroup[] = [
  {
    id: "processing",
    title: "Processing",
    items: [
      {
        question: "How does Page Xo process my files?",
        answer:
          "Every tool, including Word to PDF, runs inside your web browser. When you add a file, your browser reads it from your device, processes it in memory, and creates the result locally for you to download.",
      },
      {
        question: "Do I need to create an account or install anything?",
        answer:
          "No. There is no sign-up, no software to install and no watermark. Open a tool in a modern browser such as Chrome, Edge, Firefox or Safari and start working.",
      },
      {
        question: "Why is processing slow for some files?",
        answer:
          "Because your own device does the work, speed depends on your processor, available memory and the complexity of the file. Large files with many images, or tools such as PDF to JPG on long documents, take longer. Keep the tab open until the progress bar finishes.",
      },
      {
        question: "Does it work on my phone?",
        answer:
          "Yes, the site is responsive and works on modern mobile browsers. Phones have less memory than computers, so very large files may fail or take longer. For big documents a desktop browser is recommended.",
      },
    ],
  },
  {
    id: "compression",
    title: "Compression",
    items: [
      {
        question: "How does PDF compression work?",
        answer:
          "The Compress PDF tool optimises the file structure and recompresses images and pages. You can choose a low, recommended or high setting and you will see the original size, the new size and how much was saved.",
      },
      {
        question: "Why did my PDF not get smaller?",
        answer:
          "Some PDFs are already well optimised, or consist mostly of text and vector graphics that have little left to remove. When a file cannot be made smaller, we tell you honestly instead of giving you a bigger file. You can also try deleting unneeded pages or splitting the document.",
      },
      {
        question: "Will compression reduce quality?",
        answer:
          "Stronger compression can lower the quality of images inside the PDF. Text normally stays readable. Use the low setting for documents you plan to print, and the recommended or high setting for sharing on screen or by email.",
      },
    ],
  },
  {
    id: "conversions",
    title: "Conversions",
    items: [
      {
        question: "Can I convert Word to PDF?",
        answer:
          "Yes. Word to PDF uses Mammoth and jsPDF in your browser to render .docx files. Headings, lists, tables and images are supported, but complex layouts may differ from Word. Older .doc files must be re-saved as .docx.",
      },
      {
        question: "How accurate is PDF to Word?",
        answer:
          "It builds a genuine .docx with extracted text, headings, lists and images when possible. Complex tables, columns and floating layouts often need cleanup. Scanned pages need OCR (optional in the tool). Always review the result.",
      },
      {
        question: "What formats can I convert images from?",
        answer:
          "JPG to PDF accepts JPG, PNG, WebP, GIF and BMP. PNG to PDF is dedicated to PNG files with the same page-size and margin controls. PDF to JPG and PDF to PNG turn pages into images at a DPI you choose; download pages individually or as a ZIP.",
      },
      {
        question: "Can I extract text, images or tables from a PDF?",
        answer:
          "Yes. Extract Text from PDF exports TXT or DOCX (with optional OCR for scans). Extract Images from PDF pulls embedded pictures. PDF to CSV detects tables and exports CSV files. Results depend on how the PDF was built — complex layouts may need cleanup.",
      },
    ],
  },
  {
    id: "security",
    title: "Security and privacy",
    items: [
      {
        question: "Are my files uploaded to your servers?",
        answer:
          "No. All tools process your files in your browser, so documents are not sent to our servers and we cannot see, store or recover them. We never share your files with advertisers.",
      },
      {
        question: "How can I verify my files are not uploaded?",
        answer:
          "Load a tool page, switch off your internet connection, and run the tool. If it still works, the processing is local. You can also watch the Network tab in your browser's developer tools while you process a file.",
      },
      {
        question: "Does the site show ads, and do they see my documents?",
        answer:
          "The site may show ads to cover costs, but they are kept away from the upload area and never receive your files or their contents. Read the Privacy Policy for details about cookies and advertising.",
      },
      {
        question: "Can you open password-protected PDFs?",
        answer:
          "Password-protected or restricted PDFs may not be processable. Remove the protection in the program that created the file, or ask the sender for an unprotected copy, and try again.",
      },
    ],
  },
  {
    id: "limits",
    title: "File limits",
    items: [
      {
        question: "What is the maximum file size?",
        answer: `Each file can be up to ${DEFAULT_MAX_FILE_SIZE_MB} MB by default. If a file is larger, you will see a clear message. Since processing uses your device's memory, very large files can still be slow or fail on low-memory devices.`,
      },
      {
        question: "How many files can I merge or convert at once?",
        answer:
          "Merge PDF accepts up to 50 files at a time and JPG to PDF up to 100 images. Other tools work on one file at a time. Each file must be within the file size limit.",
      },
      {
        question: "Is Page Xo really free?",
        answer:
          "Yes. All tools are free with no daily limits, accounts or watermarks. The site may display ads to help cover running costs.",
      },
    ],
  },
];

const ALL_FAQS = FAQ_GROUPS.flatMap((g) => g.items);

export default function FaqPage() {
  return (
    <>
      <JsonLd data={faqJsonLd(ALL_FAQS)} />
      <PageShell
        eyebrow="Help"
        title="Frequently asked questions"
        intro="Everything about processing, compression, conversions, security and file limits."
        breadcrumbs={[{ label: "FAQ" }]}
        adPage="faq"
      >
        <nav aria-label="FAQ sections" className="mb-10 flex flex-wrap gap-2">
          {FAQ_GROUPS.map((group) => (
            <a
              key={group.id}
              href={`#${group.id}`}
              className="rounded-full border border-border-strong bg-white px-4 py-1.5 text-sm font-semibold text-navy-soft transition-colors hover:border-blue hover:bg-blue-soft hover:text-blue-dark"
            >
              {group.title}
            </a>
          ))}
        </nav>

        <div className="space-y-12">
          {FAQ_GROUPS.map((group, index) => (
            <Fragment key={group.id}>
              {index === Math.floor(FAQ_GROUPS.length / 2) && <AdSlot id="faq-middle" />}
              <section id={group.id} aria-labelledby={`${group.id}-heading`} className="scroll-mt-24">
                <h2 id={`${group.id}-heading`} className="mb-4 text-2xl font-extrabold text-navy">
                  {group.title}
                </h2>
                <div className="space-y-3">
                  {group.items.map((faq) => (
                    <details
                      key={faq.question}
                      name={`faq-${group.id}`}
                      className="group rounded-2xl border border-border bg-white shadow-soft transition-colors open:border-blue/40"
                    >
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-2xl px-5 py-4 text-left text-base font-semibold text-navy marker:content-none [&::-webkit-details-marker]:hidden">
                        {faq.question}
                        <ChevronDown
                          className="size-5 shrink-0 text-muted transition-transform duration-200 group-open:rotate-180 group-open:text-blue"
                          aria-hidden="true"
                        />
                      </summary>
                      <p className="px-5 pb-5 text-sm leading-relaxed text-muted">{faq.answer}</p>
                    </details>
                  ))}
                </div>
              </section>
            </Fragment>
          ))}
        </div>

        <div className="mt-14 rounded-2xl border border-border bg-surface p-6 text-center sm:p-8">
          <h2 className="text-xl font-extrabold text-navy">Still have a question?</h2>
          <p className="mt-2 text-sm text-muted">
            Read our <Link href="/privacy" className="font-semibold text-blue hover:underline">privacy policy</Link> or get in touch.
          </p>
          <Button href="/contact" className="mt-5">
            Contact us
          </Button>
        </div>
      </PageShell>
    </>
  );
}
