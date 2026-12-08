import type { Metadata } from "next";
import { assertToolEnabled, toolPageMetadata } from "@/lib/server/toolPage";
import { toolMetadata } from "@/lib/toolMeta";
import { getToolBySlug } from "@/lib/tools";
import { absoluteUrl, siteConfig } from "@/lib/site";
import ToolClient from "./ToolClient";

const tool = getToolBySlug("split-pdf")!;

const title = "Split PDF Online - Free PDF Splitter";
const description =
  "Split a PDF into separate files online. Choose every page, custom ranges like 1-5 and 8-12, or select pages with thumbnails. Free, secure, and processed in your browser.";

const baseMetadata: Metadata = toolMetadata(tool, {
  title,
  description,
  keywords: [
    "split pdf online",
    "pdf splitter",
    "split pdf pages",
    "extract pdf pages",
    "divide pdf",
    "split pdf free",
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
