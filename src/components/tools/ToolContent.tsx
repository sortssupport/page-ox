import { JsonLd, faqJsonLd } from "@/components/seo/JsonLd";
import { Card } from "@/components/ui/Card";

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
    </div>
  );
}
