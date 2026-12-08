import type { Metadata } from "next";
import { toolMetadata } from "@/lib/toolMeta";
import { getToolBySlug } from "@/lib/tools";
import { absoluteUrl, siteConfig } from "@/lib/site";
import ToolClient from "./ToolClient";

const tool = getToolBySlug("rotate-pdf")!;

const title = "Rotate PDF Online - Free PDF Page Rotator";
const description =
  "Rotate PDF pages online by 90°, 180° or 270°. Turn individual pages, a selection, or the whole document. Permanent rotation with pdf-lib — free and private in your browser.";

export const metadata: Metadata = toolMetadata(tool, {
  title,
  description,
  keywords: [
    "rotate pdf online",
    "rotate pdf pages",
    "turn pdf",
    "flip pdf pages",
    "rotate pdf free",
    "pdf rotator",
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
