import type { Metadata } from "next";
import { toolMetadata } from "@/lib/toolMeta";
import { getToolBySlug } from "@/lib/tools";
import { absoluteUrl, siteConfig } from "@/lib/site";
import ToolClient from "./ToolClient";

const tool = getToolBySlug("compress-pdf")!;

const title = "Compress PDF Online - Free PDF Compressor";
const description =
  "Compress PDF files online for free. Choose High, Recommended or Low compression, see the real size reduction, and download a smaller PDF — processed securely in your browser.";

export const metadata: Metadata = toolMetadata(tool, {
  title,
  description,
  keywords: [
    "compress pdf online",
    "pdf compressor",
    "reduce pdf size",
    "shrink pdf",
    "optimize pdf",
    "compress pdf free",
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
