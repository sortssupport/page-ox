import { BadgeCheck, Gauge, Layers, ShieldCheck, Smartphone, UserX } from "lucide-react";

const REASONS = [
  {
    icon: ShieldCheck,
    title: "Private by design",
    text: "PDFs are processed in your browser and never uploaded. Only Word to PDF uses our server, and it deletes files right after converting.",
  },
  {
    icon: Gauge,
    title: "Fast and simple",
    text: "No queues and no installs. Drop a file, pick an option and download the result.",
  },
  {
    icon: UserX,
    title: "No sign-up required",
    text: "Use every tool right away, with no account, no watermarks and no email wall.",
  },
  {
    icon: Layers,
    title: "A complete toolkit",
    text: "Merge, split, compress, rotate, convert and watermark from a single place.",
  },
  {
    icon: Smartphone,
    title: "Works on any device",
    text: "Phone, tablet or desktop - the tools adapt to your screen in any modern browser.",
  },
  {
    icon: BadgeCheck,
    title: "Honest results",
    text: "We show real before-and-after sizes and tell you when a file cannot be improved.",
  },
] as const;

export function WhyChoose() {
  return (
    <section aria-labelledby="why-heading" className="container-page py-14 sm:py-20">
      <div className="mx-auto max-w-2xl text-center">
        <h2 id="why-heading" className="text-3xl font-extrabold text-navy sm:text-4xl">
          Why choose Page Xo
        </h2>
        <p className="mt-3 text-base text-muted">Built to be quick, clear and respectful of your documents.</p>
      </div>
      <ul className="mt-12 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
        {REASONS.map(({ icon: Icon, title, text }) => (
          <li key={title} className="flex gap-4">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-blue-soft text-blue">
              <Icon className="size-6" aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-base font-bold text-navy">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">{text}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
