import Link from "next/link";
import { ArrowRight, ChevronDown } from "lucide-react";

export const HOME_FAQS = [
  {
    question: "Are my files uploaded to a server?",
    answer:
      "Not for any tool except Word to PDF. Every other tool processes your files directly in your browser, so your documents stay on your device. Word to PDF sends the .docx to our conversion server, which deletes it right after converting.",
  },
  {
    question: "Is Page Xo free to use?",
    answer:
      "Yes. All PDF tools are free to use, with no account, no watermarks and no sign-up required.",
  },
  {
    question: "Is there a file size limit?",
    answer:
      "Files up to 50 MB are supported by default. Because processing happens on your device, very large files depend on your browser's available memory.",
  },
  {
    question: "Can I convert a Word document to PDF?",
    answer:
      "Yes. Word to PDF renders .docx through LibreOffice (not HTML extraction). Re-save older .doc as .docx first. Rare complex layouts may still differ slightly from Word.",
  },
  {
    question: "Why did my compressed PDF not get smaller?",
    answer:
      "Some PDFs are already optimized, so there is little left to remove. When that happens we tell you honestly instead of returning a larger file.",
  },
] as const;

export function FaqPreview() {
  return (
    <section aria-labelledby="faq-heading" className="border-t border-border bg-surface">
      <div className="container-page py-14 sm:py-20">
        <div className="mx-auto max-w-3xl">
          <div className="text-center">
            <h2 id="faq-heading" className="text-3xl font-extrabold text-navy sm:text-4xl">
              Frequently asked questions
            </h2>
            <p className="mt-3 text-base text-muted">Quick answers about privacy, limits and results.</p>
          </div>
          <div className="mt-10 space-y-3">
            {HOME_FAQS.map((faq) => (
              <details
                key={faq.question}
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
          <p className="mt-8 text-center">
            <Link
              href="/faq"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue transition-colors hover:text-blue-dark"
            >
              Read all FAQs
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}
