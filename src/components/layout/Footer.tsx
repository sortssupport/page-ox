"use client";

import Link from "next/link";
import { Lock } from "lucide-react";
import { siteConfig } from "@/lib/site";
import { useEnabledTools } from "@/lib/enabledTools";
import { ALL_TOOLS, type ToolCategory } from "@/lib/tools";
import { AdSlot } from "@/components/ads/AdSlot";
import { CopyrightYear } from "./CopyrightYear";
import { Logo } from "./Header";

const COMPANY_LINKS = [
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
  { href: "/faq", label: "FAQ" },
  { href: "/blog", label: "Blog" },
] as const;

const LEGAL_LINKS = [
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/terms", label: "Terms of Service" },
  { href: "/disclaimer", label: "Disclaimer" },
] as const;

const ECOSYSTEM_LINKS = [
  { href: "https://sortstoolstack.in/", label: "SORTS ToolStack" },
  { href: "https://devtools.sortstoolstack.in/", label: "DevTools" },
  { href: "https://imvora.sortstoolstack.in/", label: "Imvora" },
  { href: "https://pulsegrid.sortstoolstack.in/", label: "PulseGrid" },
  { href: "https://pageox.sortstoolstack.in/", label: "Pageox" },
  { href: "https://numix.sortstoolstack.in/", label: "Numix" },
  { href: "https://plagix.sortstoolstack.in/", label: "Plagix" },
  { href: "https://logiqo.sortstoolstack.in/", label: "Logiqo" },
] as const;

const linkClass = "text-sm text-muted transition-colors duration-200 hover:text-blue";

export function Footer() {
  const enabled = useEnabledTools();
  const byOriginalOrder = ALL_TOOLS.filter((t) => enabled.some((e) => e.id === t.id));
  const getToolsByCategory = (category: ToolCategory) => byOriginalOrder.filter((t) => t.category === category);
  const manage = getToolsByCategory("manage").slice(0, 5);
  const convert = getToolsByCategory("convert").slice(0, 6);
  const more = [
    ...getToolsByCategory("edit").slice(0, 3),
    ...getToolsByCategory("security").slice(0, 2),
    ...getToolsByCategory("advanced").slice(0, 2),
  ];

  return (
    <footer className="mt-auto border-t border-border bg-surface">
      <div className="container-page pt-8">
        <AdSlot id="site-footer-top" />
      </div>

      <div className="container-page grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div className="max-w-sm">
          <Logo />
          <p className="mt-4 text-sm leading-relaxed text-muted">{siteConfig.tagline}</p>
          <p className="mt-4 flex items-start gap-2 rounded-xl border border-border bg-white p-3 text-sm leading-relaxed text-navy-soft">
            <Lock className="mt-0.5 size-4 shrink-0 text-blue" aria-hidden="true" />
            <span>
              Your documents are processed in your browser and never uploaded to a conversion server.
            </span>
          </p>
        </div>

        <nav aria-label="PDF management tools">
          <h2 className="text-sm font-bold text-navy">Manage &amp; edit</h2>
          <ul className="mt-4 space-y-2.5">
            {[...manage, ...more].map((tool) => (
              <li key={tool.id}>
                <Link href={tool.href} className={linkClass}>
                  {tool.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="Convert tools">
          <h2 className="text-sm font-bold text-navy">Convert</h2>
          <ul className="mt-4 space-y-2.5">
            {convert.map((tool) => (
              <li key={tool.id}>
                <Link href={tool.href} className={linkClass}>
                  {tool.name}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/tools" className="text-sm font-semibold text-blue hover:underline">
                All {enabled.length} tools
              </Link>
            </li>
          </ul>
        </nav>

        <nav aria-label="Company and legal">
          <h2 className="text-sm font-bold text-navy">Company</h2>
          <ul className="mt-4 space-y-2.5">
            {COMPANY_LINKS.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className={linkClass}>
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
          <h2 className="mt-8 text-sm font-bold text-navy">Legal</h2>
          <ul className="mt-4 space-y-2.5">
            {LEGAL_LINKS.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className={linkClass}>
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
          <h2 className="mt-8 text-sm font-bold text-navy">Our ecosystem</h2>
          <ul className="mt-4 space-y-2.5">
            {ECOSYSTEM_LINKS.map((link) => (
              <li key={link.href}>
                <a href={link.href} className={linkClass}>
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <div className="border-t border-border">
        <div className="container-page flex flex-col items-center justify-between gap-2 py-6 text-sm text-muted sm:flex-row">
          <p>
            &copy; <CopyrightYear />{" "}
            <a
              href={siteConfig.companyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-navy-soft hover:text-blue"
            >
              {siteConfig.companyName}
            </a>
            . All rights reserved.
          </p>
          <p className="flex flex-wrap items-center gap-3">
            <span>
              Questions?{" "}
              <a href={`mailto:${siteConfig.contactEmail}`} className="font-semibold text-navy-soft hover:text-blue">
                {siteConfig.contactEmail}
              </a>
            </span>
            <span aria-hidden="true">·</span>
            <a
              href="https://www.instagram.com/sortstoolstack.in/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-navy-soft hover:text-blue"
            >
              Instagram
            </a>
            <span aria-hidden="true">·</span>
            <span>YouTube: Coming soon</span>
          </p>
        </div>
        <div className="container-page pb-6">
          <AdSlot id="site-footer-bottom" />
        </div>
      </div>
    </footer>
  );
}
