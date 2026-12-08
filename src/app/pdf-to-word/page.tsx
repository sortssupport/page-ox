import type { Metadata } from "next";
import { assertToolEnabled, toolPageMetadata } from "@/lib/toolPage";
import { toolMetadata } from "@/lib/toolMeta";
import { getToolBySlug } from "@/lib/tools";
import { absoluteUrl, siteConfig } from "@/lib/site";
import ToolClient from "./ToolClient";

const tool = getToolBySlug("pdf-to-word")!;

const title = "PDF to Word Online - Convert PDF to Editable DOCX";
const description =
  "Convert PDF to editable Word DOCX in your browser. Extract text, headings and images where possible; scanned PDFs can use OCR. Review the layout before sharing.";

const baseMetadata: Metadata = toolMetadata(tool, {
  title,
  description,
  keywords: [
    "pdf to word",
    "pdf to docx",
    "pdf to word online",
    "convert pdf to word",
    "pdf to editable word",
    "pdf to doc",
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
