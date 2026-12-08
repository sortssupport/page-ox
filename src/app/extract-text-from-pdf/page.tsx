import type { Metadata } from "next";
import { toolMetadata } from "@/lib/toolMeta";
import { getToolBySlug } from "@/lib/tools";
import { absoluteUrl, siteConfig } from "@/lib/site";
import ToolClient from "./ToolClient";

const tool = getToolBySlug("extract-text-from-pdf")!;
const title = "Extract Text from PDF Online - PDF to TXT or DOCX";
const description =
  "Extract selectable text from PDF files online, choose pages, optionally OCR scanned pages, preview the result, and download TXT or DOCX privately in your browser.";

export const metadata: Metadata = toolMetadata(tool, {
  title,
  description,
  keywords: ["extract text from pdf", "pdf to text", "pdf to txt", "pdf text extractor", "ocr pdf text", ...tool.keywords],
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
