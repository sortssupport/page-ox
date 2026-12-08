import type { Metadata } from "next";
import { assertToolEnabled, toolPageMetadata } from "@/lib/server/toolPage";
import { toolMetadata } from "@/lib/toolMeta";
import { getToolBySlug } from "@/lib/tools";
import { absoluteUrl, siteConfig } from "@/lib/site";
import ToolClient from "./ToolClient";

const tool = getToolBySlug("pdf-to-jpg")!;

const title = "PDF to JPG Online - Convert PDF Pages to JPEG Images";
const description =
  "Convert PDF pages to JPG online. Choose quality and DPI, select pages, preview images with real dimensions, and download individually or as a ZIP — free and private in your browser.";

const baseMetadata: Metadata = toolMetadata(tool, {
  title,
  description,
  keywords: [
    "pdf to jpg",
    "pdf to jpeg",
    "pdf to jpg online",
    "convert pdf to jpg",
    "pdf to image",
    "pdf to picture",
    "pdf pages to jpg",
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
