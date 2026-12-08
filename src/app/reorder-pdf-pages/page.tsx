import type { Metadata } from "next";
import { toolMetadata } from "@/lib/toolMeta";
import { getToolBySlug } from "@/lib/tools";
import { absoluteUrl, siteConfig } from "@/lib/site";
import ToolClient from "./ToolClient";

const tool = getToolBySlug("reorder-pdf-pages")!;

const title = "Reorder PDF Pages Online - Rearrange PDF Page Order";
const description =
  "Reorder PDF pages online with drag-and-drop and touch controls. Move pages left, right, to the start or end, then download a rearranged PDF — free and private in your browser.";

export const metadata: Metadata = toolMetadata(tool, {
  title,
  description,
  keywords: [
    "reorder pdf pages",
    "reorder pdf online",
    "rearrange pdf pages",
    "sort pdf pages",
    "move pdf pages",
    "change pdf page order",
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
