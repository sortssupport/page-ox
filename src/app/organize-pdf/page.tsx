import type { Metadata } from "next";
import { toolMetadata } from "@/lib/toolMeta";
import { getToolBySlug } from "@/lib/tools";
import { absoluteUrl, siteConfig } from "@/lib/site";
import ToolClient from "./ToolClient";

const tool = getToolBySlug("organize-pdf")!;

const title = "Organize PDF Pages Online - Reorder, Rotate, Delete & More";
const description =
  "Organize PDF pages online: reorder, rotate, delete, duplicate and extract pages with undo/redo. Download one combined PDF — free and private in your browser.";

export const metadata: Metadata = toolMetadata(tool, {
  title,
  description,
  keywords: [
    "organize pdf",
    "organize pdf pages",
    "organize pdf online",
    "pdf page manager",
    "arrange pdf pages",
    "manage pdf pages",
    "reorder rotate delete pdf",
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
