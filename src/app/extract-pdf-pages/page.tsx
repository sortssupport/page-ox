import type { Metadata } from "next";
import { toolMetadata } from "@/lib/toolMeta";
import { getToolBySlug } from "@/lib/tools";
import { absoluteUrl, siteConfig } from "@/lib/site";
import ToolClient from "./ToolClient";

const tool = getToolBySlug("extract-pdf-pages")!;

const title = "Extract PDF Pages Online - Free Page Extractor";
const description =
  "Extract selected PDF pages online. Click thumbnails or type ranges like 1-3, 5, 8-10. Download one PDF or multiple files as a ZIP — free, private, in your browser.";

export const metadata: Metadata = toolMetadata(tool, {
  title,
  description,
  keywords: [
    "extract pdf pages",
    "extract pdf pages online",
    "pdf page extractor",
    "save pdf pages",
    "pull pages from pdf",
    "extract pages from pdf free",
    ...tool.keywords,
  ],
  openGraph: {
    title: `${title} | ${siteConfig.name}`,
    description,
    url: absoluteUrl(tool.href),
    type: "website",
    siteName: siteConfig.name,
  },
  twitter: {
    card: "summary_large_image",
    title: `${title} | ${siteConfig.name}`,
    description,
  },
});

export default function Page() {
  return <ToolClient />;
}
