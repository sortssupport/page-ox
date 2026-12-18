import { absoluteUrl, siteConfig } from "@/lib/site";
import type { ToolDefinition } from "@/lib/tools";

type JsonLdData = Record<string, unknown>;

interface JsonLdProps {
  data: JsonLdData | JsonLdData[];
}

/** Renders a JSON-LD script tag. `<` is escaped so content can never close the script element. */
export function JsonLd({ data }: JsonLdProps) {
  const json = JSON.stringify(data).replace(/</g, "\\u003c");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}

export function webSiteJsonLd(): JsonLdData {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: siteConfig.name,
    url: absoluteUrl("/"),
    description: siteConfig.description,
    inLanguage: "en",
    potentialAction: {
      "@type": "SearchAction",
      target: { "@type": "EntryPoint", urlTemplate: `${absoluteUrl("/tools")}?q={search_term_string}` },
      "query-input": "required name=search_term_string",
    },
  };
}

export function organizationJsonLd(): JsonLdData {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: siteConfig.name,
    alternateName: siteConfig.brand,
    url: absoluteUrl("/"),
    email: siteConfig.contactEmail,
    logo: absoluteUrl(siteConfig.logo.mark),
    sameAs: ["https://www.instagram.com/sortstoolstack.in/"],
  };
}

export function softwareApplicationJsonLd(tool?: Pick<ToolDefinition, "name" | "shortDescription" | "href">): JsonLdData {
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: tool ? `${tool.name} - ${siteConfig.name}` : siteConfig.name,
    description: tool ? tool.shortDescription : siteConfig.description,
    url: absoluteUrl(tool ? tool.href : "/"),
    applicationCategory: "UtilitiesApplication",
    applicationSubCategory: "PDF tools",
    operatingSystem: "Any (web browser)",
    browserRequirements: "Requires a modern web browser with JavaScript enabled",
    isAccessibleForFree: true,
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    publisher: { "@type": "Organization", name: siteConfig.name, url: absoluteUrl("/") },
  };
}

function ensureTrailingSlash(path: string): string {
  if (path === "/" || path.includes("#") || path.includes("?")) return path;
  return path.endsWith("/") ? path : `${path}/`;
}

export function breadcrumbJsonLd(items: readonly { label: string; href?: string }[]): JsonLdData {
  const validItems = items.filter((item, index) => Boolean(item.href) || index === items.length - 1);
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: validItems.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.label,
      ...(item.href ? { item: absoluteUrl(ensureTrailingSlash(item.href)) } : {}),
    })),
  };
}

export function faqJsonLd(faqs: readonly { question: string; answer: string }[]): JsonLdData {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: { "@type": "Answer", text: faq.answer },
    })),
  };
}

/** Site-wide WebSite + SoftwareApplication structured data (homepage). */
export function HomeJsonLd() {
  return <JsonLd data={[webSiteJsonLd(), softwareApplicationJsonLd(), organizationJsonLd()]} />;
}

export function ToolJsonLd({ tool }: { tool: ToolDefinition }) {
  return <JsonLd data={softwareApplicationJsonLd(tool)} />;
}
