import type { Metadata } from "next";
import { assertToolEnabled, toolPageMetadata } from "@/lib/toolPage";
import { toolMetadata } from "@/lib/toolMeta";
import { getToolBySlug } from "@/lib/tools";
import { absoluteUrl, siteConfig } from "@/lib/site";
import ToolClient from "./ToolClient";

const tool = getToolBySlug("word-to-pdf")!;

const title = "Word to PDF Online - Convert DOCX in Your Browser";
const description =
  "Convert DOCX files to PDF in your browser using Mammoth and jsPDF. Retain headings, tables, and images where supported; documents are never uploaded.";

const baseMetadata: Metadata = toolMetadata(tool, {
  title,
  description,
  keywords: [
    "word to pdf",
    "docx to pdf",
    "word to pdf online",
    "convert word to pdf",
    "docx to pdf browser",
    "doc to pdf",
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

export async function generateMetadata(): Promise<Metadata> {
  return toolPageMetadata(tool, baseMetadata);
}

export default async function Page() {
  await assertToolEnabled(tool);
  return <ToolClient />;
}
