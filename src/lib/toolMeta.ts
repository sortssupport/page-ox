import type { Metadata } from "next";
import type { ToolDefinition } from "@/lib/tools";
import { absoluteUrl, siteConfig } from "@/lib/site";

/** Build unique SEO metadata for a tool page. */
export function toolMetadata(tool: ToolDefinition, overrides?: Partial<Metadata>): Metadata {
  const title = `${tool.name} Online - Free & Secure`;
  const description = tool.longDescription.slice(0, 160);
  const url = absoluteUrl(tool.href);

  return {
    title,
    description,
    keywords: [...tool.keywords, "free pdf tools", siteConfig.name],
    alternates: { canonical: tool.href },
    openGraph: {
      title: `${tool.name} | ${siteConfig.name}`,
      description,
      url,
      type: "website",
      siteName: siteConfig.name,
    },
    twitter: {
      card: "summary_large_image",
      title: `${tool.name} | ${siteConfig.name}`,
      description,
    },
    ...overrides,
  };
}
