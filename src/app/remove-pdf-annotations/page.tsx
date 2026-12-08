import type { Metadata } from "next";
import { toolMetadata } from "@/lib/toolMeta";
import { getToolBySlug } from "@/lib/tools";
import { absoluteUrl, siteConfig } from "@/lib/site";
import ToolClient from "./ToolClient";

const tool = getToolBySlug("remove-pdf-annotations")!;
const title = "Remove PDF Annotations Online - Delete Comments";
const description =
  "Detect and remove selected PDF comments, highlights, links, notes, stamps and other annotations while preserving underlying page text and content.";

export const metadata: Metadata = toolMetadata(tool, {
  title,
  description,
  keywords: ["remove pdf annotations", "delete pdf comments", "remove highlights pdf", "strip pdf markup", ...tool.keywords],
  openGraph: {
    title: `${title} | ${siteConfig.name}`,
    description,
    url: absoluteUrl(tool.href),
    type: "website",
    siteName: siteConfig.name,
  },
  twitter: { card: "summary_large_image", title: `${title} | ${siteConfig.name}`, description },
});

export default function Page() {
  return <ToolClient />;
}
