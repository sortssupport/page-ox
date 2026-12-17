import { JsonLd, faqJsonLd } from "@/components/seo/JsonLd";
import { Card } from "@/components/ui/Card";
import { siteConfig } from "@/lib/site";

export interface ToolContentProps {
  /** Tool name used in headings, e.g. "Merge PDF". */
  name: string;
  /** Ordered how-to steps (original text for each tool). */
  steps: readonly string[];
  /** Practical tips / things worth knowing. */
  tips: readonly string[];
  faqs: readonly { question: string; answer: string }[];
  /** Optional lead paragraph shown above the steps. */
  intro?: string;
}

/** How-to, tips and FAQ section rendered under each tool. */
export function ToolContent({ name, steps, tips, faqs, intro }: ToolContentProps) {
  return (
    <div className="space-y-8">
      <JsonLd data={faqJsonLd(faqs)} />

      <Card padding="lg" as="section" aria-labelledby="how-to-heading">
        <h2 id="how-to-heading" className="text-2xl font-bold text-navy">
          How to use {name}
        </h2>
        {intro && <p className="mt-3 leading-relaxed text-navy-soft">{intro}</p>}
        <ol className="mt-5 space-y-4">
          {steps.map((step, index) => (
            <li key={step} className="flex gap-4">
              <span
                aria-hidden="true"
                className="flex size-8 shrink-0 items-center justify-center rounded-full bg-blue-soft text-sm font-bold text-blue"
              >
                {index + 1}
              </span>
              <p className="pt-1 leading-relaxed text-navy-soft">{step}</p>
            </li>
          ))}
        </ol>
      </Card>

      <section aria-labelledby="tips-heading">
        <h2 id="tips-heading" className="text-2xl font-bold text-navy">
          Tips for better results
        </h2>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {tips.map((tip) => (
            <li key={tip} className="rounded-xl border border-border bg-surface p-4 text-sm leading-relaxed text-navy-soft">
              {tip}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="faq-heading">
        <h2 id="faq-heading" className="text-2xl font-bold text-navy">
          {name} FAQ
        </h2>
        <div className="mt-4 divide-y divide-border rounded-2xl border border-border bg-white">
          {faqs.map((faq) => (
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
        </div>
      </section>

      <section className="rounded-2xl border border-border bg-white p-6 sm:p-8">
        <h2 className="font-display text-xl font-bold text-navy sm:text-2xl">
          {name} Quick-Reference Specifications
        </h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm text-navy-soft">
            <thead>
              <tr className="border-b border-border text-navy">
                <th className="py-2.5 pr-4 font-semibold">Property</th>
                <th className="py-2.5 font-semibold">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              <tr>
                <td className="py-2.5 pr-4 font-medium text-navy">Processing Mode</td>
                <td className="py-2.5">100% client-side in your browser (no server upload)</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-medium text-navy">Privacy &amp; Retention</td>
                <td className="py-2.5">Files stay in local memory; zero cloud storage</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-medium text-navy">Account &amp; Cost</td>
                <td className="py-2.5">Free to use, no sign-up, no watermarks added</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-medium text-navy">Recommended Input</td>
                <td className="py-2.5">Standard PDFs or images up to ~100 MB per session</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-2xl border border-border bg-white p-6 sm:p-8">
        <h2 className="font-display text-xl font-bold text-navy sm:text-2xl">
          Browser-Based Privacy &amp; Processing Architecture
        </h2>
        <div className="mt-4 space-y-3 text-sm leading-relaxed text-navy-soft sm:text-base">
          <p>
            Unlike traditional online PDF utilities that upload your documents to remote cloud servers, {siteConfig.name}{" "}
            runs the entire document pipeline inside your own web browser using client-side JavaScript and WebAssembly.
            Your files never leave your device, no temporary copies are stored on external disks, and no account or
            sign-up is required.
          </p>
          <p>
            This local-first architecture makes {siteConfig.name} suitable for sensitive contracts, financial statements,
            academic records, and internal business documents. Once the page loads, processing speed depends on your
            device&apos;s CPU and available memory rather than your internet upload bandwidth, allowing you to work with
            multi-page PDFs quickly and predictably.
          </p>
          <p>
            For best results, close unused browser tabs when working with very large or high-resolution scanned PDFs,
            keep a backup of your original file before applying permanent edits such as flattening or metadata removal,
            and verify the final output in your preferred PDF reader before sharing or printing.
          </p>
        </div>
      </section>
    </div>
  );
}
